/**
 * Tests for @guardian/arrhythmia v0 (rule-based MVP detector).
 */

import type { Baseline } from '@guardian/baseline';
import type { LinkQuality, Sample } from '@guardian/domain';
import {
  DEFAULT_DETECTOR_CONFIG,
  newDetectorState,
  observe,
} from '../src';

const LQ: LinkQuality = { droppedFrames: 0, crcFailures: 0, lastPacketAgeMs: 0 };

function sample(over: Partial<Sample>): Sample {
  return { ts: 0, provenance: 'prototype', linkQuality: LQ, ...over } as Sample;
}

const BASELINE: Baseline = {
  createdAt: 0,
  hrMean: 70,
  hrvMean: 50,
  sd1Mean: 25,
  sd2Mean: 70,
  samplesUsed: 5000,
  confidence: 1,
};

describe('newDetectorState', () => {
  it('returns idle trackers for every rule', () => {
    const s = newDetectorState();
    expect(s.hrHigh.startedAt).toBeNull();
    expect(s.hrLow.startedAt).toBeNull();
    expect(s.spo2Low.startedAt).toBeNull();
    expect(s.hrBaselineDeviation.startedAt).toBeNull();
  });
});

describe('REQ-DET-001 — sustained-violation requirement', () => {
  it('does not fire on a single brief spike', () => {
    let s = newDetectorState();
    const r = observe(s, sample({ hr: 200 }), null, 1000);
    expect(r.detection).toBeUndefined();
    s = r.state;
  });

  it('does not fire while duration is below persistenceMs', () => {
    let s = newDetectorState();
    s = observe(s, sample({ hr: 200 }), null, 1000).state;
    const r = observe(s, sample({ hr: 200 }), null, 1000 + DEFAULT_DETECTOR_CONFIG.persistenceMs - 1);
    expect(r.detection).toBeUndefined();
  });

  it('fires hr-high after persistent HR > 180 for persistenceMs', () => {
    let s = newDetectorState();
    s = observe(s, sample({ hr: 200 }), null, 1000).state;
    const r = observe(s, sample({ hr: 200 }), null, 1000 + DEFAULT_DETECTOR_CONFIG.persistenceMs);
    expect(r.detection).toBeDefined();
    expect(r.detection!.kind).toBe('hr-high');
    expect(r.detection!.observedValue).toBe(200);
  });

  it('fires hr-low after persistent HR < 35 for persistenceMs', () => {
    let s = newDetectorState();
    s = observe(s, sample({ hr: 25 }), null, 0).state;
    const r = observe(s, sample({ hr: 25 }), null, DEFAULT_DETECTOR_CONFIG.persistenceMs);
    expect(r.detection!.kind).toBe('hr-low');
  });

  it('fires spo2-low after persistent SpO2 < 90 for persistenceMs', () => {
    let s = newDetectorState();
    s = observe(s, sample({ spo2: 85 }), null, 0).state;
    const r = observe(s, sample({ spo2: 85 }), null, DEFAULT_DETECTOR_CONFIG.persistenceMs);
    expect(r.detection!.kind).toBe('spo2-low');
  });
});

describe('HAZ-DET-002 — recovery resets the tracker', () => {
  it('an in-range sample mid-violation resets the rule', () => {
    let s = newDetectorState();
    s = observe(s, sample({ hr: 200 }), null, 0).state;
    // Recovery before the persistence window completes.
    s = observe(s, sample({ hr: 70 }), null, 4000).state;
    expect(s.hrHigh.startedAt).toBeNull();
    // Now an isolated spike at t = persistenceMs+1 must not fire.
    const r = observe(s, sample({ hr: 200 }), null, 4000 + DEFAULT_DETECTOR_CONFIG.persistenceMs - 1);
    expect(r.detection).toBeUndefined();
  });
});

describe('baseline-deviation rule', () => {
  it('does not fire when no baseline is provided', () => {
    let s = newDetectorState();
    s = observe(s, sample({ hr: 120 }), null, 0).state;
    const r = observe(s, sample({ hr: 120 }), null, DEFAULT_DETECTOR_CONFIG.persistenceMs);
    // 120 is within absolute bounds (35..180) and we have no baseline to compare to;
    // so no rule should fire.
    expect(r.detection).toBeUndefined();
  });

  it('fires hr-baseline-deviation when HR persists > baseline + threshold', () => {
    let s = newDetectorState();
    // baseline.hrMean = 70, threshold = 25, so HR = 100 is > 25 above baseline.
    s = observe(s, sample({ hr: 100 }), BASELINE, 0).state;
    const r = observe(s, sample({ hr: 100 }), BASELINE, DEFAULT_DETECTOR_CONFIG.persistenceMs);
    expect(r.detection).toBeDefined();
    expect(r.detection!.kind).toBe('hr-baseline-deviation');
  });
});

describe('rule priority', () => {
  it('emits at most one detection per call, in deterministic order', () => {
    // Set up a state where multiple rules will fire on the same sample.
    let s = newDetectorState();
    s = observe(s, sample({ hr: 200, spo2: 85 }), null, 0).state;
    const r = observe(s, sample({ hr: 200, spo2: 85 }), null, DEFAULT_DETECTOR_CONFIG.persistenceMs);
    // hr-high comes first in ruleOrder.
    expect(r.detection!.kind).toBe('hr-high');
  });

  it('after the firing rule is consumed, subsequent samples can fire a different rule', () => {
    let s = newDetectorState();
    s = observe(s, sample({ hr: 200, spo2: 85 }), null, 0).state;
    s = observe(s, sample({ hr: 200, spo2: 85 }), null, DEFAULT_DETECTOR_CONFIG.persistenceMs).state;
    // hr-high tracker reset; spo2-low tracker is still accumulating.
    const r = observe(s, sample({ hr: 70, spo2: 85 }), null, DEFAULT_DETECTOR_CONFIG.persistenceMs + 1000);
    expect(r.detection).toBeUndefined();
    const r2 = observe(s, sample({ hr: 70, spo2: 85 }), null, DEFAULT_DETECTOR_CONFIG.persistenceMs * 2);
    expect(r2.detection!.kind).toBe('spo2-low');
  });
});

describe('purity', () => {
  it('does not mutate the input state', () => {
    const s = newDetectorState();
    const snapshot = JSON.parse(JSON.stringify(s));
    observe(s, sample({ hr: 200 }), null, 1000);
    expect(s).toEqual(snapshot);
  });
});
