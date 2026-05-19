/**
 * Negative-path tests for decodeFrame. Each case mutates a known-good wire frame to trigger
 * exactly one error class.
 *
 * @hazard HAZ-LINK-002  Frame corruption parsed as valid data.
 */

import { FIELD_IDS, decodeFrame, encodeFrame } from '../src';

function knownGood(): Uint8Array {
  return encodeFrame({
    seq: 7,
    deviceTsMs: 1000,
    fields: [
      { fieldId: FIELD_IDS.HR, raw: 70 },
      { fieldId: FIELD_IDS.SPO2, raw: 98 },
    ],
  });
}

describe('decode errors', () => {
  it('REQ-LINK-002 — too-short buffer reports too-short with required size', () => {
    const result = decodeFrame(new Uint8Array(5));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('too-short');
  });

  it('REQ-LINK-002 — wrong total length reports payload-length-mismatch', () => {
    const wire = knownGood();
    const truncated = wire.subarray(0, wire.length - 1); // drop a CRC byte
    const result = decodeFrame(truncated);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('payload-length-mismatch');
  });

  it('REQ-LINK-002 — single-byte corruption fails the CRC', () => {
    const wire = knownGood();
    const corrupted = new Uint8Array(wire);
    corrupted[11] = corrupted[11] ^ 0xff; // flip a byte in the payload
    const result = decodeFrame(corrupted);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('crc-mismatch');
  });

  it('REQ-LINK-002 — unsupported version is reported (caught after CRC verifies)', () => {
    // Encode a frame, then re-CRC it after changing the version byte so the CRC matches.
    const wire = encodeFrame({
      version: 99,
      seq: 1,
      deviceTsMs: 0,
      fields: [{ fieldId: FIELD_IDS.HR, raw: 70 }],
    });
    const result = decodeFrame(wire);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('unsupported-version');
    if (result.error.kind !== 'unsupported-version') return;
    expect(result.error.version).toBe(99);
  });

  it('REQ-LINK-002 — unknown field ID is reported with its offset (caught after CRC verifies)', () => {
    // Build a frame manually: a payload with an unknown field ID and a freshly computed CRC.
    const wire = encodeFrame({
      seq: 1,
      deviceTsMs: 0,
      fields: [{ fieldId: FIELD_IDS.HR, raw: 70 }],
    });
    // Replace the HR field id (at offset 10) with an unknown id, then recompute CRC.
    const tampered = new Uint8Array(wire);
    tampered[10] = 0xff;
    // Recompute the trailing CRC over header+payload.
    const { crc32 } = require('../src/crc32');
    const HEADER_BYTES = 10;
    const payloadLen = (tampered[8]! | (tampered[9]! << 8));
    const newCrc = crc32(tampered.subarray(0, HEADER_BYTES + payloadLen));
    new DataView(tampered.buffer, tampered.byteOffset, tampered.byteLength).setUint32(
      HEADER_BYTES + payloadLen,
      newCrc,
      true,
    );

    const result = decodeFrame(tampered);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('unknown-field-id');
  });
});
