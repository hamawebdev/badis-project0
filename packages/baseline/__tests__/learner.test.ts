/**
 * Tests for @guardian/baseline v0. Covers means, motion gating, freeze criteria, deltas,
 * and confirms purity (no mutation, deterministic outputs).
 */

import type { Sample } from '@guardian/domain';
import {
  DEFAULT_BASELINE_CONFIG,
  deltaFrom,
  freeze,
  newBaselineState,
  observe,
  type BaselineConfig,
} from '../src';

const LQ = { droppedFrames: 0, crcFailures: 0, lastPacketAgeMs: 0 };

function sample(over: Partial<Sample>): Sample {
  return {
    ts: 0,
    provenance: 'prototype',
    linkQuality: LQ,
    ...over,
  } as Sample;
}

const SHORT_CONFIG: BaselineConfig = {
  minSamples: 3,
  maxMotionForLearning: 50,
  windowSamples: 100,
};

describe('observe', () => {
  it('REQ-BASE-002 — increments samplesUsed for an in-policy Sample', () => {
    const s0 = newBaselineState(SHORT_CONFIG);
    const s1 = observe(s0, sample({ hr: 70, motion: 10 }));
    expect(s1.samplesUsed).toBe(1);
    expect(s1.hrSamplesUsed).toBe(1);
    expect(s1.hrSum).toBe(70);
  });

  it('HAZ-BASE-001 — motion gating: a Sample with motion > maxMotionForLearning is skipped', () => {
    const s0 = newBaselineState(SHORT_CONFIG);
    const s1 = observe(s0, sample({ hr: 70, motion: 99 }));
    expect(s1).toEqual(s0);
  });

  it('counts only the channels that are present', () => {
    const s0 = newBaselineState(SHORT_CONFIG);
    const s1 = observe(s0, sample({ hr: 70 }));
    expect(s1.hrSamplesUsed).toBe(1);
    expect(s1.hrvSamplesUsed).toBe(0);
    expect(s1.sd1SamplesUsed).toBe(0);
  });

  it('REQ-BASE-001 — is pure (does not mutate the previous state)', () => {
    const s0 = newBaselineState(SHORT_CONFIG);
    const snapshot = JSON.parse(JSON.stringify(s0));
    observe(s0, sample({ hr: 70 }));
    expect(s0).toEqual(snapshot);
  });
});

describe('freeze', () => {
  it('REQ-BASE-002 — fails with insufficient-samples below minSamples', () => {
    let s = newBaselineState(SHORT_CONFIG);
    s = observe(s, sample({ hr: 70 }));
    s = observe(s, sample({ hr: 72 }));
    const r = freeze(s, 1_000);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toBe('insufficient-samples');
  });

  it('fails with no-data-for-required-channel if no Sample carried HR', () => {
    let s = newBaselineState(SHORT_CONFIG);
    s = observe(s, sample({ hrv: 50 }));
    s = observe(s, sample({ hrv: 51 }));
    s = observe(s, sample({ hrv: 52 }));
    const r = freeze(s, 1_000);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toBe('no-data-for-required-channel');
  });

  it('computes the means correctly over a small set of in-policy samples', () => {
    let s = newBaselineState(SHORT_CONFIG);
    s = observe(s, sample({ hr: 60, hrv: 40, sd1: 20, sd2: 60 }));
    s = observe(s, sample({ hr: 70, hrv: 50, sd1: 25, sd2: 70 }));
    s = observe(s, sample({ hr: 80, hrv: 60, sd1: 30, sd2: 80 }));
    const r = freeze(s, 12_345);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.baseline.hrMean).toBeCloseTo(70, 6);
    expect(r.baseline.hrvMean).toBeCloseTo(50, 6);
    expect(r.baseline.sd1Mean).toBeCloseTo(25, 6);
    expect(r.baseline.sd2Mean).toBeCloseTo(70, 6);
    expect(r.baseline.samplesUsed).toBe(3);
    expect(r.baseline.createdAt).toBe(12_345);
    expect(r.baseline.confidence).toBeGreaterThan(0);
    expect(r.baseline.confidence).toBeLessThanOrEqual(1);
  });

  it('confidence saturates at 1 when samplesUsed exceeds minSamples', () => {
    let s = newBaselineState(SHORT_CONFIG);
    for (let i = 0; i < SHORT_CONFIG.minSamples + 5; i++) {
      s = observe(s, sample({ hr: 70 }));
    }
    const r = freeze(s, 0);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.baseline.confidence).toBe(1);
  });

  it('zeroes the mean for a channel that never appeared', () => {
    let s = newBaselineState(SHORT_CONFIG);
    s = observe(s, sample({ hr: 70 }));
    s = observe(s, sample({ hr: 71 }));
    s = observe(s, sample({ hr: 72 }));
    const r = freeze(s, 0);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.baseline.hrvMean).toBe(0);
    expect(r.baseline.sd1Mean).toBe(0);
    expect(r.baseline.sd2Mean).toBe(0);
  });
});

describe('deltaFrom', () => {
  const baseline = {
    createdAt: 0,
    hrMean: 70,
    hrvMean: 50,
    sd1Mean: 25,
    sd2Mean: 70,
    samplesUsed: 100,
    confidence: 1,
  };

  it('computes per-channel delta only for channels present on the Sample', () => {
    const d = deltaFrom(baseline, sample({ hr: 75, hrv: 45 }));
    expect(d.hrDelta).toBe(5);
    expect(d.hrvDelta).toBe(-5);
    expect(d.sd1Delta).toBeUndefined();
    expect(d.sd2Delta).toBeUndefined();
  });

  it('returns delta.ts = sample.ts', () => {
    const d = deltaFrom(baseline, sample({ ts: 1234, hr: 70 }));
    expect(d.ts).toBe(1234);
  });
});

describe('default config', () => {
  it('exposes the prototype-order-of-magnitude placeholder values for v0', () => {
    expect(DEFAULT_BASELINE_CONFIG.minSamples).toBeGreaterThanOrEqual(1000);
    expect(DEFAULT_BASELINE_CONFIG.maxMotionForLearning).toBeGreaterThan(0);
    expect(DEFAULT_BASELINE_CONFIG.windowSamples).toBeGreaterThan(DEFAULT_BASELINE_CONFIG.minSamples);
  });
});
