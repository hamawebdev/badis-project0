/**
 * Round-trip and golden-frame tests for the wire codec.
 *
 * Strategy:
 *  - Encode a known frame, decode it back, assert equality.
 *  - Verify exact byte layout for a tiny representative frame so any unintentional change
 *    to header byte order, endianness, or field encoding is caught immediately.
 *  - Decode error paths in __tests__/decoder-errors.test.ts.
 */

import { FIELD_IDS, FRAME_VERSION, decodeFrame, encodeFrame } from '../src';
import type { DecodedField } from '../src/types';

function asHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

describe('encode → decode round trip', () => {
  it('REQ-LINK-001 — full 9-field sample round trips byte-identically', () => {
    const fields: DecodedField[] = [
      { fieldId: FIELD_IDS.ECG, raw: 1500 },     // 1.5 mV after scaling
      { fieldId: FIELD_IDS.HR, raw: 72 },
      { fieldId: FIELD_IDS.HRV, raw: 45 },
      { fieldId: FIELD_IDS.SPO2, raw: 98 },
      { fieldId: FIELD_IDS.QRS, raw: 90 },
      { fieldId: FIELD_IDS.SD1, raw: 22 },
      { fieldId: FIELD_IDS.SD2, raw: 65 },
      { fieldId: FIELD_IDS.APEN, raw: 1000 },    // 1.0 after scaling
      { fieldId: FIELD_IDS.MOTION, raw: 20 },
    ];
    const wire = encodeFrame({ seq: 1, deviceTsMs: 1_234_567, fields });
    const result = decodeFrame(wire);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.frame.version).toBe(FRAME_VERSION);
    expect(result.frame.seq).toBe(1);
    expect(result.frame.deviceTsMs).toBe(1_234_567);
    expect(result.frame.fields).toEqual(fields);
  });

  it('REQ-LINK-001 — signed ECG raw value round trips through int16 (negative)', () => {
    const wire = encodeFrame({
      seq: 2,
      deviceTsMs: 100,
      fields: [{ fieldId: FIELD_IDS.ECG, raw: -1500 }],
    });
    const result = decodeFrame(wire);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.frame.fields[0]).toEqual({ fieldId: FIELD_IDS.ECG, raw: -1500 });
  });

  it('REQ-LINK-001 — empty-payload frame is valid', () => {
    const wire = encodeFrame({ seq: 0, deviceTsMs: 0, fields: [] });
    expect(wire.length).toBe(10 + 0 + 4); // header + payload + crc
    const result = decodeFrame(wire);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.frame.fields).toEqual([]);
  });
});

describe('golden frame — exact byte layout', () => {
  // A frame with version=1, flags=0, seq=0x0001, deviceTsMs=0x00000064 (100),
  // payloadLen=2, payload = [HR=72]. Captured to lock the wire format.
  it('REQ-LINK-001 — known input produces stable wire bytes (header layout fixed)', () => {
    const wire = encodeFrame({
      seq: 1,
      deviceTsMs: 100,
      fields: [{ fieldId: FIELD_IDS.HR, raw: 72 }],
    });

    // Expected layout (little-endian):
    //   01 00       version, flags
    //   01 00       seq = 0x0001
    //   64 00 00 00 deviceTsMs = 100
    //   02 00       payloadLen = 2
    //   02 48       fieldId=HR(0x02), raw=72(0x48)
    //   xx xx xx xx CRC (computed)
    const fixed = wire.subarray(0, 12);
    expect(asHex(fixed)).toBe('010001006400000002000248');

    // Round-trip still works for sanity.
    const decoded = decodeFrame(wire);
    expect(decoded.ok).toBe(true);
  });
});
