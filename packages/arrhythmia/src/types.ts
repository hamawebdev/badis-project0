/**
 * Types for the MVP rule-based detector.
 *
 * @req REQ-DET-001  Critical events fire only after sustained violation, not on a single spike.
 * @hazard HAZ-DET-002  False-positive critical arrhythmia.
 */

export type DetectionKind = 'hr-high' | 'hr-low' | 'spo2-low' | 'hr-baseline-deviation';

export type Detection = {
  readonly ts: number;
  readonly kind: DetectionKind;
  readonly durationMs: number;
  readonly observedValue: number;
};

export type DetectorConfig = {
  readonly hrUpperAbs: number;
  readonly hrLowerAbs: number;
  readonly spo2LowerAbs: number;
  readonly hrBaselineDelta: number;
  readonly persistenceMs: number;
};

/** Default thresholds. Placeholder values for MVP; ticket E2.2 replaces this. */
export const DEFAULT_DETECTOR_CONFIG: DetectorConfig = {
  hrUpperAbs: 180,
  hrLowerAbs: 35,
  spo2LowerAbs: 90,
  hrBaselineDelta: 25,
  persistenceMs: 8000,
};

/**
 * Per-rule violation tracker. `startedAt = null` means the rule is currently satisfied
 * (no ongoing violation). Otherwise it carries the timestamp of the first Sample that
 * tripped the rule, used to compute duration.
 */
export type RuleState = { readonly startedAt: number | null };

export type DetectorState = {
  readonly config: DetectorConfig;
  readonly hrHigh: RuleState;
  readonly hrLow: RuleState;
  readonly spo2Low: RuleState;
  readonly hrBaselineDeviation: RuleState;
};
