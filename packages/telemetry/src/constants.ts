/**
 * Wire-frame constants. The contract recorded in documents/technical-decisions.md TD-003.
 * Firmware mirrors these values; a change here is a coordinated change across both trees.
 *
 * @req REQ-LINK-001  Versioned binary frame with CRC and field IDs.
 */

/** Frame schema version emitted by this codec. Receivers refuse unknown versions. */
export const FRAME_VERSION = 1;

/** Fixed sizes (in bytes) of the header and the CRC trailer. */
export const HEADER_BYTES = 10;
export const CRC_BYTES = 4;

/** Field IDs. Stable. New fields are appended with new IDs; IDs are never reused. */
export const FIELD_IDS = {
  ECG: 0x01,
  HR: 0x02,
  HRV: 0x03,
  SPO2: 0x04,
  QRS: 0x05,
  SD1: 0x06,
  SD2: 0x07,
  APEN: 0x08,
  MOTION: 0x09,
} as const;

export type FieldId = (typeof FIELD_IDS)[keyof typeof FIELD_IDS];

/** Byte length on the wire per field ID. The decoder uses this to advance the cursor. */
export const FIELD_BYTE_LENGTHS: Readonly<Record<FieldId, number>> = {
  [FIELD_IDS.ECG]: 2,
  [FIELD_IDS.HR]: 1,
  [FIELD_IDS.HRV]: 2,
  [FIELD_IDS.SPO2]: 1,
  [FIELD_IDS.QRS]: 2,
  [FIELD_IDS.SD1]: 2,
  [FIELD_IDS.SD2]: 2,
  [FIELD_IDS.APEN]: 2,
  [FIELD_IDS.MOTION]: 1,
};

/** Conversion factor applied at decode time. */
export const ECG_SCALE_MV_PER_LSB = 0.001;
export const APEN_SCALE = 1 / 1000;

export function isKnownFieldId(fieldId: number): fieldId is FieldId {
  return Object.values(FIELD_IDS).includes(fieldId as FieldId);
}
