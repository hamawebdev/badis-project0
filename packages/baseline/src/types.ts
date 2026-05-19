/**
 * Personal-baseline types. Pure data; the numbers that drive learning live in BaselineConfig.
 *
 * @req REQ-BASE-001  Baseline carries a confidence value surfaced to the user.
 * @req REQ-BASE-002  Baseline carries the samplesUsed count and is bounded.
 * @hazard HAZ-BASE-001  Baseline corruption — config policy and confidence are the
 *                       mitigations exposed in this contract.
 */

/** Immutable per-user baseline. Produced by `freeze()` from a `BaselineState`. */
export type Baseline = {
  readonly createdAt: number; // ms epoch
  readonly hrMean: number;
  readonly hrvMean: number;
  readonly sd1Mean: number;
  readonly sd2Mean: number;
  /** Number of Samples that contributed (motion-gated). */
  readonly samplesUsed: number;
  /** Confidence in [0, 1]. v0 is a placeholder; v1 will define the clinical model. */
  readonly confidence: number;
};

/** Per-Sample delta against a frozen Baseline. Fields are absent if their Sample channel was. */
export type BaselineDelta = {
  readonly ts: number;
  readonly hrDelta?: number;
  readonly hrvDelta?: number;
  readonly sd1Delta?: number;
  readonly sd2Delta?: number;
};

/** Configuration. Numbers are placeholders for v0; ticket E2.1 replaces them with
 *  values derived empirically against the locked reference dataset. */
export type BaselineConfig = {
  /** Minimum number of motion-gated Samples required before `freeze()` will succeed. */
  readonly minSamples: number;
  /** Maximum motion-index value above which a Sample is excluded from learning. */
  readonly maxMotionForLearning: number;
  /** Maximum number of Samples retained internally; older Samples are aggregated and dropped. */
  readonly windowSamples: number;
};

export const DEFAULT_BASELINE_CONFIG: BaselineConfig = {
  // Placeholders aligned to the prototype's 120-min / 5000-sample order of magnitude,
  // but ticket E2.1 will replace these with empirically-derived values.
  minSamples: 5000,
  maxMotionForLearning: 60,
  windowSamples: 7200,
};

/** In-progress accumulator. Internal state; `freeze()` is the canonical reader. */
export type BaselineState = {
  readonly config: BaselineConfig;
  readonly samplesUsed: number;
  readonly hrSum: number;
  readonly hrvSum: number;
  readonly sd1Sum: number;
  readonly sd2Sum: number;
  readonly hrSamplesUsed: number;
  readonly hrvSamplesUsed: number;
  readonly sd1SamplesUsed: number;
  readonly sd2SamplesUsed: number;
};
