/**
 * Tests for the frame → Sample bridge. Covers scaling (ECG, ApEn), hard-reject enforcement,
 * and the carry-through of link-quality and provenance metadata.
 */

import { type LinkQuality } from '@guardian/domain';
import { FIELD_IDS, frameToSample } from '../src';
import type { DecodedFrame } from '../src/types';

const LQ: LinkQuality = {
  droppedFrames: 0,
  crcFailures: 0,
  lastPacketAgeMs: 5,
};

function frame(fields: DecodedFrame['fields']): DecodedFrame {
  return { version: 1, flags: 0, seq: 1, deviceTsMs: 123, fields };
}

describe('frameToSample', () => {
  it('REQ-LINK-001 — applies ECG scale factor (0.001 mV/LSB)', () => {
    const result = frameToSample(
      frame([{ fieldId: FIELD_IDS.ECG, raw: 1500 }]),
      LQ,
      'production-hw',
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sample.ecg).toBeCloseTo(1.5, 6);
    expect(result.sample.provenance).toBe('production-hw');
  });

  it('REQ-LINK-001 — applies ApEn scale factor (×0.001)', () => {
    const result = frameToSample(
      frame([{ fieldId: FIELD_IDS.APEN, raw: 1234 }]),
      LQ,
      'prototype',
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sample.apEn).toBeCloseTo(1.234, 6);
  });

  it('REQ-LINK-001 — multi-field frame populates only the present fields', () => {
    const result = frameToSample(
      frame([
        { fieldId: FIELD_IDS.HR, raw: 72 },
        { fieldId: FIELD_IDS.SPO2, raw: 98 },
      ]),
      LQ,
      'prototype',
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sample.hr).toBe(72);
    expect(result.sample.spo2).toBe(98);
    expect(result.sample.hrv).toBeUndefined();
    expect(result.sample.ecg).toBeUndefined();
  });

  it('REQ-DATA-002 — rejects an out-of-range HR even when the binary parse succeeded', () => {
    const result = frameToSample(
      frame([{ fieldId: FIELD_IDS.HR, raw: 5 }]), // hard-reject lower bound is 20
      LQ,
      'prototype',
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('hard-reject');
    if (result.error.kind !== 'hard-reject') return;
    expect(result.error.fieldId).toBe(FIELD_IDS.HR);
  });

  it('REQ-DATA-002 — rejects ECG that maps outside the hard-reject mV range', () => {
    // raw=20000 → 20.0 mV; hard-reject is ±10 mV.
    const result = frameToSample(
      frame([{ fieldId: FIELD_IDS.ECG, raw: 20000 }]),
      LQ,
      'prototype',
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('hard-reject');
  });

  it('REQ-DATA-004 — emits ts from deviceTsMs, link quality from the argument', () => {
    const result = frameToSample(
      frame([]),
      { ...LQ, droppedFrames: 3, crcFailures: 1, lastPacketAgeMs: 42 },
      'prototype',
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sample.ts).toBe(123);
    expect(result.sample.linkQuality.droppedFrames).toBe(3);
    expect(result.sample.linkQuality.crcFailures).toBe(1);
  });
});
