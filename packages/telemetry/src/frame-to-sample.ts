/**
 * Convert a DecodedFrame to a domain Sample. Applies per-field scale factors and the
 * hard-reject range from @guardian/domain.
 *
 * Separated from decodeFrame so the binary parser is purely about binary correctness; the
 * domain-level validity check (HARD_REJECT) is the responsibility of this function.
 *
 * @req REQ-DATA-002  Hard-reject bounds enforced at the native↔JS boundary.
 * @req REQ-LINK-001  Frame→Sample conversion is deterministic and lossless apart from scaling.
 * @hazard HAZ-LINK-002  Frame corruption parsed as valid data.
 */

import {
  type LinkQuality,
  type Sample,
  isWithinHardReject,
} from '@guardian/domain';

import { APEN_SCALE, ECG_SCALE_MV_PER_LSB, FIELD_IDS } from './constants';
import type { DecodedFrame, FrameToSampleError } from './types';

export type FrameToSampleResult =
  | { readonly ok: true; readonly sample: Sample }
  | { readonly ok: false; readonly error: FrameToSampleError };

export function frameToSample(
  frame: DecodedFrame,
  linkQuality: LinkQuality,
  provenance: Sample['provenance'],
): FrameToSampleResult {
  const sample: { -readonly [K in keyof Sample]: Sample[K] } = {
    ts: frame.deviceTsMs,
    provenance,
    linkQuality,
  };

  for (const f of frame.fields) {
    switch (f.fieldId) {
      case FIELD_IDS.ECG: {
        const mV = f.raw * ECG_SCALE_MV_PER_LSB;
        if (!isWithinHardReject('ECG', mV)) {
          return rejected(f.fieldId, mV);
        }
        sample.ecg = mV;
        break;
      }
      case FIELD_IDS.HR: {
        if (!isWithinHardReject('HR', f.raw)) return rejected(f.fieldId, f.raw);
        sample.hr = f.raw;
        break;
      }
      case FIELD_IDS.HRV: {
        if (!isWithinHardReject('HRV', f.raw)) return rejected(f.fieldId, f.raw);
        sample.hrv = f.raw;
        break;
      }
      case FIELD_IDS.SPO2: {
        if (!isWithinHardReject('SPO2', f.raw)) return rejected(f.fieldId, f.raw);
        sample.spo2 = f.raw;
        break;
      }
      case FIELD_IDS.QRS: {
        if (!isWithinHardReject('QRS', f.raw)) return rejected(f.fieldId, f.raw);
        sample.qrs = f.raw;
        break;
      }
      case FIELD_IDS.SD1: {
        if (!isWithinHardReject('SD1', f.raw)) return rejected(f.fieldId, f.raw);
        sample.sd1 = f.raw;
        break;
      }
      case FIELD_IDS.SD2: {
        if (!isWithinHardReject('SD2', f.raw)) return rejected(f.fieldId, f.raw);
        sample.sd2 = f.raw;
        break;
      }
      case FIELD_IDS.APEN: {
        const value = f.raw * APEN_SCALE;
        if (!isWithinHardReject('APEN', value)) return rejected(f.fieldId, value);
        sample.apEn = value;
        break;
      }
      case FIELD_IDS.MOTION: {
        if (!isWithinHardReject('MOTION', f.raw)) return rejected(f.fieldId, f.raw);
        sample.motion = f.raw;
        break;
      }
    }
  }

  return { ok: true, sample: sample as Sample };
}

function rejected(fieldId: number, scaledValue: number): FrameToSampleResult {
  return { ok: false, error: { kind: 'hard-reject', fieldId, scaledValue } };
}
