/**
 * Validation helpers for Samples and plausibility tagging.
 *
 * @req REQ-DATA-002  Hard-reject bounds enforced at the native↔JS boundary.
 * @req REQ-DATA-003  Plausibility tags carried on every Sample for algorithm gating.
 */

import { tagPlausibility } from './ranges';
import { SampleSchema, type Sample, type SamplePlausibility } from './types';

export function validateSample(input: unknown): Sample {
  return SampleSchema.parse(input);
}

export function isValidSample(input: unknown): input is Sample {
  return SampleSchema.safeParse(input).success;
}

/**
 * Compute per-field plausibility tags for the measurements present on a sample. Fields not
 * present on the sample are absent in the result (rather than set to a default), so callers
 * cannot mistake "no measurement" for "in_range".
 */
export function plausibilityOf(sample: Sample): SamplePlausibility {
  const out: { -readonly [K in keyof SamplePlausibility]: SamplePlausibility[K] } = {};
  if (sample.ecg !== undefined) out.ecg = tagPlausibility('ECG', sample.ecg);
  if (sample.hr !== undefined) out.hr = tagPlausibility('HR', sample.hr);
  if (sample.hrv !== undefined) out.hrv = tagPlausibility('HRV', sample.hrv);
  if (sample.spo2 !== undefined) out.spo2 = tagPlausibility('SPO2', sample.spo2);
  if (sample.qrs !== undefined) out.qrs = tagPlausibility('QRS', sample.qrs);
  if (sample.sd1 !== undefined) out.sd1 = tagPlausibility('SD1', sample.sd1);
  if (sample.sd2 !== undefined) out.sd2 = tagPlausibility('SD2', sample.sd2);
  if (sample.apEn !== undefined) out.apEn = tagPlausibility('APEN', sample.apEn);
  if (sample.motion !== undefined) out.motion = tagPlausibility('MOTION', sample.motion);
  return out;
}
