/**
 * Range / plausibility tests for @guardian/domain.
 *
 * Bound to documents/data-dictionary.md §2. A failure here usually means the data-dictionary
 * and the code have drifted.
 */

import {
  HARD_REJECT_RANGES,
  PLAUSIBILITY_RANGES,
  isWithinHardReject,
  tagPlausibility,
} from '../src/ranges';

describe('plausibility ranges per field', () => {
  const cases: ReadonlyArray<{
    field: keyof typeof PLAUSIBILITY_RANGES;
    inRange: number;
    outLow: number;
    outHigh: number;
  }> = [
    { field: 'ECG', inRange: 0.0, outLow: -6.0, outHigh: 6.0 },
    { field: 'HR', inRange: 70, outLow: 25, outHigh: 230 },
    { field: 'HRV', inRange: 50, outLow: 2, outHigh: 260 },
    { field: 'SPO2', inRange: 98, outLow: 60, outHigh: 100 + 1 },
    { field: 'QRS', inRange: 100, outLow: 30, outHigh: 220 },
    { field: 'SD1', inRange: 20, outLow: 0, outHigh: 210 },
    { field: 'SD2', inRange: 80, outLow: 0, outHigh: 420 },
    { field: 'APEN', inRange: 1.0, outLow: -0.1, outHigh: 3.5 },
    { field: 'MOTION', inRange: 30, outLow: -1, outHigh: 220 },
  ];

  it.each(cases)('REQ-DATA-003 — $field in-range value tags in_range', ({ field, inRange }) => {
    expect(tagPlausibility(field, inRange)).toBe('in_range');
  });

  it.each(cases)('REQ-DATA-003 — $field below-plausibility tags out_of_range', ({ field, outLow }) => {
    expect(tagPlausibility(field, outLow)).toBe('out_of_range');
  });

  it.each(cases)('REQ-DATA-003 — $field above-plausibility tags out_of_range', ({ field, outHigh }) => {
    expect(tagPlausibility(field, outHigh)).toBe('out_of_range');
  });
});

describe('hard-reject boundaries', () => {
  it('REQ-DATA-002 — values inside hard-reject pass, values outside fail', () => {
    for (const field of Object.keys(HARD_REJECT_RANGES) as Array<keyof typeof HARD_REJECT_RANGES>) {
      const r = HARD_REJECT_RANGES[field];
      expect(isWithinHardReject(field, r.min)).toBe(true);
      expect(isWithinHardReject(field, r.max)).toBe(true);
      expect(isWithinHardReject(field, r.min - 0.0001)).toBe(false);
      expect(isWithinHardReject(field, r.max + 0.0001)).toBe(false);
    }
  });

  it('plausibility range is a strict subset of hard-reject range for every field', () => {
    for (const field of Object.keys(HARD_REJECT_RANGES) as Array<keyof typeof HARD_REJECT_RANGES>) {
      const plaus = PLAUSIBILITY_RANGES[field];
      const hard = HARD_REJECT_RANGES[field];
      expect(plaus.min).toBeGreaterThanOrEqual(hard.min);
      expect(plaus.max).toBeLessThanOrEqual(hard.max);
    }
  });
});
