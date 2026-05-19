import { replay } from '../src/replay';
import type { BenchScenario } from '../src/types';

const NOMINAL: BenchScenario = {
  name: 'unit-test-nominal',
  description: 'Three steps, no faults.',
  provenance: 'prototype',
  steps: [
    { deviceTsMs: 1000, hr: 70, spo2: 98 },
    { deviceTsMs: 2000, hr: 71, spo2: 98 },
    { deviceTsMs: 3000, hr: 72, spo2: 98 },
  ],
};

describe('replay', () => {
  it('with no faults, every frame decodes and produces a sample', () => {
    const r = replay(NOMINAL);
    expect(r.framesEncoded).toBe(3);
    expect(r.framesDropped).toBe(0);
    expect(r.framesDuplicated).toBe(0);
    expect(r.framesCrcCorrupted).toBe(0);
    expect(r.decodeOk).toBe(3);
    expect(r.samplesEmitted).toBe(3);
    expect(r.samplesHardRejected).toBe(0);
    expect(r.plausibilityCounts.hr.in_range).toBe(3);
    expect(r.plausibilityCounts.spo2.in_range).toBe(3);
  });

  it('records the seed in the report (default when not supplied)', () => {
    const r = replay(NOMINAL);
    expect(typeof r.seed).toBe('number');
  });

  it('all-drop policy: framesAfterFaults is 0, decodeOk is 0, samplesEmitted is 0', () => {
    const r = replay({
      ...NOMINAL,
      faults: { seed: 1, dropProb: 1, duplicateProb: 0, crcCorruptProb: 0 },
    });
    expect(r.framesAfterFaults).toBe(0);
    expect(r.decodeOk).toBe(0);
    expect(r.samplesEmitted).toBe(0);
    expect(r.framesDropped).toBe(3);
  });

  it('all-corrupt policy: framesAfterFaults equals framesEncoded, decodeOk is 0, CRC mismatches accumulate', () => {
    const r = replay({
      ...NOMINAL,
      faults: { seed: 2, dropProb: 0, duplicateProb: 0, crcCorruptProb: 1 },
    });
    expect(r.framesAfterFaults).toBe(3);
    expect(r.decodeOk).toBe(0);
    expect(r.decodeErrors['crc-mismatch']).toBe(3);
    expect(r.samplesEmitted).toBe(0);
  });

  it('is deterministic for a given seed under non-trivial probabilities', () => {
    const faults = { seed: 99, dropProb: 0.3, duplicateProb: 0.2, crcCorruptProb: 0.1 };
    const a = replay({ ...NOMINAL, faults });
    const b = replay({ ...NOMINAL, faults });
    expect(a).toEqual(b);
  });

  it('records out_of_range plausibility for values inside hard-reject but outside plausibility', () => {
    // HR 25 is inside the hard-reject range (20–250) but outside plausibility (30–220).
    const r = replay({
      ...NOMINAL,
      steps: [{ deviceTsMs: 1000, hr: 25 }],
    });
    expect(r.samplesEmitted).toBe(1);
    expect(r.plausibilityCounts.hr.out_of_range).toBe(1);
    expect(r.plausibilityCounts.hr.in_range).toBe(0);
  });
});
