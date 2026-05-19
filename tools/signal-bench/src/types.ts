/**
 * Bench scenario and report types. JSON-serializable.
 */

import type { Sample } from '@guardian/domain';

/** One time-step of telemetry. Any subset of fields may be present per step. */
export type BenchStep = {
  readonly deviceTsMs: number;
  /** ECG raw int16 (post-scale value = raw × 0.001 mV). */
  readonly ecgRaw?: number;
  readonly hr?: number;
  readonly hrv?: number;
  readonly spo2?: number;
  readonly qrs?: number;
  readonly sd1?: number;
  readonly sd2?: number;
  /** ApEn raw uint16 (post-scale value = raw × 0.001). */
  readonly apEnRaw?: number;
  readonly motion?: number;
};

export type BenchFaults = {
  /** PRNG seed; absent means use a default. */
  readonly seed?: number;
  /** Probability in [0,1] that a given frame is dropped before reaching the decoder. */
  readonly dropProb?: number;
  /** Probability in [0,1] that a given frame is duplicated. */
  readonly duplicateProb?: number;
  /** Probability in [0,1] that a single byte in the frame's payload is flipped. */
  readonly crcCorruptProb?: number;
};

export type BenchScenario = {
  readonly name: string;
  readonly description: string;
  readonly provenance: Sample['provenance'];
  readonly steps: ReadonlyArray<BenchStep>;
  readonly faults?: BenchFaults;
};

export type DecodeErrorCounts = {
  readonly 'too-short': number;
  readonly 'unsupported-version': number;
  readonly 'crc-mismatch': number;
  readonly 'payload-length-mismatch': number;
  readonly 'unknown-field-id': number;
  readonly 'truncated-field': number;
};

export type PerFieldPlausibility = {
  readonly in_range: number;
  readonly out_of_range: number;
};

export type PlausibilityCounts = {
  readonly ecg: PerFieldPlausibility;
  readonly hr: PerFieldPlausibility;
  readonly hrv: PerFieldPlausibility;
  readonly spo2: PerFieldPlausibility;
  readonly qrs: PerFieldPlausibility;
  readonly sd1: PerFieldPlausibility;
  readonly sd2: PerFieldPlausibility;
  readonly apEn: PerFieldPlausibility;
  readonly motion: PerFieldPlausibility;
};

export type BenchReport = {
  readonly scenario: string;
  readonly seed: number;
  readonly framesEncoded: number;
  readonly framesAfterFaults: number;
  readonly framesDropped: number;
  readonly framesDuplicated: number;
  readonly framesCrcCorrupted: number;
  readonly decodeOk: number;
  readonly decodeErrors: DecodeErrorCounts;
  readonly samplesEmitted: number;
  readonly samplesHardRejected: number;
  readonly plausibilityCounts: PlausibilityCounts;
};
