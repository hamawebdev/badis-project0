/**
 * In-app domain types. Mirrors documents/data-dictionary.md §3.
 *
 * The composite Sample treats every measurement as optional because the production wire
 * frame separates ECG (200 Hz) from the derived metrics (1 Hz). A decoded frame produces
 * a Sample with only the fields that frame carried.
 *
 * @req REQ-DATA-004  Sample shape matches the data dictionary §3.
 */

import { z } from 'zod';
import { HARD_REJECT_RANGES, type PlausibilityTag } from './ranges';

const ts = z.number().int().nonnegative();
const r = (min: number, max: number) => z.number().gte(min).lte(max);

// -----------------------------------------------------------------------------
// Field-level schemas
// -----------------------------------------------------------------------------

export const EcgSchema = z.object({
  ts,
  mV: r(HARD_REJECT_RANGES.ECG.min, HARD_REJECT_RANGES.ECG.max),
});
export type Ecg = z.infer<typeof EcgSchema>;

export const HeartRateSchema = z.object({
  ts,
  bpm: r(HARD_REJECT_RANGES.HR.min, HARD_REJECT_RANGES.HR.max),
});
export type HeartRate = z.infer<typeof HeartRateSchema>;

export const HrvSchema = z.object({
  ts,
  ms: r(HARD_REJECT_RANGES.HRV.min, HARD_REJECT_RANGES.HRV.max),
});
export type Hrv = z.infer<typeof HrvSchema>;

export const Spo2Schema = z.object({
  ts,
  percent: r(HARD_REJECT_RANGES.SPO2.min, HARD_REJECT_RANGES.SPO2.max),
});
export type Spo2 = z.infer<typeof Spo2Schema>;

export const QrsWidthSchema = z.object({
  ts,
  ms: r(HARD_REJECT_RANGES.QRS.min, HARD_REJECT_RANGES.QRS.max),
});
export type QrsWidth = z.infer<typeof QrsWidthSchema>;

export const PoincareSd1Schema = z.object({
  ts,
  ms: r(HARD_REJECT_RANGES.SD1.min, HARD_REJECT_RANGES.SD1.max),
});
export type PoincareSd1 = z.infer<typeof PoincareSd1Schema>;

export const PoincareSd2Schema = z.object({
  ts,
  ms: r(HARD_REJECT_RANGES.SD2.min, HARD_REJECT_RANGES.SD2.max),
});
export type PoincareSd2 = z.infer<typeof PoincareSd2Schema>;

export const ApproxEntropySchema = z.object({
  ts,
  value: r(HARD_REJECT_RANGES.APEN.min, HARD_REJECT_RANGES.APEN.max),
});
export type ApproxEntropy = z.infer<typeof ApproxEntropySchema>;

export const MotionActivitySchema = z.object({
  ts,
  index: r(HARD_REJECT_RANGES.MOTION.min, HARD_REJECT_RANGES.MOTION.max),
});
export type MotionActivity = z.infer<typeof MotionActivitySchema>;

// -----------------------------------------------------------------------------
// Composite types
// -----------------------------------------------------------------------------

export const LinkQualitySchema = z.object({
  droppedFrames: z.number().int().nonnegative(),
  crcFailures: z.number().int().nonnegative(),
  lastPacketAgeMs: z.number().nonnegative(),
  rssi: z.number().optional(),
});
export type LinkQuality = z.infer<typeof LinkQualitySchema>;

/** Snapshot of one device-timestamped telemetry record. All measurements optional. */
export const SampleSchema = z.object({
  ts,
  provenance: z.enum(['prototype', 'production-hw']),
  ecg: EcgSchema.shape.mV.optional(),
  hr: HeartRateSchema.shape.bpm.optional(),
  hrv: HrvSchema.shape.ms.optional(),
  spo2: Spo2Schema.shape.percent.optional(),
  qrs: QrsWidthSchema.shape.ms.optional(),
  sd1: PoincareSd1Schema.shape.ms.optional(),
  sd2: PoincareSd2Schema.shape.ms.optional(),
  apEn: ApproxEntropySchema.shape.value.optional(),
  motion: MotionActivitySchema.shape.index.optional(),
  linkQuality: LinkQualitySchema,
});
export type Sample = z.infer<typeof SampleSchema>;

export const BaselineDeltaSchema = z.object({
  ts,
  hrDelta: z.number().optional(),
  hrvDelta: z.number().optional(),
  sd1Delta: z.number().optional(),
  sd2Delta: z.number().optional(),
});
export type BaselineDelta = z.infer<typeof BaselineDeltaSchema>;

// -----------------------------------------------------------------------------
// Plausibility tags carried alongside a Sample (computed, never on the wire)
// -----------------------------------------------------------------------------

export type SamplePlausibility = {
  readonly hr?: PlausibilityTag;
  readonly hrv?: PlausibilityTag;
  readonly spo2?: PlausibilityTag;
  readonly qrs?: PlausibilityTag;
  readonly sd1?: PlausibilityTag;
  readonly sd2?: PlausibilityTag;
  readonly apEn?: PlausibilityTag;
  readonly motion?: PlausibilityTag;
  readonly ecg?: PlausibilityTag;
};
