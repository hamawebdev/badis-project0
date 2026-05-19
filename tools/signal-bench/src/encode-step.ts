/**
 * Convert a BenchStep into an EncodeInput consumable by @guardian/telemetry's encoder.
 */

import { FIELD_IDS, type EncodeInput } from '@guardian/telemetry';
import type { BenchStep } from './types';

export function encodeStep(step: BenchStep, seq: number): EncodeInput {
  const fields: EncodeInput['fields'] = [];
  if (step.ecgRaw !== undefined) fields.push({ fieldId: FIELD_IDS.ECG, raw: step.ecgRaw });
  if (step.hr !== undefined) fields.push({ fieldId: FIELD_IDS.HR, raw: step.hr });
  if (step.hrv !== undefined) fields.push({ fieldId: FIELD_IDS.HRV, raw: step.hrv });
  if (step.spo2 !== undefined) fields.push({ fieldId: FIELD_IDS.SPO2, raw: step.spo2 });
  if (step.qrs !== undefined) fields.push({ fieldId: FIELD_IDS.QRS, raw: step.qrs });
  if (step.sd1 !== undefined) fields.push({ fieldId: FIELD_IDS.SD1, raw: step.sd1 });
  if (step.sd2 !== undefined) fields.push({ fieldId: FIELD_IDS.SD2, raw: step.sd2 });
  if (step.apEnRaw !== undefined) fields.push({ fieldId: FIELD_IDS.APEN, raw: step.apEnRaw });
  if (step.motion !== undefined) fields.push({ fieldId: FIELD_IDS.MOTION, raw: step.motion });
  return { seq, deviceTsMs: step.deviceTsMs, fields };
}
