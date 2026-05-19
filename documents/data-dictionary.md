# Guardian AI — Data Dictionary

**Purpose:** the authoritative, controlled definition of every field flowing from the wearable through the production app. This document is the single source of truth that firmware, `packages/telemetry`, `packages/domain`, `packages/baseline`, `packages/arrhythmia`, and `tools/signal-bench` all bind to.

**Status:** v0 — initial draft against the existing ESP32 prototype's 9-channel stream. Field IDs and binary encodings will be finalised when `packages/telemetry/src/frame.ts` is authored (ticket E1.4). Field semantics are locked here now so they are not re-litigated later.

**Related controlled documents:**
- `technical-decisions.md` (especially TD-003 — wire format).
- `risk-register.md` (hazards tied to each field).
- `glossary.md` (term definitions referenced below).

---

## 1. Stream-level metadata

These properties describe the *stream itself*, not any single field.

| Property | Value | Notes |
|----------|-------|-------|
| Transport | Bluetooth Low Energy (notify characteristic) | Pairing, characteristic UUIDs, and MTU are firmware/contract concerns and are documented in the BLE-link design record, not here. |
| Encoding (production) | Versioned binary frame per TD-003 | One frame contains a `Sample` snapshot at one device timestamp. |
| Encoding (prototype, reference only) | 9-column CSV, newline-delimited | Retained for the ESP32 research firmware only. |
| Frame rate | Target 200 Hz for ECG; 1 Hz for derived metrics (HR, HRV, SpO₂, etc.) | Reconciled by `packages/telemetry`: ECG is its own frame stream; derived metrics ride a slower frame. |
| Device timestamp | Milliseconds since device boot, monotonic | Converted to a host-aligned timestamp by `packages/telemetry` using the first-frame-arrival epoch. Drift is logged. |
| Sequence | 16-bit monotonic per stream | Gaps are observable telemetry, never silently filled. |
| Integrity | CRC32 trailer per frame (production); none (prototype) | CRC failures are counted and reported as link-quality. |
| Provenance tag | `prototype` \| `production-hw` | Carried on every decoded `Sample` so downstream code (especially the validation harness) can refuse to mix sources. |

---

## 2. Fields

Each field below is one of the nine channels emitted by the prototype's `medical_engine.dart` tokeniser, formalised for production. Order matches the prototype's 9-column CSV order so the reference firmware can speak the legacy and the production frames in lock-step.

Conventions:

- **Production unit** is the unit carried on the wire in production.
- **In-app type** is the type exposed by `packages/domain` to TS application code.
- **Plausibility range** is the soft validity window; values outside it are not dropped but tagged `out_of_range` for the algorithm packages to handle.
- **Hard reject range** is the bounds outside which a value is treated as a sensor or codec fault and dropped.
- **Sample rate** is the nominal cadence in production. The prototype's effective rate may differ; deltas are documented in the BLE-link design record.

---

### F01 — ECG (raw waveform sample)
- **Prototype column:** 0 (`ECG`).
- **Production unit:** millivolts (mV), `int16` scaled by a documented gain factor.
- **In-app type:** `EcgSample { ts, mV: number }`.
- **Plausibility range:** −5.0 mV to +5.0 mV.
- **Hard reject range:** outside −10.0 mV to +10.0 mV.
- **Sample rate:** 200 Hz (target; finalised in firmware spec).
- **Source pathway:** analog front-end → ADC → device-side anti-alias → frame.
- **Downstream consumers:** live waveform renderer (`features/live`), arrhythmia feature extraction (`packages/arrhythmia`), `tools/signal-bench`.
- **Notes:** the prototype's painter scales `Y_i = (height/2) − (signal × 40)`. That scale factor is a *display* concern and is removed from the on-wire representation; rendering uses the production unit directly.

### F02 — Heart Rate (HR)
- **Prototype column:** 1 (`Heart Rate`).
- **Production unit:** beats per minute (bpm), `uint8`.
- **In-app type:** `HeartRate { ts, bpm: number }`.
- **Plausibility range:** 30–220 bpm.
- **Hard reject range:** outside 20–250 bpm.
- **Sample rate:** 1 Hz.
- **Source pathway:** device-side R-peak detection over a rolling window.
- **Downstream consumers:** dashboard, baseline (`packages/baseline`), arrhythmia gating, baseline-delta indicator.
- **Notes:** HR alone is necessary but not sufficient for any arrhythmia decision; the algorithm package uses HR only in conjunction with HRV, SD1/SD2, and the model output.

### F03 — Heart Rate Variability (HRV)
- **Prototype column:** 2 (`HRV`).
- **Production unit:** milliseconds (ms), `uint16` (RMSSD-equivalent measure).
- **In-app type:** `Hrv { ts, ms: number }`.
- **Plausibility range:** 5–250 ms.
- **Hard reject range:** outside 0–500 ms.
- **Sample rate:** 1 Hz over a rolling window (window length documented in the algorithm design record).
- **Source pathway:** device-side computation over R–R intervals.
- **Downstream consumers:** baseline, arrhythmia, model input feature.
- **Notes:** the prototype's `aiShift = liveHR − (baselineHR + ModelOutput)` uses HRV as a model input (`[liveHR − baselineHR, liveHRV, liveSpO₂]`). The production model input vector is defined in `packages/inference/contract.ts`, not here, and is allowed to diverge from the prototype.

### F04 — SpO₂ (peripheral oxygen saturation)
- **Prototype column:** 3 (`SpO2`).
- **Production unit:** percent (%), `uint8`.
- **In-app type:** `Spo2 { ts, percent: number }`.
- **Plausibility range:** 70–100 %.
- **Hard reject range:** outside 50–100 %.
- **Sample rate:** 1 Hz.
- **Source pathway:** PPG-based estimate from the optical front-end.
- **Downstream consumers:** dashboard, model input feature, hazard checks.
- **Notes:** SpO₂ has its own published clinical accuracy expectations under the wearable's intended-use envelope; those expectations are tracked in the clinical evaluation plan, not here.

### F05 — QRS width
- **Prototype column:** 4 (`QRS`).
- **Production unit:** milliseconds (ms), `uint16`.
- **In-app type:** `QrsWidth { ts, ms: number }`.
- **Plausibility range:** 40–200 ms.
- **Hard reject range:** outside 20–400 ms.
- **Sample rate:** 1 Hz, derived from the most recent representative beat.
- **Source pathway:** device-side beat detection and QRS-onset/offset estimation.
- **Downstream consumers:** arrhythmia features (broad-arrhythmia detection considers QRS width directly).
- **Notes:** the prototype emits fractional seconds and `medical_engine.dart` multiplies by 1000 to convert to ms. In production the device emits ms directly; the JS-side `× 1000` step is removed.

### F06 — Poincaré SD1 (short-term HRV)
- **Prototype column:** 5 (`SD1`).
- **Production unit:** milliseconds (ms), `uint16`.
- **In-app type:** `PoincareSd1 { ts, ms: number }`.
- **Plausibility range:** 1–200 ms.
- **Hard reject range:** outside 0–500 ms.
- **Sample rate:** 1 Hz over a rolling window.
- **Source pathway:** device-side Poincaré geometry from R–R intervals.
- **Downstream consumers:** baseline (Poincaré coordinate spread), Poincaré renderer in `features/live`, arrhythmia features.

### F07 — Poincaré SD2 (long-term HRV)
- **Prototype column:** 6 (`SD2`).
- **Production unit:** milliseconds (ms), `uint16`.
- **In-app type:** `PoincareSd2 { ts, ms: number }`.
- **Plausibility range:** 1–400 ms.
- **Hard reject range:** outside 0–1000 ms.
- **Sample rate:** 1 Hz.
- **Source pathway:** as F06.
- **Downstream consumers:** as F06.

### F08 — Approximate Entropy (ApEn)
- **Prototype column:** 7 (`Approximate Entropy`).
- **Production unit:** dimensionless, `uint16` fixed-point with documented scale (e.g. ×1000).
- **In-app type:** `ApproxEntropy { ts, value: number }`.
- **Plausibility range:** 0.0–3.0.
- **Hard reject range:** outside 0.0–5.0.
- **Sample rate:** 1 Hz over a rolling window.
- **Source pathway:** device-side ApEn computation over R–R intervals.
- **Downstream consumers:** arrhythmia features.
- **Notes:** sensitive to window length and tolerance parameter; both are firmware-side and are documented in the algorithm design record.

### F09 — Motion Activity Index
- **Prototype column:** 8 (`Motion Activity Index`).
- **Production unit:** dimensionless intensity index, `uint8` 0–255.
- **In-app type:** `MotionActivity { ts, index: number }`.
- **Plausibility range:** 0–200.
- **Hard reject range:** outside 0–255.
- **Sample rate:** 1 Hz.
- **Source pathway:** device-side IMU magnitude over a rolling window.
- **Downstream consumers:** baseline (state gating — only learn baseline when motion is low), arrhythmia gating (suppress weak detections during high-motion epochs).
- **Notes:** motion is a *gating signal*, not a clinical output. Calibration of the index against activity classes (rest / light / moderate / vigorous) is firmware-side.

---

## 3. Derived in-app types (not on the wire)

These types live in `packages/domain` and are computed from the fields above; they are documented here so the contract is one document, not many.

| Type | Definition | Source |
|------|------------|--------|
| `Sample` | Snapshot at one device timestamp: `{ ts, ecg?, hr?, hrv?, spo2?, qrs?, sd1?, sd2?, apEn?, motion?, linkQuality }` | `packages/telemetry` |
| `LinkQuality` | `{ droppedFrames, crcFailures, lastPacketAgeMs, rssi? }` | `packages/telemetry` |
| `Baseline` | `{ createdAt, hrMean, hrvMean, sd1Mean, sd2Mean, samplesUsed, confidence }` | `packages/baseline` |
| `BaselineDelta` | `{ ts, hrDelta, hrvDelta, sd1Delta, sd2Delta }` | `packages/domain` |
| `Detection` | `{ ts, classification, confidence, modelVersion, featuresHash }` | `packages/arrhythmia` |
| `CriticalEvent` | `{ id, ts, detection, baselineRef, segmentRef, cancelWindowMs }` | `packages/safety` (spec) / `modules/emergency-dialler` (authoritative) |

---

## 4. Research-only register

Values that exist in the prototype but **must not** be exposed as product outputs in production are tracked here. A change of status from `research-only` to `product` requires regulatory review.

| Name | Prototype source | Status | Reason |
|------|------------------|--------|--------|
| `estPotassium` (proxy serum potassium) | `medical_engine.dart`: `estPotassium = 3.5 + (liveHRV / 200.0) + (liveQRS / 2000.0)` | **Research-only.** Excluded from the production data model, the user interface, the safety logic, and the IFU. May be retained inside `tools/signal-bench` for internal analysis only. | Asserts a chemistry inference from cardiac proxies. Outside the intended use; not validated; not a claim the SaMD is making. |

---

## 5. Validation rules in code

For every field above, `packages/domain` exposes:

- A Zod schema that enforces the production unit and the hard-reject range.
- A `tagPlausibility(value): 'in_range' | 'out_of_range'` helper used by the algorithm packages.
- A unit constant (`UNITS.HR = 'bpm'`, `UNITS.HRV = 'ms'`, etc.) so the UI cannot drift from the contract.

`packages/telemetry` validates every decoded frame against these schemas. A frame with any field in the hard-reject range is logged as a codec or sensor fault and is not emitted as a `Sample`.

---

## 6. Versioning

- This document carries a version line at the top (`v0`). Any field-semantics change is a major bump; any clarification with no semantic change is a minor bump.
- The wire frame in `packages/telemetry/src/frame.ts` carries an independent `frameVersion` byte. The two versions are tracked together in the release-evidence bundle.
- Adding a new field (e.g. F10) is a minor bump here and a non-breaking frame change (new `fieldId`); removing a field is a major bump and a breaking frame change.

---

## 7. Open items (not blocking v0 lock)

- ECG sample rate: 200 Hz is the *target*; final value is set by firmware once the production analog front-end is selected (TD-003 follow-on).
- QRS detection algorithm parameters (window, threshold) — firmware-side, documented separately.
- ApEn tolerance parameter — firmware-side.
- Motion-class calibration mapping — firmware-side, used by `packages/baseline` for gating.
- Exact CRC polynomial and bit-order — to be locked when the frame format is authored (E1.4).
