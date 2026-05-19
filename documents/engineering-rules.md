# Guardian AI — Engineering Rules

**Purpose:** the binding rules that govern how Guardian AI code is written, reviewed, and merged. These rules exist because Guardian AI is a regulated SaMD whose worst-case failure modes are missed cardiac events and unintended emergency dispatch. Rules here are normative: PR review enforces them, CI enforces them, and exceptions require named, documented sign-off.

**Audience:** every contributor (in-house and contracted) to any workspace in this repo.

**Linked controlled documents:**
- `technical-decisions.md` — every rule here is derivable from a TD-xxx decision.
- `risk-register.md` — many rules exist as direct mitigations of named hazards.
- `data-dictionary.md` — the contract these rules protect.
- `glossary.md` — terms used below are defined there.

---

## 1. Source-code organisation

### 1.1 Workspace boundaries
- Application UI code lives only under `apps/mobile/src/features/*`. It must not import from `modules/*` directly; it imports from the corresponding TS facade in `packages/*`.
- Pure logic (telemetry decoding, domain types, baseline learning, arrhythmia logic, safety state machine, inference contract) lives under `packages/*`. These workspaces must not depend on React, React Native, Expo, or any I/O library. They run in plain Node for testing.
- Platform-native code lives under `modules/*`. Each native module exposes a minimal TS facade in a sibling `packages/*` workspace; the facade is the *only* place app code touches the native boundary.
- Reference / replay / validation tooling lives under `tools/*`. Tooling may depend on `packages/*` but must not depend on `apps/*` or `modules/*`.
- Firmware references live under `firmware/*`. They are not built by the JS toolchain; their presence in the repo is for evidence and contract co-location.
- Controlled documents live under `documents/*` and are reviewed and versioned exactly like code.

### 1.2 Dependency direction
- Allowed: `apps/mobile` → `packages/*` → `packages/domain` and `packages/telemetry` (lowest-level).
- Allowed: `packages/*` (TS facade) → `modules/*` (native).
- Forbidden: `packages/*` → `apps/*`.
- Forbidden: `packages/*` → `modules/*` for any package that is *not* the corresponding facade for that module.
- Forbidden: `apps/mobile` → `modules/*` direct import.
- Forbidden: any code → `tools/*`.
- CI enforces these via ESLint import boundaries and the workspace dependency graph.

### 1.3 No starter residue
- The Obytes starter `auth`, `feed`, and `style-demo` features are removed at the start of Phase 1 (TD-008). They must not be re-introduced. Re-introducing third-party authentication, social, or demo flows requires Safety + Regulatory review.

---

## 2. Traceability

### 2.1 Source tags
- Every requirement carries an ID of the form `REQ-AAA-NNN`. Every hazard carries `HAZ-AAA-NNN`.
- Declarations that implement a requirement or mitigate a hazard are tagged in their block comment:
  - `// @req REQ-SAFE-014`
  - `// @hazard HAZ-DIAL-003`
- Multiple tags on a single declaration are allowed; one declaration may implement several requirements and mitigate several hazards.
- A tag in a comment block must reference an existing ID in `documents/risk-register.md` (for `HAZ-*`) or in the requirements file (for `REQ-*`). CI fails on dangling tags.

### 2.2 Test tags
- Tests that exist *because of* a requirement or a hazard tag the same ID in their description:
  - `it('REQ-SAFE-014 — dialler refuses when cancel window has not elapsed', …)`
  - `it('HAZ-DIAL-001 — false-positive detection cannot bypass cancel UI', …)`
- The `traceability` CLI (in `tools/`) generates `documents/traceability-matrix.md` on every PR. CI fails if any `REQ-*` or `HAZ-*` ID has zero tagged tests once the corresponding module is past v1.

### 2.3 Test descriptions
- Test descriptions are part of the regulatory record. They are written for a regulator, not just for an engineer. Prefer plain English ("dials the public-emergency number only if locale resolution succeeded") over implementation references ("calls `dial()` with `tier === N`").

---

## 3. Safety-critical workstreams

### 3.1 Definition
The following workspaces are **safety-critical**:
- `packages/safety` (reference state machine)
- `packages/baseline`
- `packages/arrhythmia`
- `packages/inference`
- `packages/telemetry`
- `modules/emergency-dialler`
- `modules/foreground-service`
- `modules/inference-runtime`
- `modules/ble-link`
- `modules/event-log`
- `features/critical-event` and `features/onboarding` (the parts that configure contacts, locale, consent, opt-out)

### 3.2 Review rules
- A PR touching any safety-critical workspace requires two human reviewers.
- For `packages/safety` and `modules/emergency-dialler`, one reviewer **must** be the Safety workstream owner. The Safety owner can veto.
- A PR touching any safety-critical workspace must update `documents/risk-register.md` if the change affects an existing hazard, and must add a new entry if it introduces a new failure mode. CI checks that the PR template's "hazard review" checkbox is ticked on relevant paths.
- A PR adding or modifying a `REQ-*` or `HAZ-*` ID must be reviewed by the relevant workstream owner.

### 3.3 Coverage thresholds
- `packages/safety` requires **100 % statement and 100 % branch coverage** of its state machine.
- `packages/baseline`, `packages/arrhythmia`, `packages/telemetry`, `packages/inference` require **≥ 95 %** statement coverage.
- All other `packages/*` require **≥ 85 %** statement coverage.
- Coverage thresholds are enforced in CI per workspace. A PR that drops coverage below threshold cannot merge.

### 3.4 Differential testing (dialler)
- Per TD-007, the authoritative state machine is in `modules/emergency-dialler` and the specification is the pure-TS reference in `packages/safety`. The differential test harness (in `tools/`) runs a fixed corpus of input sequences through both and asserts behavioural equivalence. The corpus grows with every new behavioural case; the harness fails CI on any divergence.

### 3.5 Hard refusals
The dialler refuses to dial when any of the following hold (TD-007):
- The cancel window for the current event has not elapsed.
- No `eventId` from the safety event log is supplied.
- The target is the public-emergency tier and `locale` is `unknown`.
- Telephony permission has been revoked since the event was declared.
- The `modules/foreground-service` heartbeat has been silent for longer than a configured threshold.

Each refusal records a typed reason in the safety event log.

---

## 4. Native-module rules

### 4.1 Surface area
- Each native module has the smallest viable public surface. The TS facade documents *every* exported call; nothing reaches JS that is not on the facade.
- Native modules may not call into other native modules across the JS layer. If two native modules must collaborate, they do so via a typed, on-device, non-JS pathway (e.g. a Kotlin singleton, a Service binding) reviewed by the Safety workstream owner.

### 4.2 Input validation
- Every native↔JS boundary call validates its inputs and outputs with a Zod schema in the TS facade. Validation failures are typed, observable, and never silently caught.

### 4.3 Versioning
- Native modules are versioned independently of the app version. Each release-evidence bundle records the native-module version per module.
- A native-module ABI change is a major bump and a coordinated PR.

### 4.4 Logging
- Native modules log at most: lifecycle events, error conditions, and counters. They do not log telemetry values. Telemetry value logging happens only in the development build, never in preview or production.
- Per HAZ-DATA-002, native modules may not open a network socket unless the module is explicitly the update channel.

---

## 5. Dependency policy

### 5.1 Admission
- A new third-party JavaScript dependency requires PR approval from a project lead.
- A new third-party JavaScript dependency on the safety path (any safety-critical workspace from §3.1) requires Safety + Regulatory review.
- A new native dependency (Gradle / Pod / system library) requires Safety + Regulatory review, regardless of workspace.

### 5.2 Acceptance criteria
A dependency is acceptable only if:
- It is on a supported version maintained by an identifiable upstream.
- Its licence is compatible with the product's licensing posture (documented in `documents/sbom-notes.md`).
- It does not open a network socket on the safety path (HAZ-DATA-002).
- It does not transitively pull in a dependency that violates the above.

### 5.3 SBOM
- Each tagged release produces a software bill of materials (JS + native) and stores it as part of the release-evidence bundle.

### 5.4 Pinned versions
- All JavaScript dependencies are exact-version-pinned in `pnpm-lock.yaml`.
- The LiteRT runtime version, model file hash, and frame schema version are pinned per app release and recorded in the release-evidence bundle (TD-004, TD-003).

---

## 6. Commits, branches, and PR conventions

### 6.1 Commits
- Conventional Commits (already enforced by commitlint).
- The subject line cites the workspace or feature: `feat(packages/safety): …`, `fix(modules/emergency-dialler): …`.
- A commit touching a safety-critical workspace references one or more `REQ-*` or `HAZ-*` IDs in its body.

### 6.2 Branches
- Branch off `main`. No long-lived feature branches.
- The branch name carries the ticket prefix from the engineering backlog (`e2-4-dialler-cancel-window`).

### 6.3 Pull requests
- The PR template includes:
  - Linked tickets from the engineering backlog.
  - Linked `REQ-*` / `HAZ-*` IDs (or "n/a — non-safety change").
  - A "Risk register updated" checkbox (required on safety-critical paths).
  - A "Validation harness regression checked" checkbox (required on algorithm-package paths).
  - A "Native-module ABI change?" checkbox (required on `modules/*` paths).
- The PR description states what changed, why, and which existing tests cover it.
- PRs may not be merged on red CI. The "skip CI" / "force merge" path does not exist; if CI is wrong, fix CI first.

### 6.4 Reviewers
- Default reviewers are assigned by CODEOWNERS per workspace.
- Reviewers explicitly approve or request changes. Drive-by "LGTM"s on safety-critical PRs are not accepted; review must reference specific behaviour.

---

## 7. CI gates

CI runs the following on every PR. All must pass:

1. **Lint** — ESLint flat config, including the import-boundary rules from §1.2.
2. **Type-check** — `tsc --noemit` per workspace.
3. **Unit tests** — Jest per workspace with the coverage thresholds from §3.3.
4. **Differential test** — the dialler corpus from §3.4.
5. **Validation-harness smoke** — runs against a tiny annotated fixture, regression-gated against the locked baseline once Phase 2 is reached.
6. **E2E (Maestro)** — covers the cancel-window flow, the proceed-to-dial-then-cancel flow, and the locale-unknown-refusal flow on every PR. Full Maestro suite runs on tag.
7. **Trace check** — every `REQ-*` and `HAZ-*` ID referenced in source has at least one tagged test (once the module is past v1).
8. **Dependency check** — no new top-level dependency without an approving reviewer; no new network-opening dependency on the safety path.

A green CI is necessary but not sufficient for merge; the §6 review rules still apply.

---

## 8. Releases and evidence

### 8.1 Release tagging
- Every release is a signed git tag of the form `vMAJOR.MINOR.PATCH`.
- A release tag may not be moved or deleted. Releases are forward-only.

### 8.2 Release-evidence bundle
On every tagged release, CI produces a bundle stored as a release artifact, containing:
- `traceability-matrix.md` for the tagged commit.
- All test reports (unit, differential, e2e).
- Validation-harness performance against the locked dataset.
- Frame schema version (TD-003) and model file hash (TD-004).
- Native-module versions per module.
- SBOM (JS + native) per §5.3.
- Updated hazard residual-risk summary (subset of `risk-register.md`).
- A `RELEASE-NOTES.md` describing user-visible behaviour changes and any change to safety-critical paths.

### 8.3 Field-update gating
- An update may not be promoted to the production channel unless its release-evidence bundle shows no regression in the validation harness and no new unmitigated hazard.
- Production channel rollouts are phased; the channel has a kill-switch that the Safety workstream owner can use without code change.

---

## 9. Models and algorithms

### 9.1 Model file handling
- The model file is bundled inside the signed app artifact, not downloaded at runtime in v1 (TD-004).
- The model file is content-addressed; the runtime refuses to load a file whose hash does not match the pinned hash.

### 9.2 Algorithm changes
- Any change to `packages/baseline`, `packages/arrhythmia`, the model file, the tensor contract in `packages/inference`, or the data dictionary's normalisation rules must run the validation harness and may not regress the locked baseline beyond the configured tolerance.
- A regression beyond tolerance is not a justification to lower the tolerance.

### 9.3 Algorithm-of-record
- The "algorithm of record" is a git tag taken at Phase 3 freeze. Changes after that tag are made through a documented deviation process and require Safety + Regulatory review.

---

## 10. Privacy

### 10.1 On-device only
- The product is on-device only in v1 (TD-005, strategy plan §1 scope). Network egress on the safety path is forbidden by §4.4 and §5.2.

### 10.2 Permissions
- The app requests the minimum permissions needed for its intended use: BLE scan/connect, telephony (CALL_PHONE), foreground service, location-when-in-use (where required by Android BLE), notifications.
- Each requested permission has a human-readable rationale shown to the user at the moment of request, derived from the IFU language.

### 10.3 Wipe and export
- The user can wipe all on-device data with a single confirmed action (see **Data wipe** in `glossary.md`).
- The user can export their history as a clinical-summary PDF, generated on-device. The export does not leave the device unless the user actively shares it.

---

## 11. Documentation rules

### 11.1 Controlled documents
- Files under `documents/` are controlled. Changes go through PR review like code. A breaking semantic change in a controlled document is a major version bump for that document.

### 11.2 Plain language
- User-facing strings (UI copy, notifications, IFU drafts) are written for the user's reading level, not the engineer's. Translations are tracked alongside source.

### 11.3 Term canonical-form
- Use the canonical term from `glossary.md`. Discouraged synonyms are flagged in PR review.

---

## 12. Exceptions

- Any rule here may be overridden in a specific PR if and only if the PR description names the rule being overridden, the reason, the workstream owner who approved the override, and the follow-up ticket that will retire the override.
- Overrides for `§3.4` (dialler differential test) and `§9.1` (model file hash pinning) are not available.
