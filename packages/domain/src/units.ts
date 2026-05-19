/**
 * Production unit constants. Imported wherever a unit label is rendered, so the UI cannot
 * drift from the contract in documents/data-dictionary.md.
 *
 * @req REQ-DATA-001  All UI uses canonical unit labels from this file.
 */

export const UNITS = {
  ECG: 'mV',
  HR: 'bpm',
  HRV: 'ms',
  SPO2: '%',
  QRS: 'ms',
  SD1: 'ms',
  SD2: 'ms',
  APEN: '', // dimensionless
  MOTION: '', // dimensionless index 0–255
} as const;

export type UnitOf<K extends keyof typeof UNITS> = (typeof UNITS)[K];
