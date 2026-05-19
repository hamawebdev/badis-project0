/**
 * Personal-baseline learner. Pure functions; the caller owns the accumulator.
 *
 * v0 is a sketch. The numbers (minSamples, maxMotionForLearning, the confidence model)
 * are placeholders; ticket E2.1 replaces them with values derived empirically against
 * the locked reference dataset (see documents/algorithm-research-plan.md §7).
 *
 * @req REQ-BASE-001..003
 * @hazard HAZ-BASE-001
 */

import type { Sample } from '@guardian/domain';
import {
  DEFAULT_BASELINE_CONFIG,
  type Baseline,
  type BaselineConfig,
  type BaselineDelta,
  type BaselineState,
} from './types';

/** Start a fresh learning accumulator. */
export function newBaselineState(config: BaselineConfig = DEFAULT_BASELINE_CONFIG): BaselineState {
  return {
    config,
    samplesUsed: 0,
    hrSum: 0,
    hrvSum: 0,
    sd1Sum: 0,
    sd2Sum: 0,
    hrSamplesUsed: 0,
    hrvSamplesUsed: 0,
    sd1SamplesUsed: 0,
    sd2SamplesUsed: 0,
  };
}

/**
 * Fold one Sample into the accumulator. Returns a new state; never mutates.
 *
 * Motion gating: Samples whose motion index exceeds `maxMotionForLearning` are skipped
 * for *every* channel. A Sample with no motion field is treated as motion=0 (the user
 * is responsible for setting motion gating off if their hardware doesn't emit it).
 */
export function observe(state: BaselineState, sample: Sample): BaselineState {
  const motion = sample.motion ?? 0;
  if (motion > state.config.maxMotionForLearning) {
    return state;
  }

  let next = { ...state, samplesUsed: state.samplesUsed + 1 };
  if (sample.hr !== undefined) {
    next = { ...next, hrSum: next.hrSum + sample.hr, hrSamplesUsed: next.hrSamplesUsed + 1 };
  }
  if (sample.hrv !== undefined) {
    next = { ...next, hrvSum: next.hrvSum + sample.hrv, hrvSamplesUsed: next.hrvSamplesUsed + 1 };
  }
  if (sample.sd1 !== undefined) {
    next = { ...next, sd1Sum: next.sd1Sum + sample.sd1, sd1SamplesUsed: next.sd1SamplesUsed + 1 };
  }
  if (sample.sd2 !== undefined) {
    next = { ...next, sd2Sum: next.sd2Sum + sample.sd2, sd2SamplesUsed: next.sd2SamplesUsed + 1 };
  }

  return next;
}

export type FreezeResult =
  | { readonly ok: true; readonly baseline: Baseline }
  | { readonly ok: false; readonly reason: 'insufficient-samples' | 'no-data-for-required-channel' };

/**
 * Attempt to freeze the accumulator into a Baseline. Returns `ok: false` with a typed
 * reason if the calibration criteria are not met. v0 requires HR data at minimum;
 * v1 will codify per-indication channel requirements.
 */
export function freeze(state: BaselineState, now: number): FreezeResult {
  if (state.samplesUsed < state.config.minSamples) {
    return { ok: false, reason: 'insufficient-samples' };
  }
  if (state.hrSamplesUsed === 0) {
    return { ok: false, reason: 'no-data-for-required-channel' };
  }

  const baseline: Baseline = {
    createdAt: now,
    hrMean: state.hrSum / state.hrSamplesUsed,
    hrvMean: meanOrZero(state.hrvSum, state.hrvSamplesUsed),
    sd1Mean: meanOrZero(state.sd1Sum, state.sd1SamplesUsed),
    sd2Mean: meanOrZero(state.sd2Sum, state.sd2SamplesUsed),
    samplesUsed: state.samplesUsed,
    confidence: confidenceOf(state),
  };
  return { ok: true, baseline };
}

/**
 * Compute the per-Sample delta against a frozen baseline. Fields are present only when
 * the Sample carried that channel, mirroring `Sample`'s optional-field shape.
 */
export function deltaFrom(baseline: Baseline, sample: Sample): BaselineDelta {
  const out: { -readonly [K in keyof BaselineDelta]: BaselineDelta[K] } = { ts: sample.ts };
  if (sample.hr !== undefined) out.hrDelta = sample.hr - baseline.hrMean;
  if (sample.hrv !== undefined) out.hrvDelta = sample.hrv - baseline.hrvMean;
  if (sample.sd1 !== undefined) out.sd1Delta = sample.sd1 - baseline.sd1Mean;
  if (sample.sd2 !== undefined) out.sd2Delta = sample.sd2 - baseline.sd2Mean;
  return out;
}

function meanOrZero(sum: number, n: number): number {
  return n === 0 ? 0 : sum / n;
}

/**
 * Placeholder confidence in [0, 1]. v0 saturates at minSamples and is meant only to
 * exercise the API shape. Ticket E2.1 replaces this with the clinically-derived model
 * (probably parameterised on motion-gated coverage and intra-window stability).
 */
function confidenceOf(state: BaselineState): number {
  const ratio = Math.min(1, state.samplesUsed / state.config.minSamples);
  return ratio;
}
