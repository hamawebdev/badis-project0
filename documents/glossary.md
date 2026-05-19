# Guardian AI — Glossary

**Purpose:** a single, controlled definition of every term that appears more than once across project documents, source code, and labelling. Terms used identically across the industry are still defined here so that *our* usage is unambiguous, even when our usage is the obvious one.

**Scope:** product, clinical, regulatory, software, and operational terms. Excludes generic engineering vocabulary (a "function", "test", "PR" need no entry).

**Conventions:**
- Each entry has a single canonical spelling. The canonical form is what source code, labels, and IFU must use.
- An "instead of" line marks discouraged synonyms. PR review may push back on uses of discouraged forms.
- A "see also" line links to related terms.
- A "code/file" line names the workspace or document this term primarily lives in, if any.

---

## A

### Active monitoring state
The state in which the app is connected to the wearable, the foreground service is alive, link quality is acceptable, and the detection pipeline is running. The user-visible notification reflects this state. Contrast with **monitoring paused**.

### Algorithm of record
The exact frozen version of `packages/baseline`, `packages/arrhythmia`, the model file, and the tensor contract that V&V evidence was produced against. Identified by a git tag.

### Approximate Entropy (ApEn)
A dimensionless complexity measure computed over R–R intervals.
**Code/file:** field F08 in `data-dictionary.md`.
**See also:** HRV, SD1, SD2.

### Arrhythmia
Any cardiac rhythm that deviates from sinus rhythm. The product's **primary indication** covers **atrial fibrillation**, **bradycardia**, **tachycardia**, and **premature ventricular contractions** (PVCs).
**See also:** primary indication.

---

## B

### Baseline (personal baseline)
A learned per-user record of "normal" cardiac state, used as the reference against which deviations are measured. Carries fields including HR mean, HRV mean, SD1/SD2 means, the sample count it was learned from, the confidence assigned to it, and the timestamp at which it was learned.
**Code/file:** `packages/baseline`; type defined in `data-dictionary.md` §3.
**See also:** calibration, recalibration trigger.

### Baseline-delta
The deviation of a current `Sample` from the user's personal **baseline** in each measured channel.
**See also:** baseline.

### BLE link / BLE service
The Bluetooth Low Energy connection between the wearable and the phone. Owned end-to-end by `modules/ble-link`.
**Instead of:** "Bluetooth connection", "the radio".

---

## C

### Calibration
The bounded, user-initiated learning period during which the personal **baseline** is established. Gated to low-motion epochs.
**See also:** baseline, recalibration trigger.

### Cancel window
The bounded interval, immediately after a **critical event** is declared, during which the user can cancel the impending **tiered escalation** by interacting with the cancel UI. If the window elapses without a cancel, the dialler begins **tier 1**.
**Code/file:** `packages/safety`, `modules/emergency-dialler`, `features/critical-event`.
**See also:** critical event, tiered escalation.

### Clinical Advisory Board (CAB)
The contracted clinical/regulatory advisors named in the strategy plan (minimum a cardiologist, a biomedical engineer, and a regulatory consultant). The CAB signs off on intended use, validation protocols, and major regulatory decisions.

### Companion app
The Android application paired with the wearable. The regulated SaMD lives inside the companion app.
**Instead of:** "the phone app", "the mobile app".

### Critical event
A `Detection` whose classification and confidence meet the policy criteria for triggering the **cancel window** and (absent cancel) the **tiered escalation**. The lifecycle of a critical event — declaration, cancel-or-escalate, dial attempts, resolution — is recorded in the **safety event log**.
**See also:** detection, cancel window, tiered escalation, safety event log.

---

## D

### Data dictionary
The controlled document at `documents/data-dictionary.md` that defines every field flowing from the wearable to the app.

### Data wipe
An explicit, user-initiated action that clears all on-device Guardian AI data, including the **safety event log**, MMKV preferences, and the SQLite history. Partial wipes are not supported.
**Code/file:** `features/settings`.

### Design History File (DHF)
The collection of controlled documents that record what was built, why, and how it was verified. In this repo the DHF is the `documents/` directory plus the release-evidence bundles.

### Detection
A classified output of the arrhythmia pipeline for a window of telemetry. Carries classification, confidence, model version, and a hash of the feature vector that produced it.
**Code/file:** `packages/arrhythmia`; type in `data-dictionary.md` §3.

### Differential test (dialler)
The test fixture that runs the same input sequences through the TypeScript reference state machine in `packages/safety` and through `modules/emergency-dialler`, asserting behavioural equivalence. A divergence fails CI.
**See also:** `packages/safety`, `modules/emergency-dialler`, TD-007.

---

## E

### ECG (electrocardiogram)
The single-lead cardiac electrical waveform captured by the wearable.
**Code/file:** field F01 in `data-dictionary.md`.
**See also:** QRS width, R–R interval.

### Event log
See **safety event log**.

### ESP32 prototype / ESP32 research firmware
The existing hardware prototype and its firmware tree. Retained for algorithm research only; not a path to the production device.
**See also:** production hardware, two-track hardware.

---

## F

### Field ID
A 1-byte identifier carried inside the production wire frame to label a field. Field IDs are listed in `data-dictionary.md` (`F01`..`F09` and any future additions).
**See also:** wire frame.

### Foreground service
The Android foreground service implemented by `modules/foreground-service`. Owns the BLE link lifetime, the wake-lock policy, and the user-visible monitoring notification.
**See also:** active monitoring state, TD-006.

### Frame
A single unit of telemetry on the wire from the wearable to the phone, in the production binary format. Defined in `packages/telemetry/src/frame.ts`. Distinct from a `Sample`, which is the decoded in-app representation.
**Instead of:** "packet" (use `frame` in production contexts; `packet` is legacy CSV-prototype usage).
**See also:** Sample.

---

## H

### Hazard
A documented entry in the **risk register** that captures something that can go wrong, its mitigation, and its residual risk. Identified by `HAZ-AAA-NNN`.

### Heart rate (HR)
Beats per minute, derived device-side from R-peak detection.
**Code/file:** field F02 in `data-dictionary.md`.

### Heart rate variability (HRV)
The variation in R–R intervals over a rolling window, expressed in milliseconds (RMSSD-equivalent).
**Code/file:** field F03 in `data-dictionary.md`.

---

## I

### IFU (Instructions for Use)
The controlled, user-facing document that states intended use, indications, contraindications, limitations, and operating instructions for the product. Drafts live under `documents/ifu/`.

### Indication
A clinical condition the product is regulator-cleared to detect or aid in detecting. The v1 indication set is **atrial fibrillation**, **bradycardia**, **tachycardia**, and **PVCs**.
**See also:** intended use, primary indication.

### Intended use
A short, regulator-grade statement of who the product is for, what it does, and where it operates. Locked in Phase 0.
**Code/file:** `documents/intended-use.md` (to be authored in Phase 0).

---

## L

### Link quality
The aggregate of dropped frames, CRC failures, RSSI, and last-frame age, surfaced to the user and used by the algorithm packages to gate detections.
**Code/file:** `packages/telemetry`.

### LiteRT
The maintained successor to TFLite, used as the on-device inference runtime via the custom Nitro module `modules/inference-runtime`. The chosen runtime per TD-004.

### Locale resolution
The process by which the app determines the user's current jurisdiction in order to know which public-emergency number applies. The resolver consults, in order, an explicit user setting, the last good telephony country, and the device locale. If the result is `unknown`, the dialler refuses to dial the public-emergency tier.
**See also:** tiered escalation, TD-007.

---

## M

### Monitoring paused
The state in which the foreground service is alive but detection is not running because link quality, electrode integrity, or motion gating is below threshold. The user is shown a clear message.
**See also:** active monitoring state.

### Motion Activity Index
A device-side IMU-derived intensity index used as a **gating signal** for baseline learning and arrhythmia decisions. Not a clinical output.
**Code/file:** field F09 in `data-dictionary.md`.

---

## N

### Native module
A workspace under `modules/` that exposes platform-native code (Android Kotlin/Java today, iOS reserved for later) to TypeScript via a Nitro-style binding. Native modules implement every safety-critical path per TD-001.
**See also:** TS facade.

### Nitro module
A native module written against the Nitro/JSI native-binding stack rather than the legacy bridge. The chosen mechanism so that safety-critical code paths do not cross the JavaScript bridge.

---

## O

### On-device only
The v1 data posture: no telemetry, no detections, and no events leave the device by default. Network egress is restricted to signed update channels.
**See also:** TD-005, HAZ-DATA-002.

---

## P

### Poincaré plot (SD1, SD2)
A non-linear HRV visualisation; the short-term (SD1) and long-term (SD2) standard deviations of the plot are emitted as fields F06 and F07.
**Code/file:** `data-dictionary.md`; renderer in `features/live`.

### Production hardware
The new, certifiable wearable design that becomes the production device. Distinct from the **ESP32 prototype**, which is research-only per the two-track hardware decision.

### Primary indication
The single, regulator-named clinical condition the product is being cleared for. For Guardian AI v1: **broad arrhythmia detection** (AFib + bradycardia + tachycardia + PVCs).

### PVC (premature ventricular contraction)
One of the broad-arrhythmia targets of the primary indication.

---

## Q

### QRS (width)
The duration of the QRS complex on the ECG, in milliseconds.
**Code/file:** field F05 in `data-dictionary.md`.

### QMS (Quality Management System)
The documented set of processes that govern how the regulated product is built. Bootstrapped in Phase 0, formalised by Phase 3.

---

## R

### Recalibration trigger
A documented condition under which the personal **baseline** is invalidated and the user is prompted to recalibrate. Includes a long absence of wear, persistent large baseline-delta, or explicit user request.

### Reference state machine
The pure-TypeScript implementation of the tiered-escalation state machine in `packages/safety`. The behavioural spec for the authoritative native implementation in `modules/emergency-dialler`. See TD-007 and **differential test**.

### Release-evidence bundle
The set of artifacts produced for every tagged release: traceability matrix, test reports, validation-harness performance against the locked dataset, model hash, frame-schema version, native-module versions, SBOM, hazard residual-risk summary.

### Requirement
A "shall" statement traced to one or more tests, identified by `REQ-AAA-NNN`. Source declarations and tests that implement or verify a requirement are tagged.

### Risk register
The controlled document at `documents/risk-register.md` listing every **hazard**.

### R–R interval
The time between successive R-peaks in the ECG, the basis for HR, HRV, SD1, SD2, and ApEn computations.

---

## S

### SaMD (Software as a Medical Device)
A regulated software product whose intended use is medical without being part of a specific physical medical device. The Guardian AI companion app is a SaMD; the wearable is a separate medical device that the SaMD interoperates with.

### Safety event log
The append-only, signed-per-entry native store that records every safety-critical event (critical event declared, cancel, dial attempt, dial outcome, escalation, resolution). Owned by `modules/event-log`. The dialler refuses to dial without a log entry. See TD-005.

### Safety workstream
The team accountable for the tiered-escalation policy, the cancel window, locale awareness, and false-alarm controls. Holds explicit veto power over changes affecting `packages/safety`, `modules/emergency-dialler`, `modules/foreground-service`, or any safety-critical UX.

### Sample
The decoded in-app representation of one device-timestamped telemetry snapshot. Distinct from a **frame**.
**Code/file:** `packages/domain`.

### SD1, SD2
See **Poincaré plot**.

### SoM / SiP / AFE
Vendor-side hardware terms (system-on-module, system-in-package, analog front-end) used during production-hardware vendor selection.

### Source tag
A code-level marker (`@req`, `@hazard`) used to bind declarations to requirements and hazards. Enforced by the `traceability` CLI in CI.

### SpO₂
Peripheral oxygen saturation, percent.
**Code/file:** field F04 in `data-dictionary.md`.

---

## T

### Telemetry
The stream of physiological data from the wearable to the app, plus the link-quality metadata that surrounds it. Owned end-to-end by `packages/telemetry` and `modules/ble-link`.

### Tiered escalation
The policy by which the dialler attempts a sequence of contacts on a critical event: tier 1 (first personal contact), tier 2 (second personal contact), … tier *N* (the local public-emergency number, only if locale resolution succeeded). Owned by `packages/safety` (spec) and `modules/emergency-dialler` (authoritative).
**See also:** cancel window, locale resolution, TD-007.

### Traceability matrix
The generated table that maps every `REQ-*` and `HAZ-*` ID to the source declarations that implement it and the tests that verify it. Produced by the `traceability` CLI and included in every release-evidence bundle.

### Trace tag
See **source tag**.

### Two-track hardware
The decision to run the ESP32 prototype and the production hardware design in parallel: the prototype as an algorithm research platform, the production hardware as the certifiable device.

### TS facade
The TypeScript wrapper, living in `packages/*`, that is the only surface app code uses to talk to a native module in `modules/*`. Carries Zod validation at the boundary.

---

## V

### V&V (Verification & Validation)
The formal evidence campaign run in Phase 4: every requirement traced to a passing test, every hazard traced to a verified mitigation, every clinical-performance metric measured against the locked dataset.

### Validation harness
The CI-run tool at `tools/validation-harness` that exercises the locked algorithm packages against the chosen reference dataset and the locked protocol. Regression gates every PR that touches the algorithm packages.

---

## W

### Wearable
The on-body device that captures and streams telemetry. The production wearable is a certifiable medical-grade design; the ESP32 prototype is the research wearable.

### Wire frame
See **Frame**.

### Workstream
A persistent track of work named in the strategy plan §5: hardware, firmware, connectivity, intelligence, app experience, safety, quality/regulatory/clinical, cybersecurity, V&V, manufacturing, business/GTM. Each workstream has a single named owner.
