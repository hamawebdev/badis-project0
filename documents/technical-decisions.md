# Guardian AI — Technical Decision Register

**Purpose:** capture every locked technical decision, the date it was locked, who locked it, and the rationale of record. This is a controlled document. Decisions are *amended*, not silently changed; an amendment must reference the original entry.

**Source plans this register binds:**
- Strategy plan: `~/.claude/plans/you-are-a-senior-sequential-crab.md`
- Technical implementation plan: `documents/Guardian_AI_Technical_Implementation_Plan.md`

---

## Index

| ID | Decision | Status | Locked on | §1 ref |
|----|----------|--------|-----------|--------|
| TD-001 | App platform for production rebuild | Locked | 2026-05-18 | §1.1 |
| TD-002 | Repository strategy | Locked | 2026-05-18 | §1.2 |
| TD-003 | Wearable → phone telemetry-stream contract | Locked | 2026-05-18 | §1.3 |
| TD-004 | On-device inference runtime | Locked | 2026-05-18 | §1.4 |
| TD-005 | Persistence model for safety-critical events | Locked | 2026-05-18 | §1.5 |
| TD-006 | Android background-execution model | Locked | 2026-05-18 | §1.6 |
| TD-007 | Emergency-dialler mechanism | Locked | 2026-05-18 | §1.7 |
| TD-008 | Cleanup of Obytes starter content | Locked | 2026-05-18 | §1.8 |

Decisions still deferred (not in this register yet):
- Launch market — to close in Phase 0.
- Wear form factor — to close in Phase 1.
- Reference dataset for the pivotal evaluation — to close in Phase 1 (clinical-led).
- Production-hardware vendor — to close by Phase 2 exit.

---

## TD-001 — App platform for production rebuild

- **Decision:** Stay on Expo / React Native. Isolate every safety-critical path inside dedicated native modules so the JavaScript bridge is never on the safety path.
- **Status:** Locked.
- **Locked on:** 2026-05-18.
- **Locked by:** Project lead (`hamawebdev@gmail.com`).
- **Alternatives considered:** native Android (Kotlin) full rebuild; Flutter full rebuild; Kotlin + Compose hybrid.
- **Rationale of record:** preserves the existing Expo SDK 54 / RN 0.81 / TanStack / Gluestack investment in this repo, the toolchain (pnpm, EAS, Jest, Maestro, ESLint, Husky), and the developer hiring profile. The medical-grade SaMD requirement is met by an explicit architectural rule: BLE link, emergency dialler, foreground service, on-device inference runtime, and the safety-critical event log are native modules with the smallest viable surface; the JavaScript layer orchestrates UX, dashboards, and history but is never on a path that could miss a critical event or trigger an unintended dial.
- **Binding consequences:**
  - The production safety paths (TD-004, TD-005, TD-006, TD-007) are all native modules.
  - All native modules carry their own V&V evidence and are versioned independently of the app version.
  - Any future feature request that places a JS-bridge call on the safety path is a hazard event and must go through the Safety workstream.
- **Open items this decision creates:** native-module CI matrix; native-module dependency-review policy; native-module review checklist; supply-chain posture (SBOM scope expanded to native).

---

## TD-002 — Repository strategy

- **Decision:** Single pnpm monorepo in this repo, with the layout `apps/`, `packages/`, `modules/`, `tools/`, `firmware/`, `documents/`. Existing app code moves into `apps/mobile/`.
- **Status:** Locked.
- **Locked on:** 2026-05-18.
- **Locked by:** Project lead.
- **Alternatives considered:** single flat app repo with sibling repos for firmware and tools; polyrepo across mobile/firmware/tools/documents.
- **Rationale of record:** compliance evidence (traceability matrix, V&V reports, validation-harness output, SBOM) must be assembled per release with no missing pieces. A single repo with workspaces makes that assembly a CI task rather than a coordination task across repos. The restructure cost is paid once, early.
- **Binding consequences:**
  - All workspaces share root tooling (eslint, tsconfig base, jest config, commitlint, husky).
  - Native modules live under `modules/*` and each has a TypeScript facade in a sibling `packages/*` workspace.
  - Firmware trees are present under `firmware/` for evidence even if their build is handled separately.
  - `documents/` is a first-class workspace (it carries records, not code).
- **Open items this decision creates:** monorepo conversion ticket (E1.1); CODEOWNERS for safety-critical workspaces; release-evidence bundling script.

---

## TD-003 — Wearable → phone telemetry-stream contract

- **Decision:** Replace the prototype's CSV-over-newline format with a versioned binary frame: header (`version u8`, `flags u8`, `seq u16`, `deviceTsMs u32`, `payloadLen u16`), a length-prefixed list of typed `{fieldId u8, value …}` records, and a trailing `crc32 u32`. The frame schema is defined once and mirrored by firmware.
- **Status:** Locked.
- **Locked on:** 2026-05-18.
- **Locked by:** Project lead.
- **Alternatives considered:** keep CSV-over-newline with a checksum and version line; defer the format decision until Phase 1.
- **Rationale of record:** the production device is a regulated medical device. The wire contract must be typed, versioned, integrity-checked, and forward-compatible. A binary frame is auditable; CSV is not. The change is paid for in firmware once and amortised across every downstream consumer (`packages/telemetry`, `tools/signal-bench`, the validation harness).
- **Binding consequences:**
  - `packages/telemetry` owns the canonical schema definition; firmware mirrors it.
  - Frame `version` byte gates compatibility; readers refuse unknown versions by default.
  - CRC mismatches are observable telemetry (counted, surfaced as link-quality, never silently ignored).
  - The legacy CSV path remains supported by the `firmware/esp32-research` tree for prototype work only; the production firmware speaks the binary frame exclusively.
- **Open items this decision creates:** authoring of `packages/telemetry/src/frame.ts`; data-dictionary mapping of every 9-channel field to a `fieldId`; firmware-side codec.

---

## TD-004 — On-device inference runtime

- **Decision:** Custom Nitro-style native module wrapping LiteRT. Pin the runtime version per app release. The inference path stays off the JavaScript bridge; every input/output tensor is validated at the native↔JS boundary.
- **Status:** Locked.
- **Locked on:** 2026-05-18.
- **Locked by:** Project lead.
- **Alternatives considered:** `react-native-fast-tflite` (community); custom module wrapping ONNX Runtime Mobile; defer to Phase 2.
- **Rationale of record:** the inference path is a verification target. We need to pin the exact runtime version per release for V&V, validate tensor shapes at the boundary, refuse to run on a missing or version-mismatched model file, and own the bug surface. None of those are guaranteed by a community library.
- **Binding consequences:**
  - The model file is content-addressed (hash in `packages/inference`); the runtime refuses to load any file whose hash does not match the pinned hash.
  - A model change is a PR diff and triggers the validation harness regression gate.
  - The runtime exposes one entry point (`infer(features) → output`) plus a `version` getter; nothing else.
- **Open items this decision creates:** initial Nitro module scaffold; tensor contract authoring; model-loading failure modes catalogued in the hazard register.

---

## TD-005 — Persistence model for safety-critical events

- **Decision:** Three-tier persistence. (a) Native, append-only, signed-per-entry event log for safety-critical events (detections, escalations, dial attempts, dial outcomes, cancels). (b) MMKV for app preferences and small ephemeral state. (c) `expo-sqlite` for history, trend, and clinical-summary views. The safety log is cleared only by an explicit user-initiated data wipe; it is never edited or pruned by app code.
- **Status:** Locked.
- **Locked on:** 2026-05-18.
- **Locked by:** Project lead.
- **Alternatives considered:** MMKV for everything; SQLite for everything with the safety log as a privileged table; defer the safety log to Phase 2.
- **Rationale of record:** the safety log is regulatory evidence. It must be append-only, tamper-evident, and survive app crashes and OS background-kills. Mixing it with general app state in MMKV or SQLite is defensible but weaker than a dedicated module whose API forbids mutation.
- **Binding consequences:**
  - The dialler (TD-007) refuses to dial if it cannot first record an event in the safety log.
  - The safety log's storage location, encryption at rest, signing scheme, and rotation policy are documented in the design history file.
  - Data wipe is a single, explicit, confirmable user action that wipes all three tiers; partial wipes are not supported.
- **Open items this decision creates:** signing scheme choice (in-app key vs. Android Keystore-backed); on-disk format; backup-exclusion flag.

---

## TD-006 — Android background-execution model

- **Decision:** Custom Android foreground service implemented as a native module. The service owns the BLE link lifetime, the wake-lock policy, the user-visible notification, and the OEM-specific battery-optimisation handling.
- **Status:** Locked.
- **Locked on:** 2026-05-18.
- **Locked by:** Project lead.
- **Alternatives considered:** `expo-task-manager` / `expo-background-task`; phased approach (Expo task manager first, custom service before pilot).
- **Rationale of record:** continuous-wear is the core use case. The service is a labelling-relevant component and must be defended in the submission. OEM behaviour (Xiaomi, Huawei/Honor, Samsung, OnePlus, Oppo, Vivo battery-optimisation flows) is hostile to opaque background work; an off-the-shelf wrapper cannot guarantee survival across that matrix.
- **Binding consequences:**
  - The foreground-service notification is in scope for IFU and labelling.
  - The supported-OEM matrix is documented and tested in CI on a defined device farm.
  - The service publishes liveness counters consumed by the safety log and link-quality telemetry.
- **Open items this decision creates:** supported-OEM matrix; battery-optimisation onboarding UX; notification copy.

---

## TD-007 — Emergency-dialler mechanism

- **Decision:** Custom in-house native module owning both the tiered-escalation state machine *and* the OS-level dial call. The native module is the authoritative implementation; a pure-TypeScript reference state machine lives in `packages/safety` and is the behavioural specification, exhaustively tested. A differential test fixture exercises both implementations with identical input vectors on every PR.
- **Status:** Locked.
- **Locked on:** 2026-05-18.
- **Locked by:** Project lead.
- **Alternatives considered:** native module for the dial only + TS state machine on the safety path; community RN telephony library.
- **Rationale of record:** the dialler is the highest-liability surface in the product. Placing the JavaScript bridge between "decide to dial" and "OS dials" introduces a failure mode (JS thread stalled, app reload mid-decision) that we cannot bound. Holding the entire decision in native gives us a bounded, audit-logged path. The pure-TS reference state machine is retained as the *spec* — exhaustively testable in plain Node, reviewable on PR diffs, and the source of truth for what the native code is required to do.
- **Binding consequences:**
  - `packages/safety` is normative: any change to it is a change to the contract.
  - `modules/emergency-dialler` carries a fixture-based test suite that asserts behavioural equivalence with `packages/safety` across a fixed corpus of input sequences. CI fails on divergence.
  - The dialler refuses to dial when (i) the cancel window has not elapsed, (ii) no `eventId` from the safety log is supplied, (iii) the final tier resolves to `unknown` locale.
  - Two human reviewers are required for any PR touching `packages/safety` or `modules/emergency-dialler`, and one must be the Safety workstream owner.
- **Open items this decision creates:** the differential test harness; locale-resolution policy (TD-001 of Phase 2 scope).

---

## TD-008 — Cleanup of Obytes starter content

- **Decision:** Remove the starter `auth`, `feed`, and `style-demo` features from the production app at the start of Phase 1. Keep only the toolchain and the `onboarding` / `settings` shells, which will be rebuilt to Guardian AI requirements.
- **Status:** Locked.
- **Locked on:** 2026-05-18.
- **Locked by:** Project lead.
- **Alternatives considered:** keep starter features behind a feature flag; defer cleanup to Phase 2.
- **Rationale of record:** a regulated codebase should not carry features whose traceability we do not own and whose code paths we do not test against requirements. Unused code in a SaMD submission is both an unnecessary reviewer question and an unmanaged supply-chain surface.
- **Binding consequences:**
  - The cleanup is part of ticket E1.2 in the technical plan and is a prerequisite for the first traceability audit.
  - Re-introducing any third-party authentication, social, or demo flow requires a Safety + Regulatory review.
- **Open items this decision creates:** none; the cleanup is a mechanical edit.

---

## Amendment procedure

To change any locked decision:

1. Open a PR that edits the affected `TD-xxx` block in place and adds an `Amended on: YYYY-MM-DD` line under `Status`, with the prior text preserved as a quoted `Previous decision:` block.
2. The PR must be reviewed by the project lead and (for TD-001, TD-004, TD-005, TD-006, TD-007) the Safety workstream owner.
3. The amendment must reference the impact on (a) the technical plan §1 paragraph it was derived from, (b) the relevant tickets in the engineering backlog, and (c) any V&V tests that have to be re-run.
4. Amendments are summarised in the next release-evidence bundle.
