/**
 * Validation tests for @guardian/domain.
 *
 * Covers Sample shape, hard-reject enforcement at parse time, and plausibility-tag computation.
 */

import { isValidSample, plausibilityOf, validateSample } from '../src/validate';
import type { Sample } from '../src/types';

const BASE_LINK_QUALITY = {
  droppedFrames: 0,
  crcFailures: 0,
  lastPacketAgeMs: 12,
};

const GOOD_SAMPLE: Sample = {
  ts: 1_000_000,
  provenance: 'prototype',
  hr: 72,
  hrv: 45,
  spo2: 98,
  qrs: 90,
  sd1: 22,
  sd2: 65,
  apEn: 1.0,
  motion: 20,
  linkQuality: BASE_LINK_QUALITY,
};

describe('validateSample', () => {
  it('REQ-DATA-004 — parses a well-formed sample', () => {
    expect(validateSample(GOOD_SAMPLE)).toEqual(GOOD_SAMPLE);
  });

  it('REQ-DATA-004 — parses a sample with only ECG (200 Hz frame)', () => {
    const ecgOnly = {
      ts: 1_000_001,
      provenance: 'production-hw' as const,
      ecg: 1.2,
      linkQuality: BASE_LINK_QUALITY,
    };
    expect(validateSample(ecgOnly)).toEqual(ecgOnly);
  });

  it('REQ-DATA-002 — rejects a sample with HR outside hard-reject range', () => {
    expect(() => validateSample({ ...GOOD_SAMPLE, hr: 300 })).toThrow();
    expect(() => validateSample({ ...GOOD_SAMPLE, hr: 10 })).toThrow();
  });

  it('REQ-DATA-002 — rejects a sample with SpO2 outside hard-reject range', () => {
    expect(() => validateSample({ ...GOOD_SAMPLE, spo2: 40 })).toThrow();
    expect(() => validateSample({ ...GOOD_SAMPLE, spo2: 101 })).toThrow();
  });

  it('REQ-DATA-002 — rejects a sample with ECG outside hard-reject range', () => {
    expect(() => validateSample({ ...GOOD_SAMPLE, ecg: 12 })).toThrow();
  });

  it('REQ-DATA-002 — rejects negative HR (not a real measurement)', () => {
    expect(() => validateSample({ ...GOOD_SAMPLE, hr: -1 })).toThrow();
  });

  it('rejects an unknown provenance value', () => {
    expect(() => validateSample({ ...GOOD_SAMPLE, provenance: 'cloud' })).toThrow();
  });

  it('isValidSample is the type-guard form of validateSample', () => {
    expect(isValidSample(GOOD_SAMPLE)).toBe(true);
    expect(isValidSample({ ...GOOD_SAMPLE, hr: 999 })).toBe(false);
  });
});

describe('plausibilityOf', () => {
  it('REQ-DATA-003 — tags only the fields present on the sample', () => {
    const tags = plausibilityOf({
      ts: 1,
      provenance: 'prototype',
      hr: 70,
      linkQuality: BASE_LINK_QUALITY,
    });
    expect(tags.hr).toBe('in_range');
    expect(tags.hrv).toBeUndefined();
    expect(tags.spo2).toBeUndefined();
  });

  it('REQ-DATA-003 — flags out_of_range without rejecting (hard-reject is a separate concern)', () => {
    // HR 25 is inside the hard-reject range (20–250) but outside plausibility (30–220).
    const tags = plausibilityOf({
      ts: 1,
      provenance: 'prototype',
      hr: 25,
      linkQuality: BASE_LINK_QUALITY,
    });
    expect(tags.hr).toBe('out_of_range');
  });

  it('REQ-DATA-003 — tags every measured field on a full sample', () => {
    const tags = plausibilityOf({
      ...{ ...({ ecg: 0.2 } as Partial<Sample>), ...({} as object) },
      ts: 2,
      provenance: 'prototype',
      hr: 70,
      hrv: 50,
      spo2: 97,
      qrs: 90,
      sd1: 25,
      sd2: 70,
      apEn: 1.1,
      motion: 25,
      ecg: 0.2,
      linkQuality: BASE_LINK_QUALITY,
    });
    expect(tags).toEqual({
      ecg: 'in_range',
      hr: 'in_range',
      hrv: 'in_range',
      spo2: 'in_range',
      qrs: 'in_range',
      sd1: 'in_range',
      sd2: 'in_range',
      apEn: 'in_range',
      motion: 'in_range',
    });
  });
});
