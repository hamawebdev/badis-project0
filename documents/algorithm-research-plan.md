# Guardian AI — Algorithm Research Plan

**Purpose:** describe how Guardian AI's clinical algorithms (personal baseline + broad-arrhythmia detection) will be **rederived against expert-annotated data**, rather than carried forward from the existing ESP32 prototype's implicit formulas. Closes ticket **E1.12**.

**Status:** v0 — establishes the protocol so Phase 2's algorithm work (E2.1, E2.2, E2.3) starts against a locked target. Specific dataset and adjudication-protocol choices are open items and named below.

**Owner:** Intelligence & clinical algorithms workstream (`@algo-owner`), with regulatory sign-off from `@regulatory-owner`.

**Linked controlled documents:**
- [Strategy plan](../.claude/plans/you-are-a-senior-sequential-crab.md) §1 (success criteria), §4 Phase 2 / 3 / 4, §7 (risks).
- `documents/Guardian_AI_Technical_Implementation_Plan.md` §3.2 (intelligence pillar).
- `documents/intended-use.md` §3 (indications for use).
- `documents/data-dictionary.md` (input field contract).
- `documents/risk-register.md` — HAZ-DET-001..003, HAZ-BASE-001.
- `documents/engineering-rules.md` §9 (algorithm rules).

---

## 1. Clinical scope of the algorithm work

The primary indication is **broad arrhythmia detection** covering:

- **Atrial fibrillation (AFib).**
- **Bradycardia** (resting HR persistently below an individual lower bound).
- **Tachycardia** (resting HR persistently above an individual upper bound).
- **Premature ventricular contractions (PVCs)** (single-beat morphological deviations).

A **critical event** is a detection whose classification and confidence meet a documented policy threshold for triggering the cancel-window UX. The policy is owned by the Safety workstream, not by this plan, but the algorithm's outputs are its inputs.

**Out of scope for v1** (do not retain code, model weights, or claims for):

- Drug-interaction or chemistry inferences (the prototype's `estPotassium` proxy is **research-only** per `data-dictionary.md` §4).
- Sleep apnea, hypertension, glucose, falls, syncope — each becomes a separate program if pursued.
- Any indication that requires multi-lead ECG.

---

## 2. Why not just port the prototype

The prototype's `medical_engine.dart` derives baseline and `aiShift` from implicit constants (5,000-sample calibration window; `aiShift = liveHR − (baselineHR + ModelOutput)`; a TFLite model whose training data and validation results are undocumented). For a regulated SaMD, every parameter, every threshold, and every model output must be traceable to a documented derivation. The prototype is a *behavioural reference* — useful for fault models and edge cases — but its numerical choices are re-derived from data.

**Outcome of this section:** all prototype-internal constants are treated as starting points only and must be replaced by values determined under the protocol below.

---

## 3. Reference-dataset strategy

Algorithm performance is measured on a **frozen reference dataset** — one whose composition cannot change inside a release-evidence window. There are two phases of dataset use:

### 3.1 Phase 2 (MVP / first-cut)

A *public* expert-annotated ECG dataset is used to produce a first-cut performance number that is credible to investors and to the regulatory consultant. Candidates (in alphabetical order, all widely cited and adjudicated):

- **Computing in Cardiology Challenge (CinC) 2017 AFib dataset.** Short single-lead recordings, four classes (Normal / AFib / Other / Noisy). Strong fit for AFib screening; weaker for the broader brady/tachy/PVC set.
- **Icentia11K.** Large continuous Holter dataset with ~11,000 patients; rhythm annotations including AFib and brady/tachy episodes.
- **LUDB (Lobachevsky University Database).** PQRST waveform-level annotations; useful for QRS-width and PVC training.
- **MIT-BIH Arrhythmia Database.** Multi-class beat-level annotations including PVCs. Older, smaller, well-established.
- **PhysioNet Challenge 2021 (12-lead → single-lead derived).** Broad arrhythmia classes; large; permissive licence.

**Selection criteria** (closed before commit):

1. Licence permits commercial use without source-disclosure obligations on the product (preference: CC0, ODbL, PhysioNet-permissive; not GPL/AGPL).
2. Single-lead ECG recordings at a sampling rate ≥ 100 Hz (≥ 200 Hz strongly preferred, matching the production target).
3. Expert-adjudicated rhythm annotations covering at least AFib + sinus, with auxiliary annotations for brady/tachy or PVCs preferred.
4. Sample-level or beat-level granularity (not just record-level), so the algorithm package can be exercised in `tools/validation-harness` over arbitrary windows.
5. Sufficient class balance for the four target indications, or a documented sub-sampling strategy that produces it.

**Decision gate:** dataset is named in `documents/technical-decisions.md` as a new `TD-009` entry before any Phase-2 PR that trains or tunes against it.

### 3.2 Phase 3 onward (pilot, V&V, post-market)

A **prospectively collected, adjudicated pilot dataset** captured on the production hardware under the supervised pilot (ticket E3.8) becomes the primary evaluation set for V&V. The Phase 2 public dataset is retained as a regression set; we never *retire* a frozen dataset, only add to the corpus.

A **bridge validation step** (ticket E3.2) replays captures from the production hardware through the *unchanged* Phase-2 algorithm to demonstrate transferability before any retraining. A signed-off report is the gate.

---

## 4. Adjudication protocol

Every record in the evaluation set carries a label from an adjudicator. The protocol below applies to the prospectively collected pilot dataset; the public Phase-2 dataset uses its own published adjudication.

- **Per-record primary annotation** by a board-certified cardiologist.
- **Double-read** on a documented sub-sample (≥ 10 % of records, weighted to ambiguous cases) by a second cardiologist; kappa is reported.
- **Disagreements** are escalated to a third reader; majority wins; the disagreement itself is recorded.
- **Reader fatigue mitigation:** sessions capped, with breaks; reader identity is recorded; per-reader confusion matrices are reviewed for systematic bias.
- **Reader blinding:** readers do not see the algorithm's output. The validation harness's output is not visible during adjudication.
- **Adjudicator selection** is documented; conflicts of interest are declared.

---

## 5. Performance metrics

The metrics below are **pre-registered** before the pivotal evaluation. They are recorded in every release-evidence bundle (`release-evidence-bundle.md` §1.4, §2.1, §2.2).

### 5.1 Primary metrics (binary critical-event detection)

- **Sensitivity (recall).** Target ≥ 95 % at the locked operating point. Pre-registered as the strategy plan's clinical-success threshold.
- **Specificity.** Target ≥ 95 %. Same source.
- **Positive predictive value (PPV)** and **negative predictive value (NPV).** Reported alongside.
- **False-alarm rate per monitored-day.** Target: a pre-registered ceiling below which the cancel-window UX produces an acceptable user burden. Threshold value is set with the clinical advisory board before Phase 3.

### 5.2 Per-indication metrics

Same set as 5.1 but broken out per target (AFib / Brady / Tachy / PVC). A v1 release requires each indication's per-class sensitivity and specificity to clear pre-registered thresholds independently.

### 5.3 Diagnostics, not pass/fail

- **Confusion matrix** (across the targets + "no abnormality").
- **Receiver-operating-characteristic and precision-recall curves** at the locked feature window.
- **Calibration** of the model's confidence score.
- **Per-cohort breakdown** by age, sex, recording length, baseline HR, motion intensity — to surface fairness / coverage gaps early.

### 5.4 Reliability metrics (not clinical, but linked)

- **Telemetry uptime** during pilot wear (≥ 99 % over 7-day windows).
- **Reconnect time** (median, p95).
- **Cancel-window UX latency** (time from decision to UI ready).

---

## 6. Algorithm structure (target)

The on-device pipeline has four layers; each is a separately versioned package or module so V&V evidence is per-layer.

1. **Signal conditioning.** Lives partially in firmware (filtering, R-peak detection) and partially in `packages/telemetry` (frame decode, hard-reject). The conditioning contract is the data-dictionary.
2. **Personal baseline.** `packages/baseline`. Bounded calibration window; explicit recalibration triggers; carries a `confidence` field surfaced to the user.
3. **Feature extraction.** Inside `packages/arrhythmia`. Pure functions over a `Sample` window producing a feature vector. The feature contract is the tensor contract in `packages/inference`.
4. **Classification.** `modules/inference-runtime` (LiteRT) consuming the feature vector. The decision rule (hysteresis, refractory, conservative-fail) sits in `packages/arrhythmia` *around* the model output; the model itself does not decide whether to fire a critical event.

This separation is intentional: the model is a single component to retrain, but the decision rule is reviewable, deterministic, and unit-testable — and is what the safety workstream signs off on.

---

## 7. Personal-baseline rederivation

The prototype's "120 minutes or 5,000 samples" calibration window is treated as a starting point. The Phase-2 work establishes:

- **Minimum calibration duration**, given the chosen sampling rate, motion-class distribution, and acceptable confidence target.
- **Motion gating policy** for inclusion of samples in the calibration window (only low-motion epochs).
- **Recalibration triggers** beyond the strategic-plan list (long absence of wear, persistent baseline-delta, user-initiated): adding *medication-event-triggered* recalibration is on the table if the indication includes rate-control medications.
- **Confidence model** for the baseline (samplesUsed, motion-gated coverage, intra-window stability).
- **Baseline corruption detection** — runtime checks that catch a baseline learned during a covert illness window (HAZ-BASE-001 mitigation).

A baseline is stored locally only; sharing requires the user's explicit per-share consent (see `intended-use.md` §2.4, §6).

---

## 8. Classifier rederivation

The prototype's TFLite tensor shape `[1, 3]` (`[HR − BaselineHR, HRV, SpO2]`) is treated as a starting hypothesis. Phase-2 work tests several explicit alternatives:

- **Input features.** The data-dictionary's 9 channels give a much richer feature space than the prototype's three. A documented feature-selection study is the first deliverable.
- **Model family.** A compact 1-D convolutional network over a beat-aligned ECG window is one candidate; a feature-vector classifier (small MLP / boosted trees) over derived metrics is another. Both are evaluated; the choice is documented with the trade-off.
- **Window length.** Short (single beat) for PVCs, longer (10–60 s) for AFib. The detector may run multiple windows in parallel or fuse outputs.
- **Decision rule.** Hysteresis, refractory period, motion gating. A detection that meets the threshold during a high-motion epoch is suppressed unless persistence criteria are met.
- **Calibration.** Probability calibration (temperature scaling or isotonic regression) is applied so confidence values are user-meaningful.
- **On-device latency budget.** A pre-registered ceiling per inference call so the live dashboard's latency stays within the UX target.

The chosen design is locked at the **Phase 3 algorithm freeze** (ticket E3.3) — a git tag becomes the algorithm-of-record for V&V. Subsequent changes go through the deviation process (`engineering-rules.md` §9.3).

---

## 9. Validation harness coupling

`tools/validation-harness` (ticket E2.3) operationalises this plan:

- Reads the locked dataset.
- Drives `packages/telemetry` → `packages/baseline` → `packages/arrhythmia` → `modules/inference-runtime`.
- Produces a JSON report containing every metric in §5 plus per-cohort breakdowns.
- Compares against the previous algorithm-of-record's report and fails CI if any pre-registered metric regresses beyond its tolerance.

A regression beyond tolerance is **not** a justification to lower the tolerance (`engineering-rules.md` §9.2). If a regression is intentional (e.g. a re-prioritisation between PPV and recall), it must be argued in a deviation memo signed by `@safety-owner` and `@regulatory-owner`.

---

## 10. Hazards specifically tied to algorithm work

From the risk register, with notes on how this plan addresses each:

- **HAZ-DET-001 — Missed critical arrhythmia.** Bounded by the pre-registered sensitivity floor; motion gating is a suppress-detection-during-weak-signal mechanism only, never a suppress-detection-during-strong-signal mechanism (`risk-register.md`).
- **HAZ-DET-002 — False-positive critical arrhythmia.** Bounded by specificity floor + cancel UX + hysteresis + refractory periods.
- **HAZ-DET-003 — Model file corrupted or replaced.** Mitigated by content-addressed model hash (TD-004) — not an algorithm concern but tracked here for completeness.
- **HAZ-BASE-001 — Baseline corrupted by an unrepresentative learning window.** Mitigated by §7 — bounded calibration, motion gating, confidence model, recalibration triggers, UI surfacing of confidence.

---

## 11. Deliverables under this plan (mapped to tickets)

| Deliverable | Ticket | Output |
|---|---|---|
| First-cut dataset choice & TD-009 decision memo | new TD-009 | `documents/technical-decisions.md` |
| Personal-baseline rederivation (algorithm + report) | E2.1 | `packages/baseline` v1 + report in release-evidence |
| Classifier rederivation (algorithm + model + report) | E2.2 | `packages/arrhythmia` v1 + `modules/inference-runtime` v1 + report |
| Validation harness running against the locked dataset | E2.3 | `tools/validation-harness` v1 |
| Production-hardware bridge validation | E3.2 | signed-off report in release-evidence |
| Algorithm freeze | E3.3 | git tag `algorithm-of-record-v1` |
| V&V campaign | E4.1 | submission-ready evidence bundle |

---

## 12. Open items

- **Reference-dataset choice** (the §3.1 short-list). Decision target: end of Phase 1.
- **Public-dataset licence review** — confirm none requires source-disclosure of the trained model.
- **Adjudicator panel composition** — minimum two cardiologists named (one in the advisory board), reading-load planned.
- **Per-indication operating-point thresholds** — set with the advisory board before Phase 3.
- **False-alarm-per-monitored-day ceiling** — concrete numeric value set with the advisory board before Phase 3.
- **Algorithm runtime budget** — concrete numeric value once the chosen device-class is locked.
- **Decision rule constants** (hysteresis seconds, refractory minutes, motion-class thresholds) — derived empirically, not chosen up front.
