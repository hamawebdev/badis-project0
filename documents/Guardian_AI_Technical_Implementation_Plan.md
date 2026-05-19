# Guardian AI — Technical Implementation Plan

**Companion to:** the approved strategy plan at `~/.claude/plans/you-are-a-senior-sequential-crab.md`
**Audience:** engineers, tech leads, and the regulatory/clinical leads who need to understand what gets built
**Scope:** translates the strategic phases into concrete repos, modules, libraries, file structures, and engineering tickets
**Constraint:** market-agnostic — no work that depends on a specific launch market until Phase 0 closes that decision

---

## 0. Starting State (inventoried, not assumed)

- **Production-app repo (this repo, `badis-project`):** Expo SDK 54 + React Native 0.81 + React 19, expo-router v6, Gluestack UI + NativeWind 4, TanStack Query, Zustand, MMKV, Reanimated 4 + Worklets, Zod, i18next, Jest + jest-expo, Maestro e2e, EAS build (dev/preview/production profiles), ESLint flat config, Husky + lint-staged + commitlint (conventional commits), TypeScript 5.9, pnpm.
- **App structure today:** `src/app` (expo-router), `src/features/{auth,onboarding,feed,settings,style-demo}`, `src/components/ui/*` (Gluestack), `src/lib/{api,auth,hooks,i18n}`, `src/translations`. Starter content (auth/feed) is from the Obytes template and is not Guardian-AI work.
- **Prototype reference:** `documents/{main.dart, ble_service.dart, medical_engine.dart, interface.dart}` plus `documents/Guardian_AI_Technical_Specification.md`. Reference-only; the production rebuild will not consume Dart code.
- **Hardware prototype:** ESP32 streaming 9-channel CSV-over-BLE (ECG, HR, HRV, SpO₂, QRS, SD1, SD2, ApEn, MotionActivity). Lives outside this repo.
- **Strategy plan decisions already locked:** SaMD + custom hardware, Android only at launch, on-device only (no cloud), tiered emergency escalation (contacts → public emergency number), broad arrhythmia detection (AFib + brady/tachy + PVCs), prototype as reference (not base), seed-close optimized, 18–24 month horizon, two-track hardware.

---

## 1. Top Open Technical Decisions (must close before deep build)

These are explicit gates, not assumptions. Where I have a recommendation, the trade-off is named.

| # | Decision | Recommendation | Trade-off |
|---|---|---|---|
| 1 | **App platform for production rebuild.** Continue on Expo/RN, switch to native Android (Kotlin), or switch to Flutter? | **Continue on Expo/RN, but isolate every safety-critical path (BLE, emergency dialler, wake lock, background service, on-device inference, persistence of critical events) inside dedicated native modules so the JS bridge is never on the safety path.** | Native Android would have a cleaner SaMD story; Flutter would reuse prototype know-how; RN keeps current investment but adds a per-feature native-module cost. |
| 2 | **Repo strategy.** Single repo or monorepo (mobile app + firmware + signal-tools + clinical-validation harness)? | **Monorepo via pnpm workspaces** in this repo: `apps/mobile` (current), `packages/{telemetry,domain,safety,inference}`, `tools/{signal-bench,validation-harness}`, `firmware/{esp32-research,production-hw}` (binary/reference only, not necessarily built here). | More upfront restructuring vs. cleaner traceability and single-source CI for compliance evidence. |
| 3 | **Telemetry-stream contract.** Keep the prototype's 9-column CSV-over-newline-delimited-BLE or switch to a binary, length-prefixed frame? | **Switch to a versioned binary frame** with explicit field IDs, timestamps from the device, and a CRC. CSV is fine for a hobby prototype; it is not auditable for a regulated device. The frame format is owned jointly by firmware and `packages/telemetry`. | A break with the prototype contract; the ESP32 research firmware must implement both (legacy CSV for the prototype, new frame for production-direction hardware). |
| 4 | **On-device inference runtime.** TFLite via a community RN binding, ONNX Runtime, or a custom Nitro module wrapping LiteRT/ONNX? | **Custom Nitro module** wrapping LiteRT (the maintained successor to TFLite). Keeps the inference path off the JS bridge and inside a verifiable native unit; lets us pin runtime versions for V&V. | More upfront firmware/native work; pays back when V&V evidence is required. |
| 5 | **State & persistence for safety-critical events.** MMKV (already in the repo) vs. SQLite vs. a dedicated append-only event log in native. | **Append-only native event log** for safety-critical events (detections, escalations, calls), MMKV for app preferences, expo-sqlite for history/trend views. Critical events must be durable and tamper-evident; MMKV alone is not enough. | Extra native module. Worth it: the event log is regulatory evidence. |
| 6 | **Background-execution model on Android.** Expo's `expo-task-manager` foreground service vs. a custom Android foreground service. | **Custom Android foreground service**, packaged as a native module. The session must survive Doze, OEM battery optimizations, and app-swipe-from-recents; `expo-task-manager` does not guarantee that on every OEM. | More work, but the foreground service is named in the user-facing notification and is a labelling-relevant component. |
| 7 | **Emergency-dialler mechanism.** Use a native intent (`ACTION_CALL`) wrapped in our own module, or a community library. | **Custom native module.** This is the highest-liability surface in the product; we cannot accept a transitive dependency we can't audit. The module also owns the cancel-window, locale guard, and tier state machine. | We own the bug. We also own the auditability — required by §5. |
| 8 | **Starter cleanup.** Keep `auth`/`feed`/`style-demo` from the Obytes template, or rip them out before regulated work begins? | **Rip them out at the start of Phase 1.** A regulated codebase should not carry unused features whose traceability we don't own. | Throws away starter code we paid for. Acceptable — the starter's value was the toolchain. |

The plan below assumes these decisions go the recommended way. If you choose otherwise, the relevant section of this plan needs revision before it is executed.

---

## 2. Repository Strategy

### 2.1 Target layout (monorepo, pnpm workspaces)

```
badis-project/
├── apps/
│   └── mobile/                       # the current Expo/RN app, moved
├── packages/
│   ├── telemetry/                    # frame codec, packet reconstitution, link-quality metrics
│   ├── domain/                       # vital-signs types, units, ranges, normalisation
│   ├── safety/                       # tiered-escalation state machine (pure logic, no I/O)
│   ├── inference/                    # JS-side facade for the native inference module
│   ├── baseline/                     # personal-baseline learning (pure functions)
│   ├── arrhythmia/                   # arrhythmia detection algorithms (pure functions)
│   └── traceability/                 # requirement IDs, hazard IDs, link tags used in code & tests
├── modules/                          # native modules (Nitro / Expo modules)
│   ├── ble-link/                     # BLE scan/connect/notify, packet reconstitution
│   ├── inference-runtime/            # LiteRT wrapper, model loader, tensor I/O
│   ├── emergency-dialler/            # tiered call state machine + native ACTION_CALL
│   ├── foreground-service/           # Android foreground service + wake lock
│   └── event-log/                    # append-only safety-critical event log
├── tools/
│   ├── signal-bench/                 # offline signal replay, fault injection, regression
│   └── validation-harness/           # runs the algorithm against annotated datasets
├── firmware/
│   ├── esp32-research/               # frozen-as-reference prototype firmware
│   └── production-hw/                # production firmware tree (may be a git-submoduled sibling)
└── documents/                        # IFU, risk file, design records (markdown, traced)
```

### 2.2 Why this shape

- **`packages/*` are pure-TS and testable in plain Node.** No RN dependencies. They are the parts a regulator will read first because they are the parts that can be argued about deterministically.
- **`modules/*` are native modules with the smallest possible surface.** Each one has a public TS facade in `packages/*` (e.g. `packages/telemetry` re-exports `modules/ble-link`). The facade is the only place app code touches the native boundary.
- **`tools/*` are runnable in CI** against the algorithm packages without touching the app. This is how clinical-performance evidence is generated repeatably.
- **`documents/` holds traced records** (Intended Use, hazard register, design history file, V&V protocols, IFU drafts) as plain markdown so they live alongside code and move with PRs.

### 2.3 Move plan (executed in Phase 1)

1. Move current app code into `apps/mobile/` in one commit, keeping git history.
2. Add `pnpm-workspace.yaml`, hoist shared tooling (eslint, tsconfig, jest config) to repo root via `packages/config`.
3. Create empty workspaces for each `packages/*` and `modules/*` so CI is green from day one.
4. Delete `src/features/{auth,feed,style-demo}` from `apps/mobile/` once the new feature scaffold lands.

---

## 3. Production-Codebase Architecture

The four strategic pillars map to concrete modules. Each module has a single owner workstream from the strategy plan.

### 3.1 Pillar 1 — Sensing & Communication
- **`modules/ble-link`** (native, owned by Connectivity workstream)
  - Scan (service-UUID filter), connect (identity check on advertised name and characteristic set), pair, subscribe to notify.
  - Frame reconstitution from BLE notification fragments; CRC validation; dropped/duplicate frame counters.
  - Connection-state observer + active heartbeat watchdog (reproduces the prototype's dual-layered watchdog but in native code with metrics piped to `event-log`).
  - Exposes a typed event stream to JS via Nitro.
- **`packages/telemetry`** (TS facade)
  - Defines the binary frame schema (see §4), versioned with a 1-byte version field.
  - Provides decoded `Sample` objects to subscribers with monotonic timestamps and link-quality metadata.
  - Owns reconnection policy *logic* (back-off, max-attempts, watchdog thresholds). The native module *enforces* it; the package *defines* it so the rules are reviewable as pure code.

### 3.2 Pillar 2 — Intelligence
- **`packages/domain`**: typed vital-sign values, unit conversions (the prototype's `× 1000` QRS→ms is here), valid-range guards, derived metrics. Pure TS, fully unit-tested.
- **`packages/baseline`**: personal-baseline learning. Inputs: a window of `Sample`s. Outputs: a `Baseline` record with confidence and provenance. Bounded calibration period, explicit recalibration triggers, no hidden state.
- **`packages/arrhythmia`**: deterministic feature extraction and decision logic that wraps the model output. The actual neural inference happens in `modules/inference-runtime`; this package owns the *clinical decision rule*, including hysteresis, refractory periods, and conservative-fail behaviour.
- **`modules/inference-runtime`**: LiteRT runtime, model versioning, tensor shape validation, latency budget enforcement. Exposes a single `infer(features) → output` call.
- **`packages/inference`**: TS facade that pins the model file hash, the model version, and the feature contract. A model change is a PR diff.

### 3.3 Pillar 3 — Safety & Emergency Response (highest-stakes)
- **`packages/safety`**: pure state machine for the tiered-escalation policy. States: `idle → suspect → confirmed → cancel-window → dialling(tier=N) → escalated → resolved`. Transitions are total functions; transitions are unit-tested exhaustively; the package has zero I/O.
- **`modules/emergency-dialler`**: native side that *executes* a transition the state machine has decided. Single entry point `dial(target, reason, eventId)`. Refuses to dial if `eventId` is not present in `event-log`, refuses to dial outside the cancel window, refuses to dial if locale resolution failed when the target is the public-emergency tier (fail-closed).
- **Locale resolution**: a dedicated `packages/locale` resolves the active jurisdiction → public-emergency number. Sources, in order: explicit user setting, last good telephony country, device locale. If all three disagree or any is missing, the resolver returns `unknown` and the dialler refuses the last tier.
- **Cancel-window UI**: a `features/critical-event` screen owned by App Experience. Required behaviours: unmissable visual + haptic + audio; default-focused cancel button; countdown shown in seconds; cancel always wins until tier dispatch begins. Storybook-equivalent stories must include reduced-motion, high-contrast, and screen-reader paths.

### 3.4 Pillar 4 — User-facing layer
- **`features/onboarding`**: pairing, consent, locale, contacts, baseline kickoff.
- **`features/live`**: live ECG waveform (Reanimated worklet draws; not React tree), HR/HRV/SpO₂ cards, baseline-delta indicator, link-quality indicator.
- **`features/history`**: event list, segment review, daily summaries, clinician-summary export (PDF generated on-device).
- **`features/settings`**: contacts (with order = tier priority), locale, opt-out of automated calling, data export, data wipe, app/firmware update.
- **`features/device`**: pair/unpair, battery, signal-integrity warnings, firmware-update flow.
- **`features/critical-event`**: the cancel-window screen (see 3.3).

All features live under `apps/mobile/src/features/*`. The `auth`, `feed`, `style-demo` starter features are removed; the current `onboarding`/`settings` skeletons are kept and rebuilt.

---

## 4. Data Contracts

### 4.1 Wire frame (device → phone)
- Fixed header: `[version u8][flags u8][seq u16][deviceTsMs u32][payloadLen u16]`
- Payload: a length-prefixed list of typed fields, each `[fieldId u8][value …]`
- Trailer: `[crc32 u32]`
- Field IDs cover the current 9-channel set, with room for future fields without breaking older readers.
- Defined once in `packages/telemetry/src/frame.ts` and mirrored in the firmware tree. The schema file is the single source of truth.

### 4.2 In-app sample type
- `Sample { ts, ecg, hr, hrv, spo2, qrs, sd1, sd2, apEn, motion, linkQuality }`
- Derived: `BaselineDelta`, `Detection`, `CriticalEvent`.
- All types are Zod-validated at the native↔JS boundary; the validators are the runtime check that the contract holds.

### 4.3 On-device storage
- **App state (MMKV):** preferences, contacts, locale, consent flags, baseline.
- **History (expo-sqlite):** rolling per-minute aggregates, event list, raw waveform snippets around events.
- **Safety event log (native `modules/event-log`):** append-only, signed per-entry, never edited or deleted by app code. Wiped only by the explicit user-initiated data wipe and only after an explicit confirmation.

---

## 5. Quality, Traceability & Compliance Plumbing in Code

### 5.1 Requirement & hazard tags
- Every requirement gets an ID (e.g. `REQ-SAFE-014`); every hazard gets an ID (e.g. `HAZ-DIAL-003`).
- Source-code tags: `// @req REQ-SAFE-014` and `// @hazard HAZ-DIAL-003` on relevant declarations.
- Test tags: `it.each` rows carry the same IDs. CI fails if any requirement or hazard ID has zero tagged tests.
- A `traceability` CLI generates the requirement-to-test matrix into `documents/traceability-matrix.md` on each PR.

### 5.2 Pre-merge gates (CI)
- Lint (ESLint, already configured).
- Type-check (`tsc --noemit`, already wired).
- Unit tests (Jest), with `--coverage` thresholds enforced on `packages/safety`, `packages/baseline`, `packages/arrhythmia`, `packages/telemetry` (target ≥ 95% line coverage; ≥ 100% on `packages/safety`'s state machine).
- Validation-harness smoke test against a tiny annotated fixture.
- Maestro e2e on the critical-event cancel flow on every PR.
- Trace check (every `REQ-*`/`HAZ-*` ID resolves to at least one test).

### 5.3 Release evidence
- Each tagged release produces a release-evidence bundle: traceability matrix, test reports, validation-harness performance against the locked dataset, model hash, frame-schema version, native-module versions, dependency SBOM. Stored as a release artifact.

### 5.4 Definition of Done for any PR touching `packages/safety` or `modules/emergency-dialler`
- Hazard analysis updated in `documents/risk-register.md`.
- Two human reviewers (one must be the Safety workstream owner).
- Cancel-window e2e and dialler-refuses-fail-closed e2e both pass on the PR.
- No transitive dependency added without an entry in `documents/sbom-notes.md`.

---

## 6. Test Bench & Validation Harness

### 6.1 `tools/signal-bench`
- Headless TS process that replays a stored telemetry stream into `packages/telemetry`'s decoder and through the algorithm packages.
- Inputs: annotated ECG datasets (the specific reference dataset is an open decision; the harness is dataset-shape-agnostic).
- Fault injection: dropped frames, duplicated frames, fragmentation, jitter, electrode-off, motion-spikes.
- Output: per-record detection log + summary metrics (sensitivity, specificity, PPV, NPV, FA rate per monitored-day) written into a versioned report.

### 6.2 `tools/validation-harness`
- Wraps `signal-bench` for a specific *frozen* dataset + protocol.
- Runs in CI on every PR that touches `packages/{arrhythmia,baseline,inference}` or `modules/inference-runtime`.
- Compares results against the locked baseline; **fails the PR if performance regresses beyond a configured tolerance.**
- Outputs a clinical-evaluation-ready report on tag.

### 6.3 BLE stack test
- A second mode of `signal-bench` runs over a loopback BLE simulator (PC-side) so the native `modules/ble-link` is exercised end-to-end without a wearer.
- Reproduces the prototype's "newline reconstitution" bug class deterministically; ensures it stays fixed.

---

## 7. Engineering Backlog — Mapped to Strategy Phases

Each item is a ticket-sized chunk. Items inside a phase are roughly ordered, but most are parallelizable across owners. Effort here is *engineering* only; documents and external work are in the strategy plan.

### Phase 0 — Discovery & Foundation (M0 → M2)
Engineering scope is light by design — the heavy lifting is documents.

- [ ] **E0.1 Repo restructure decision.** Confirm or amend §1 decisions; write outcomes into `documents/technical-decisions.md`.
- [ ] **E0.2 Data dictionary.** Author `documents/data-dictionary.md` describing every field in the prototype's 9-channel stream (units, range, sample rate, source). Becomes the input to §4.1.
- [ ] **E0.3 Risk register skeleton.** Author `documents/risk-register.md` with the top hazards from the prototype (unintended call, missed event, baseline corruption, dropped reconnection, model regression).
- [ ] **E0.4 Glossary.** `documents/glossary.md`.
- [ ] **E0.5 Engineering rules.** `documents/engineering-rules.md`: trace-tag policy, safety-workstream veto, native-module boundary, dependency-review policy.
- [ ] **E0.6 Decide platform.** Close decision #1 from §1, written.
- [ ] **E0.7 Choose initial reference dataset shape.** Not the dataset itself (that's a clinical decision) — but the schema the validation harness will read.

**Exit:** documents in place, every §1 decision resolved or explicitly deferred with a date.

### Phase 1 — Architecture & Medical-Grade Rebuild Kickoff (M2 → M5)

- [ ] **E1.1 Monorepo conversion.** Move `apps/mobile/`, add workspaces, hoist tooling. One PR, no behaviour change.
- [ ] **E1.2 Starter purge.** Delete `auth`, `feed`, `style-demo`. Keep `onboarding` and `settings` skeletons.
- [ ] **E1.3 `packages/domain` v0.** Types and unit conversions, fully tested.
- [ ] **E1.4 `packages/telemetry` v0.** Frame decoder + Zod validators for the binary schema. Tested with hand-built golden frames.
- [ ] **E1.5 `modules/ble-link` v0 (native).** Scan, connect, notify, frame reconstitution, watchdogs. Exposes the typed event stream. Does *not* yet integrate with the rest of the app.
- [ ] **E1.6 `tools/signal-bench` skeleton.** Reads a placeholder dataset, runs frames through `packages/telemetry`, produces a report file. CI green.
- [ ] **E1.7 `packages/safety` v0.** Pure state machine, ≥ 100% branch coverage, no I/O.
- [ ] **E1.8 `modules/event-log` v0 (native).** Append-only log API; not yet wired to anything.
- [ ] **E1.9 Trace-tag tooling.** The `traceability` CLI + CI gate.
- [ ] **E1.10 CI extension.** Coverage thresholds on safety-critical packages; PR-template enforces hazard-update box on safety PRs.
- [ ] **E1.11 Reanimated worklet ECG renderer prototype.** Proves we can draw the waveform off the JS thread before we commit to the live-dashboard design.

**Exit:** test bench runs end-to-end (synthetic data → decoded samples → algorithm stub → report); native BLE module connects to the ESP32 prototype and produces clean samples; safety state machine is exhaustively tested; CI enforces traceability.

### Phase 2 — MVP for Seed Close (M5 → M9)

- [ ] **E2.1 `packages/baseline` v1.** Personal-baseline learning rederived from first principles against a chosen reference dataset, not from the prototype's implicit formula.
- [ ] **E2.2 `packages/arrhythmia` v1 + `modules/inference-runtime` v1.** First-cut detector for the broad arrhythmia set; LiteRT runtime live; latency budget enforced.
- [ ] **E2.3 `tools/validation-harness` v1.** Locked dataset, locked protocol, regression gate enabled.
- [ ] **E2.4 `modules/emergency-dialler` v1.** Implements the full tiered-escalation contract end-to-end, with the cancel window, locale resolver, and fail-closed last tier.
- [ ] **E2.5 `modules/foreground-service` v1.** Android foreground service that keeps the link and the safety pipeline alive; survives Doze and OEM kills on a chosen-supported device matrix.
- [ ] **E2.6 `features/onboarding` rebuilt.** Pair, consent, contacts, locale, baseline kickoff.
- [ ] **E2.7 `features/live` v1.** Worklet-driven ECG, vitals cards, baseline-delta indicator.
- [ ] **E2.8 `features/critical-event`.** Cancel-window UI to safety-critical UX standard.
- [ ] **E2.9 `features/settings`** (contacts/locale/opt-out/wipe).
- [ ] **E2.10 `features/history` v1.** Event list, segment review.
- [ ] **E2.11 Demo-day automation.** A `scripts/demo` that replays a scripted scenario into the running app (via the BLE simulator) for repeatable investor demos.
- [ ] **E2.12 Maestro e2e suite.** Cover onboarding, live monitoring, simulated critical event with cancel, simulated critical event proceeding to dial (sandboxed).
- [ ] **E2.13 Provisional-patent technical disclosure.** Internal write-up of any genuinely novel logic in `packages/{safety,baseline,arrhythmia}` for legal review.

**Exit:** end-to-end demo runs without operator intervention; validation harness reports performance on the chosen dataset; cancel window and fail-closed last tier proven in Maestro.

### Phase 3 — Clinical-Grade Beta (M9 → M14)

- [ ] **E3.1 Production-hardware bring-up.** `firmware/production-hw` reaches feature parity with the ESP32 research firmware on the new frame format.
- [ ] **E3.2 Bridge-validation.** `signal-bench` replays captures from production hardware through the *unchanged* algorithms; regression report signed off before V&V begins.
- [ ] **E3.3 Algorithm freeze.** A tag in git is the algorithm-of-record for V&V. Further changes require a documented deviation.
- [ ] **E3.4 Cybersecurity hardening.** BLE pairing review, on-device storage encryption review, dialler-trigger threat model implemented and tested.
- [ ] **E3.5 Field-update mechanism.** Controlled OTA for the app (via EAS Update with a locked release channel) and firmware (via the wearable's update path); each update produces a release-evidence bundle.
- [ ] **E3.6 Pilot instrumentation.** Add an *opt-in*, *local-only*, *clinician-readable* enriched event log used during the supervised pilot. No external transmission — clinicians review on the device.
- [ ] **E3.7 Accessibility & usability fixes from formative evaluations.**

### Phase 4 — Verification, Validation & Submission (M14 → M19)

- [ ] **E4.1 Formal V&V test campaign.** All requirements traced to passing tests; all hazards traced to mitigations and tests; release-evidence bundle for the submission tag.
- [ ] **E4.2 Cybersecurity submission artifacts** generated from the in-repo threat model and SBOM.
- [ ] **E4.3 IFU & labelling content** finalized in `documents/ifu/`, generated into in-app help where applicable.
- [ ] **E4.4 Post-market plumbing.** Complaint-intake hook (a local-only mechanism the user can trigger; off-device transmission only after explicit consent per complaint).

### Phase 5 — Production Hardening & Launch Prep (M19 → M22)
### Phase 6 — Controlled Commercial Launch (M22 → M24)
- Engineering at this stage is mostly support, defect-fix, and post-market evidence collection. Specific tickets defined at phase entry against the v1 backlog.

---

## 8. Immediate Next Steps (the first two weeks)

These are the tickets I would pick up next, in order. Each is a small, mergeable PR.

1. **Confirm or amend §1 decisions.** A short follow-up conversation; output goes into `documents/technical-decisions.md`.
2. **Author `documents/data-dictionary.md`** from the prototype's 9-channel stream (ticket **E0.2**). This is the single most leveraged document for everything downstream and is fully market-agnostic.
3. **Author `documents/risk-register.md`** seed (ticket **E0.3**). Six to ten hazards is enough to start; the file grows for the next 24 months.
4. **Author `documents/glossary.md`** and **`documents/engineering-rules.md`** (E0.4, E0.5).
5. **Spike `packages/safety` v0** in isolation (ticket **E1.7 partial**). The state machine can be written and exhaustively tested without any of the rest of the infrastructure being in place; it is the most reusable, lowest-blast-radius starting point in code.

Items 1–4 are pure documents and can land before the monorepo restructure. Item 5 can land either before or after the restructure with a small move later — I would do it as a sibling `packages/safety/` even in the current single-app repo, since the package is plain TS.

I will not start any of this until you confirm the direction (especially decision #1 from §1, app platform).

---

## 9. Open Technical Decisions (recap)

To be closed in Phase 0 / early Phase 1:

- **App platform** (§1.1) — recommendation: keep Expo/RN, isolate safety paths in native modules.
- **Repo strategy** (§1.2) — recommendation: pnpm monorepo as laid out.
- **Wire-frame format** (§1.3) — recommendation: versioned binary frame.
- **Inference runtime** (§1.4) — recommendation: custom Nitro module wrapping LiteRT.
- **Safety persistence** (§1.5) — recommendation: native append-only event log.
- **Background-execution model** (§1.6) — recommendation: custom Android foreground service.
- **Emergency-dialler implementation** (§1.7) — recommendation: custom native module, in-house owned.
- **Starter cleanup** (§1.8) — recommendation: rip out unused starter features.
- **Reference dataset for the pivotal evaluation** — clinical-led decision in Phase 1; this plan only specifies the *shape* the harness expects.
- **Production-hardware vendor** — strategic decision, Phase 2 exit; affects the firmware tree layout only after that.
