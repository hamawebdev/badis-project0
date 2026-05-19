/**
 * Encode a wire frame. Used by tests and by the eventual signal simulator in
 * tools/signal-bench. Firmware does not use this encoder — it owns its own implementation
 * that must match this contract.
 *
 * @req REQ-LINK-001  Versioned binary frame with CRC and field IDs.
 */

import {
  CRC_BYTES,
  FIELD_BYTE_LENGTHS,
  FIELD_IDS,
  FRAME_VERSION,
  HEADER_BYTES,
  isKnownFieldId,
} from './constants';
import { crc32 } from './crc32';
import type { EncodeInput } from './types';

export function encodeFrame(input: EncodeInput): Uint8Array {
  const version = input.version ?? FRAME_VERSION;
  const flags = input.flags ?? 0;

  // Validate inputs early — encodeFrame is used by tests, so loud failures here are good.
  for (const f of input.fields) {
    if (!isKnownFieldId(f.fieldId)) {
      throw new Error(`encodeFrame: unknown fieldId 0x${f.fieldId.toString(16)}`);
    }
  }

  // Compute payload length.
  let payloadLen = 0;
  for (const f of input.fields) {
    payloadLen += 1 + FIELD_BYTE_LENGTHS[f.fieldId];
  }
  if (payloadLen > 0xffff) {
    throw new Error(`encodeFrame: payload too large (${payloadLen})`);
  }

  const total = HEADER_BYTES + payloadLen + CRC_BYTES;
  const buffer = new Uint8Array(total);
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

  // Header
  view.setUint8(0, version);
  view.setUint8(1, flags);
  view.setUint16(2, input.seq, true);
  view.setUint32(4, input.deviceTsMs, true);
  view.setUint16(8, payloadLen, true);

  // Payload
  let cursor = HEADER_BYTES;
  for (const f of input.fields) {
    view.setUint8(cursor, f.fieldId);
    cursor += 1;
    writeFieldValue(view, cursor, f.fieldId, f.raw);
    cursor += FIELD_BYTE_LENGTHS[f.fieldId];
  }

  // CRC over header + payload
  const crc = crc32(buffer.subarray(0, HEADER_BYTES + payloadLen));
  view.setUint32(HEADER_BYTES + payloadLen, crc, true);

  return buffer;
}

function writeFieldValue(view: DataView, offset: number, fieldId: number, raw: number): void {
  const byteLength = FIELD_BYTE_LENGTHS[fieldId as keyof typeof FIELD_BYTE_LENGTHS];
  if (byteLength === 1) {
    view.setUint8(offset, raw & 0xff);
    return;
  }
  if (fieldId === FIELD_IDS.ECG) {
    view.setInt16(offset, raw, true);
    return;
  }
  view.setUint16(offset, raw & 0xffff, true);
}
