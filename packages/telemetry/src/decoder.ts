/**
 * Decode a single wire frame.
 *
 * The decoder is total: every input produces a typed result. Decode errors are observable
 * link-quality telemetry and never throw.
 *
 * @req REQ-LINK-001  Versioned binary frame with CRC and field IDs.
 * @req REQ-LINK-002  Reject frames with CRC mismatch, truncation, or unknown fields.
 * @hazard HAZ-LINK-002  Frame corruption parsed as valid data.
 */

import {
  CRC_BYTES,
  FIELD_BYTE_LENGTHS,
  FRAME_VERSION,
  HEADER_BYTES,
  isKnownFieldId,
} from './constants';
import { crc32 } from './crc32';
import type { DecodeError, DecodeResult, DecodedField, DecodedFrame } from './types';

export function decodeFrame(buffer: Uint8Array): DecodeResult {
  if (buffer.length < HEADER_BYTES + CRC_BYTES) {
    return fail({
      kind: 'too-short',
      need: HEADER_BYTES + CRC_BYTES,
      have: buffer.length,
    });
  }

  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const version = view.getUint8(0);
  const flags = view.getUint8(1);
  const seq = view.getUint16(2, true);
  const deviceTsMs = view.getUint32(4, true);
  const payloadLen = view.getUint16(8, true);

  const expectedTotal = HEADER_BYTES + payloadLen + CRC_BYTES;
  if (buffer.length !== expectedTotal) {
    return fail({
      kind: 'payload-length-mismatch',
      declared: payloadLen,
      actual: buffer.length - HEADER_BYTES - CRC_BYTES,
    });
  }

  // Verify CRC before reading the payload. CRC is computed over header + payload only.
  const crcOffset = HEADER_BYTES + payloadLen;
  const declaredCrc = view.getUint32(crcOffset, true);
  const computedCrc = crc32(buffer.subarray(0, crcOffset));
  if (declaredCrc !== computedCrc) {
    return fail({ kind: 'crc-mismatch', expected: declaredCrc, actual: computedCrc });
  }

  // CRC matches the declared version even if the version itself is unsupported.
  // Reject after CRC check so a corrupted version byte doesn't silently look like an
  // unsupported version.
  if (version !== FRAME_VERSION) {
    return fail({ kind: 'unsupported-version', version });
  }

  const fields: DecodedField[] = [];
  let cursor = HEADER_BYTES;
  const payloadEnd = HEADER_BYTES + payloadLen;

  while (cursor < payloadEnd) {
    const fieldId = view.getUint8(cursor);
    cursor += 1;
    if (!isKnownFieldId(fieldId)) {
      return fail({ kind: 'unknown-field-id', fieldId, offset: cursor - 1 });
    }
    const byteLength = FIELD_BYTE_LENGTHS[fieldId];
    if (cursor + byteLength > payloadEnd) {
      return fail({ kind: 'truncated-field', fieldId, offset: cursor - 1 });
    }
    const raw = readFieldValue(view, cursor, fieldId);
    fields.push({ fieldId, raw });
    cursor += byteLength;
  }

  const frame: DecodedFrame = {
    version,
    flags,
    seq,
    deviceTsMs,
    fields,
  };
  return { ok: true, frame };
}

function readFieldValue(view: DataView, offset: number, fieldId: number): number {
  const byteLength = FIELD_BYTE_LENGTHS[fieldId as keyof typeof FIELD_BYTE_LENGTHS];
  if (byteLength === 1) {
    // All 1-byte fields (HR, SPO2, MOTION) are unsigned in v0.
    return view.getUint8(offset);
  }
  // 2-byte fields. ECG is the only signed field; everything else is unsigned.
  // (FieldId 0x01 is ECG; checked by constant.)
  if (fieldId === 0x01) {
    return view.getInt16(offset, true);
  }
  return view.getUint16(offset, true);
}

function fail(error: DecodeError): DecodeResult {
  return { ok: false, error };
}
