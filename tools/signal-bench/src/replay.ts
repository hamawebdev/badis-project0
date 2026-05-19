/**
 * Core replay loop. Encodes each BenchStep, applies faults, decodes, converts to Sample,
 * tallies counts. Pure and deterministic given a seed.
 */

import {
  PLAUSIBILITY_RANGES,
  tagPlausibility,
  type LinkQuality,
  type Sample,
} from '@guardian/domain';
import {
  decodeFrame,
  encodeFrame,
  frameToSample,
  type DecodeError,
} from '@guardian/telemetry';
import { encodeStep } from './encode-step';
import { applyFaults, type InjectStats } from './fault-inject';
import { mulberry32 } from './rng';
import type {
  BenchReport,
  BenchScenario,
  DecodeErrorCounts,
  PlausibilityCounts,
} from './types';

const DEFAULT_SEED = 0x6c757a; // arbitrary, but recorded in the report.

export function replay(scenario: BenchScenario): BenchReport {
  const seed = scenario.faults?.seed ?? DEFAULT_SEED;
  const rng = mulberry32(seed);
  const probs = {
    dropProb: scenario.faults?.dropProb ?? 0,
    duplicateProb: scenario.faults?.duplicateProb ?? 0,
    crcCorruptProb: scenario.faults?.crcCorruptProb ?? 0,
  };

  const decodeErrors = makeDecodeErrorCounts();
  const plausibility = makePlausibilityCounts();
  const injectStats: InjectStats = { dropped: 0, duplicated: 0, crcCorrupted: 0 };

  let framesEncoded = 0;
  let framesAfterFaults = 0;
  let decodeOk = 0;
  let samplesEmitted = 0;
  let samplesHardRejected = 0;

  let droppedFramesRunning = 0;
  let crcFailuresRunning = 0;
  let lastSeenAt = 0;

  scenario.steps.forEach((step, i) => {
    framesEncoded += 1;
    const encoded = encodeFrame(encodeStep(step, i & 0xffff));
    const survivors = applyFaults(encoded, rng, probs, injectStats);
    framesAfterFaults += survivors.length;

    if (survivors.length === 0) {
      droppedFramesRunning += 1;
      return;
    }

    for (const wire of survivors) {
      const decoded = decodeFrame(wire);
      if (!decoded.ok) {
        bumpDecodeError(decodeErrors, decoded.error);
        if (decoded.error.kind === 'crc-mismatch') crcFailuresRunning += 1;
        continue;
      }
      decodeOk += 1;

      const linkQuality: LinkQuality = {
        droppedFrames: droppedFramesRunning,
        crcFailures: crcFailuresRunning,
        lastPacketAgeMs: Math.max(0, decoded.frame.deviceTsMs - lastSeenAt),
      };
      lastSeenAt = decoded.frame.deviceTsMs;

      const result = frameToSample(decoded.frame, linkQuality, scenario.provenance);
      if (!result.ok) {
        samplesHardRejected += 1;
        continue;
      }
      samplesEmitted += 1;
      countPlausibility(plausibility, result.sample);
    }
  });

  return {
    scenario: scenario.name,
    seed,
    framesEncoded,
    framesAfterFaults,
    framesDropped: injectStats.dropped,
    framesDuplicated: injectStats.duplicated,
    framesCrcCorrupted: injectStats.crcCorrupted,
    decodeOk,
    decodeErrors,
    samplesEmitted,
    samplesHardRejected,
    plausibilityCounts: plausibility,
  };
}

function makeDecodeErrorCounts(): DecodeErrorCounts {
  return {
    'too-short': 0,
    'unsupported-version': 0,
    'crc-mismatch': 0,
    'payload-length-mismatch': 0,
    'unknown-field-id': 0,
    'truncated-field': 0,
  };
}

function bumpDecodeError(
  counts: DecodeErrorCounts,
  err: DecodeError,
): void {
  (counts as Record<string, number>)[err.kind] =
    (counts as Record<string, number>)[err.kind]! + 1;
}

function makePlausibilityCounts(): PlausibilityCounts {
  const zero = () => ({ in_range: 0, out_of_range: 0 });
  return {
    ecg: zero(),
    hr: zero(),
    hrv: zero(),
    spo2: zero(),
    qrs: zero(),
    sd1: zero(),
    sd2: zero(),
    apEn: zero(),
    motion: zero(),
  };
}

function countPlausibility(counts: PlausibilityCounts, sample: Sample): void {
  if (sample.ecg !== undefined) bump(counts.ecg, 'ECG', sample.ecg);
  if (sample.hr !== undefined) bump(counts.hr, 'HR', sample.hr);
  if (sample.hrv !== undefined) bump(counts.hrv, 'HRV', sample.hrv);
  if (sample.spo2 !== undefined) bump(counts.spo2, 'SPO2', sample.spo2);
  if (sample.qrs !== undefined) bump(counts.qrs, 'QRS', sample.qrs);
  if (sample.sd1 !== undefined) bump(counts.sd1, 'SD1', sample.sd1);
  if (sample.sd2 !== undefined) bump(counts.sd2, 'SD2', sample.sd2);
  if (sample.apEn !== undefined) bump(counts.apEn, 'APEN', sample.apEn);
  if (sample.motion !== undefined) bump(counts.motion, 'MOTION', sample.motion);
}

function bump(
  bucket: { in_range: number; out_of_range: number },
  field: keyof typeof PLAUSIBILITY_RANGES,
  value: number,
): void {
  if (tagPlausibility(field, value) === 'in_range') bucket.in_range += 1;
  else bucket.out_of_range += 1;
}
