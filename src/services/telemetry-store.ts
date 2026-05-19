/**
 * Telemetry store — the single source of live monitoring state for the UI.
 *
 * Zustand was already in the repo's dependency tree from the Obytes starter; we reuse it.
 * Persisted slices (contacts, baseline, opt-out) live in MMKV; in-memory slices (latest
 * sample, ECG ring buffer, link quality, detector state, baseline-in-progress) live here.
 *
 * The BLE service feeds samples in via `pushSample`. The detector and baseline learner
 * step forward inside that call. Subscribers (live dashboard, etc.) re-render reactively.
 *
 * @hazard HAZ-LINK-001  Link state surfaced to the user.
 * @hazard HAZ-BASE-001  Baseline progress / confidence surfaced to the user.
 */

import { MMKV } from 'react-native-mmkv';
import { create } from 'zustand';

import {
  DEFAULT_DETECTOR_CONFIG,
  newDetectorState,
  observe as observeDetector,
  type Detection,
  type DetectorConfig,
  type DetectorState,
} from '@guardian/arrhythmia';
import {
  DEFAULT_BASELINE_CONFIG,
  deltaFrom,
  freeze,
  newBaselineState,
  observe as observeBaseline,
  type Baseline,
  type BaselineConfig,
  type BaselineDelta,
  type BaselineState,
} from '@guardian/baseline';
import type { LinkQuality, Sample } from '@guardian/domain';

import type { LinkPhase } from './ble';

const ECG_BUFFER_SIZE = 600; // ~3 s @ 200 Hz

const storage = new MMKV({ id: 'guardian.telemetry' });

function loadBaseline(): Baseline | null {
  const raw = storage.getString('baseline');
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Baseline;
  } catch {
    return null;
  }
}

function saveBaseline(baseline: Baseline | null): void {
  if (baseline === null) storage.delete('baseline');
  else storage.set('baseline', JSON.stringify(baseline));
}

export type CalibrationStatus =
  | { readonly mode: 'idle' }
  | { readonly mode: 'learning'; readonly samplesUsed: number }
  | { readonly mode: 'done'; readonly baseline: Baseline };

export type TelemetryState = {
  readonly phase: LinkPhase;
  readonly latest: Sample | null;
  readonly ecgWindow: ReadonlyArray<number>;
  readonly linkQuality: LinkQuality;

  readonly baseline: Baseline | null;
  readonly calibration: CalibrationStatus;
  readonly delta: BaselineDelta | null;

  readonly detectorConfig: DetectorConfig;
  readonly detectorState: DetectorState;
  readonly lastDetection: Detection | null;

  // Actions
  setPhase: (phase: LinkPhase) => void;
  setLinkQuality: (lq: LinkQuality) => void;
  pushSample: (sample: Sample) => Detection | null;
  startCalibration: (config?: BaselineConfig) => void;
  stopCalibration: () => void;
  acknowledgeDetection: () => void;
  resetBaseline: () => void;
};

type BaselineLearnerSlot = { state: BaselineState | null };

/**
 * Zustand store. Reactive subscribers see updates after every `pushSample`.
 *
 * Note: the *active baseline accumulator* is kept outside the immutable Zustand state to
 * avoid the per-sample object-copy cost. The accumulator's progress is published into
 * the store via `calibration.samplesUsed`.
 */
const learnerSlot: BaselineLearnerSlot = { state: null };

export const useTelemetryStore = create<TelemetryState>((set, get) => ({
  phase: 'idle',
  latest: null,
  ecgWindow: [],
  linkQuality: { droppedFrames: 0, crcFailures: 0, lastPacketAgeMs: 0 },

  baseline: loadBaseline(),
  calibration: { mode: 'idle' },
  delta: null,

  detectorConfig: DEFAULT_DETECTOR_CONFIG,
  detectorState: newDetectorState(),
  lastDetection: null,

  setPhase: (phase) => set({ phase }),
  setLinkQuality: (linkQuality) => set({ linkQuality }),

  pushSample: (sample) => {
    const s = get();

    // 1. Append to ECG ring buffer if the sample carried an ECG point.
    let ecgWindow = s.ecgWindow;
    if (sample.ecg !== undefined) {
      ecgWindow = ecgWindow.length >= ECG_BUFFER_SIZE
        ? [...ecgWindow.slice(ecgWindow.length - ECG_BUFFER_SIZE + 1), sample.ecg]
        : [...ecgWindow, sample.ecg];
    }

    // 2. Advance the baseline accumulator if calibration is in progress.
    let nextCalibration = s.calibration;
    if (nextCalibration.mode === 'learning' && learnerSlot.state !== null) {
      learnerSlot.state = observeBaseline(learnerSlot.state, sample);
      const samplesUsed = learnerSlot.state.samplesUsed;
      nextCalibration = { mode: 'learning', samplesUsed };
      // Try to freeze on every sample; it returns ok only once the criteria are met.
      const frozen = freeze(learnerSlot.state, Date.now());
      if (frozen.ok) {
        learnerSlot.state = null;
        saveBaseline(frozen.baseline);
        nextCalibration = { mode: 'done', baseline: frozen.baseline };
        set({ baseline: frozen.baseline });
      }
    }

    // 3. Compute baseline delta if a baseline exists.
    const baseline = s.baseline ?? (nextCalibration.mode === 'done' ? nextCalibration.baseline : null);
    const delta = baseline ? deltaFrom(baseline, sample) : null;

    // 4. Step the detector.
    const { state: nextDetectorState, detection } = observeDetector(
      s.detectorState,
      sample,
      baseline,
      sample.ts,
    );

    set({
      latest: sample,
      ecgWindow,
      calibration: nextCalibration,
      delta,
      detectorState: nextDetectorState,
      lastDetection: detection ?? s.lastDetection,
    });

    return detection ?? null;
  },

  startCalibration: (config = DEFAULT_BASELINE_CONFIG) => {
    learnerSlot.state = newBaselineState(config);
    set({ calibration: { mode: 'learning', samplesUsed: 0 } });
  },

  stopCalibration: () => {
    learnerSlot.state = null;
    set({ calibration: { mode: 'idle' } });
  },

  acknowledgeDetection: () => set({ lastDetection: null }),

  resetBaseline: () => {
    saveBaseline(null);
    set({ baseline: null, delta: null, calibration: { mode: 'idle' } });
  },
}));
