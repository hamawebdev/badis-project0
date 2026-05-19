/**
 * Plausibility and hard-reject ranges per field. Authoritative copy of the ranges in
 * documents/data-dictionary.md §2. Any change here must be paired with a data-dictionary update.
 *
 * - "plausible" range: values within this window are tagged `in_range` by tagPlausibility().
 *   Values outside the plausible range but inside the hard-reject range are still emitted as a
 *   Sample (tagged `out_of_range`) so downstream algorithms can decide what to do.
 * - "hardReject" range: values outside this window are treated as a sensor or codec fault.
 *   They are dropped at the boundary (see @guardian/telemetry) and never reach the algorithm
 *   packages as a Sample.
 *
 * @req REQ-DATA-002  Hard-reject bounds enforced at the native↔JS boundary.
 * @req REQ-DATA-003  Plausibility tags carried on every Sample for algorithm gating.
 */

export type Range = { readonly min: number; readonly max: number };

type FieldKey =
  | 'ECG'
  | 'HR'
  | 'HRV'
  | 'SPO2'
  | 'QRS'
  | 'SD1'
  | 'SD2'
  | 'APEN'
  | 'MOTION';

export const PLAUSIBILITY_RANGES: Readonly<Record<FieldKey, Range>> = {
  ECG: { min: -5.0, max: 5.0 },
  HR: { min: 30, max: 220 },
  HRV: { min: 5, max: 250 },
  SPO2: { min: 70, max: 100 },
  QRS: { min: 40, max: 200 },
  SD1: { min: 1, max: 200 },
  SD2: { min: 1, max: 400 },
  APEN: { min: 0.0, max: 3.0 },
  MOTION: { min: 0, max: 200 },
};

export const HARD_REJECT_RANGES: Readonly<Record<FieldKey, Range>> = {
  ECG: { min: -10.0, max: 10.0 },
  HR: { min: 20, max: 250 },
  HRV: { min: 0, max: 500 },
  SPO2: { min: 50, max: 100 },
  QRS: { min: 20, max: 400 },
  SD1: { min: 0, max: 500 },
  SD2: { min: 0, max: 1000 },
  APEN: { min: 0.0, max: 5.0 },
  MOTION: { min: 0, max: 255 },
};

export type PlausibilityTag = 'in_range' | 'out_of_range';

export function tagPlausibility(field: FieldKey, value: number): PlausibilityTag {
  const r = PLAUSIBILITY_RANGES[field];
  return value >= r.min && value <= r.max ? 'in_range' : 'out_of_range';
}

/**
 * Boundary check: returns true if the value falls inside the hard-reject range. A `false`
 * result means the producer (firmware or codec) emitted a value that violates the contract;
 * the caller must drop it.
 */
export function isWithinHardReject(field: FieldKey, value: number): boolean {
  const r = HARD_REJECT_RANGES[field];
  return value >= r.min && value <= r.max;
}

export type { FieldKey };
