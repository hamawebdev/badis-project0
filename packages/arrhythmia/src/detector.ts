/**
 * MVP rule-based critical-event detector.
 *
 * Pure transition: (state, sample, baseline?, nowMs) → { state, detection? }.
 *
 * Per-rule, the detector tracks "since when has this rule been continuously violated?".
 * When the answer exceeds `persistenceMs`, the rule fires a Detection and its tracker
 * resets so the next sustained violation can fire too.
 *
 * Only the *first* rule (in deterministic order) that fires on a given call emits a
 * Detection; the other rules' trackers still advance. This matches the spirit of the
 * cancel-window UX: one critical event at a time.
 *
 * @req REQ-DET-001  Sustained-violation requirement.
 * @hazard HAZ-DET-002  False-positive critical arrhythmia.
 */

import type { Baseline } from '@guardian/baseline';
import type { Sample } from '@guardian/domain';
import {
  DEFAULT_DETECTOR_CONFIG,
  type Detection,
  type DetectionKind,
  type DetectorConfig,
  type DetectorState,
  type RuleState,
} from './types';

export function newDetectorState(
  config: DetectorConfig = DEFAULT_DETECTOR_CONFIG,
): DetectorState {
  return {
    config,
    hrHigh: { startedAt: null },
    hrLow: { startedAt: null },
    spo2Low: { startedAt: null },
    hrBaselineDeviation: { startedAt: null },
  };
}

export type ObserveResult = {
  readonly state: DetectorState;
  readonly detection?: Detection;
};

export function observe(
  state: DetectorState,
  sample: Sample,
  baseline: Baseline | null,
  nowMs: number,
): ObserveResult {
  const cfg = state.config;

  const hr = sample.hr;
  const spo2 = sample.spo2;
  const baselineHr = baseline?.hrMean;

  const hrHighViolated = hr !== undefined && hr > cfg.hrUpperAbs;
  const hrLowViolated = hr !== undefined && hr < cfg.hrLowerAbs;
  const spo2LowViolated = spo2 !== undefined && spo2 < cfg.spo2LowerAbs;
  const hrDeviationViolated
    = hr !== undefined
      && baselineHr !== undefined
      && Math.abs(hr - baselineHr) > cfg.hrBaselineDelta;

  const ruleOrder: ReadonlyArray<{
    kind: DetectionKind;
    violated: boolean;
    current: RuleState;
    observed: number;
  }> = [
    { kind: 'hr-high', violated: hrHighViolated, current: state.hrHigh, observed: hr ?? 0 },
    { kind: 'hr-low', violated: hrLowViolated, current: state.hrLow, observed: hr ?? 0 },
    { kind: 'spo2-low', violated: spo2LowViolated, current: state.spo2Low, observed: spo2 ?? 0 },
    {
      kind: 'hr-baseline-deviation',
      violated: hrDeviationViolated,
      current: state.hrBaselineDeviation,
      observed: hr ?? 0,
    },
  ];

  let next: DetectorState = state;
  let detection: Detection | undefined;

  for (const rule of ruleOrder) {
    if (rule.violated) {
      const startedAt = rule.current.startedAt ?? nowMs;
      const duration = nowMs - startedAt;
      if (duration >= cfg.persistenceMs && detection === undefined) {
        detection = {
          ts: nowMs,
          kind: rule.kind,
          durationMs: duration,
          observedValue: rule.observed,
        };
        next = setRule(next, rule.kind, { startedAt: null });
      } else {
        next = setRule(next, rule.kind, { startedAt });
      }
    } else {
      next = setRule(next, rule.kind, { startedAt: null });
    }
  }

  return detection === undefined ? { state: next } : { state: next, detection };
}

function setRule(state: DetectorState, kind: DetectionKind, rs: RuleState): DetectorState {
  switch (kind) {
    case 'hr-high':
      return { ...state, hrHigh: rs };
    case 'hr-low':
      return { ...state, hrLow: rs };
    case 'spo2-low':
      return { ...state, spo2Low: rs };
    case 'hr-baseline-deviation':
      return { ...state, hrBaselineDeviation: rs };
  }
}
