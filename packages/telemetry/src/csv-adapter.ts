/**
 * CSV adapter for the prototype ESP32 firmware's wire format.
 *
 * The prototype emits one CSV line per Sample over BLE notifications, newline-delimited:
 *     ECG,HR,HRV,SpO2,QRS,SD1,SD2,ApEn,Motion\n
 *
 * Field order matches documents/data-dictionary.md §2 (F01..F09). Field units match the
 * data dictionary's production units **except QRS**, which the prototype emits in
 * fractional seconds and the prototype's medical_engine.dart multiplies by 1000 to get
 * milliseconds (per data-dictionary §2 F05). This adapter applies that same conversion.
 *
 * Used by the MVP BLE service (src/services/ble.ts). Once the production firmware speaks
 * the binary frame format (TD-003), the BLE service switches to the binary decoder
 * (decodeFrame + frameToSample) and this adapter retires.
 */

import {
  type LinkQuality,
  type Sample,
  isWithinHardReject,
} from '@guardian/domain';

export type CsvAdapterError =
  | { readonly kind: 'wrong-column-count'; readonly got: number }
  | { readonly kind: 'non-numeric'; readonly column: number; readonly raw: string }
  | { readonly kind: 'hard-reject'; readonly column: number; readonly value: number };

export type CsvAdapterResult =
  | { readonly ok: true; readonly sample: Sample }
  | { readonly ok: false; readonly error: CsvAdapterError };

/**
 * Parse one already-trimmed CSV line into a Sample.
 *
 * The caller is responsible for newline accumulation (see src/services/ble.ts) and for
 * supplying the link-quality and arrival-timestamp metadata that aren't in the wire line.
 */
export function csvLineToSample(
  line: string,
  receivedAtMs: number,
  linkQuality: LinkQuality,
  provenance: Sample['provenance'] = 'prototype',
): CsvAdapterResult {
  const cols = line.split(',');
  if (cols.length !== 9) {
    return { ok: false, error: { kind: 'wrong-column-count', got: cols.length } };
  }

  const nums: number[] = new Array(9);
  for (let i = 0; i < 9; i++) {
    const raw = cols[i]!.trim();
    const n = Number(raw);
    if (raw === '' || !Number.isFinite(n)) {
      return { ok: false, error: { kind: 'non-numeric', column: i, raw } };
    }
    nums[i] = n;
  }

  // Apply the QRS s → ms conversion. Other fields are already in their target units.
  const ecg = nums[0]!;
  const hr = nums[1]!;
  const hrv = nums[2]!;
  const spo2 = nums[3]!;
  const qrsMs = nums[4]! * 1000;
  const sd1 = nums[5]!;
  const sd2 = nums[6]!;
  const apEn = nums[7]!;
  const motion = nums[8]!;

  const checks: Array<[keyof Pick<Sample, 'ecg' | 'hr' | 'hrv' | 'spo2' | 'qrs' | 'sd1' | 'sd2' | 'apEn' | 'motion'>, number, number, Parameters<typeof isWithinHardReject>[0]]> = [
    ['ecg', 0, ecg, 'ECG'],
    ['hr', 1, hr, 'HR'],
    ['hrv', 2, hrv, 'HRV'],
    ['spo2', 3, spo2, 'SPO2'],
    ['qrs', 4, qrsMs, 'QRS'],
    ['sd1', 5, sd1, 'SD1'],
    ['sd2', 6, sd2, 'SD2'],
    ['apEn', 7, apEn, 'APEN'],
    ['motion', 8, motion, 'MOTION'],
  ];
  for (const [, col, value, field] of checks) {
    if (!isWithinHardReject(field, value)) {
      return { ok: false, error: { kind: 'hard-reject', column: col, value } };
    }
  }

  const sample: Sample = {
    ts: receivedAtMs,
    provenance,
    ecg,
    hr,
    hrv,
    spo2,
    qrs: qrsMs,
    sd1,
    sd2,
    apEn,
    motion,
    linkQuality,
  };
  return { ok: true, sample };
}

/**
 * Stateful accumulator for a stream of fragmented bytes from the BLE characteristic.
 * Each notification appends to the buffer; complete newline-delimited lines are flushed
 * to the caller as Samples.
 *
 * Mirrors the dual-buffer-and-slice loop documented in documents/Guardian_AI_Technical_Specification.md
 * §2.B. The fix it codifies — never parse partial lines — is the primary stabilisation
 * point for high-frequency ESP32 telemetry over BLE.
 */
export class CsvLineAccumulator {
  private buffer = '';
  private droppedFrames = 0;
  private invalidLines = 0;

  constructor(
    private readonly provenance: Sample['provenance'] = 'prototype',
  ) {}

  ingest(
    text: string,
    receivedAtMs: number,
    linkQuality: () => LinkQuality,
  ): Sample[] {
    this.buffer += text;
    const out: Sample[] = [];
    let idx: number;
    while ((idx = this.buffer.indexOf('\n')) >= 0) {
      const raw = this.buffer.substring(0, idx);
      this.buffer = this.buffer.substring(idx + 1);
      const line = raw.trim();
      if (line.length === 0) continue;
      const result = csvLineToSample(line, receivedAtMs, linkQuality(), this.provenance);
      if (result.ok) {
        out.push(result.sample);
      } else {
        this.invalidLines += 1;
      }
    }
    return out;
  }

  /** Drop any buffered partial line. Used by the watchdog on hard reconnect. */
  reset(): void {
    if (this.buffer.length > 0) this.droppedFrames += 1;
    this.buffer = '';
  }

  stats(): { droppedFrames: number; invalidLines: number; bufferedBytes: number } {
    return {
      droppedFrames: this.droppedFrames,
      invalidLines: this.invalidLines,
      bufferedBytes: this.buffer.length,
    };
  }
}
