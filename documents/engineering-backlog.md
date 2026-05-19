# Guardian AI — Engineering Backlog

**Purpose:** the controlled, in-repo backlog of every engineering ticket derived from the technical implementation plan §7. Each ticket has a stable ID so it can be cited in commits, PR descriptions, and the traceability matrix.

**Authority:** the source-of-truth for engineering work sequencing. When a separate issue tracker is set up (Linear / GitHub Issues), tickets are mirrored from here; this document remains primary.

**Conventions:**
- Ticket IDs are `EX.Y` where `X` is the phase number and `Y` is the ordinal within the phase.
- Status: `todo` / `in-progress` / `blocked` / `done` / `cut`.
- Owner: workstream owner from `CODEOWNERS-template.md`.
- Effort: T-shirt sizes — `xs` (≤ 1d), `s` (≤ 3d), `m` (≤ 1w), `l` (≤ 2w), `xl` (> 2w, split before starting).
- Depends-on: other ticket IDs that must reach `done` first.
- Linked: hazards, requirements, or technical decisions this ticket binds to.

---

## Phase 0 — Discovery & Foundation (M0 → M2)

| ID | Title | Status | Owner | Effort | Depends on | Linked |
|----|-------|--------|-------|--------|------------|--------|
| E0.1 | Technical decisions register, §1 closure | done | `@project-lead` | s | — | TD-001..008 |
| E0.2 | Data dictionary for the 9-channel stream | done | `@algo-owner` + `@firmware-owner` | s | E0.1 | TD-003 |
| E0.3 | Risk register seed | done | `@safety-owner` | s | E0.1 | HAZ-* |
| E0.4 | Glossary | done | `@project-lead` | xs | — | — |
| E0.5 | Engineering rules | done | `@project-lead` + `@safety-owner` | s | E0.1 | — |
| E0.6 | Intended use draft (market-agnostic) | done | `@regulatory-owner` | s | E0.1 | — |
| E0.7 | Release-evidence bundle template | done | `@vv-owner` | s | E0.5 | — |
| E0.8 | SBOM & dependency policy register | done | `@project-lead` | s | E0.5 | — |
| E0.9 | CODEOWNERS template | done | `@project-lead` | xs | E0.5 | — |
| E0.10 | Lock launch market and amend `intended-use.md`, `risk-register.md`, `sbom-notes.md` accordingly | todo | `@regulatory-owner` + `@project-lead` | m | E0.6 | strategy §10 open item |
| E0.11 | Choose initial reference-dataset schema (not the dataset itself) | todo | `@algo-owner` | s | E0.2 | strategy §10 |
| E0.12 | Author project glossary entries as new terms appear (living) | todo (ongoing) | `@project-lead` | xs / change | — | — |

**Phase 0 exit:** every "todo" above is `done`, every TD-xxx is locked or explicitly deferred with a target date.

---

## Phase 1 — Architecture & Medical-Grade Rebuild Kickoff (M2 → M5)

| ID | Title | Status | Owner | Effort | Depends on | Linked |
|----|-------|--------|-------|--------|------------|--------|
| E1.1a | Monorepo plumbing — add `pnpm-workspace.yaml`; scope root tsconfig/jest to `src/` so `packages/*` and `tools/*` are owned by their own configs | done | `@project-lead` | xs | E0.1 | TD-002 |
| E1.1b | Physical app move — relocate `src/`, `assets/`, EAS profiles, babel/metro/jest configs into `apps/mobile/`; rewire scripts and aliases; **requires a green build to land** | todo | `@project-lead` | l | E1.1a, E1.2 | TD-002 |
| E1.2 | Starter purge — remove `auth`, `feed`, `style-demo`; keep `onboarding`, `settings` shells; replace any remaining broken UI barrel imports with RN-core or `lucide-react-native` direct imports | done | `@app-owner` | s | — | TD-008 |
| E1.3 | `packages/domain` v0 — types, units, ranges, Zod validators | done | `@algo-owner` | m | E0.2 | data-dictionary fields |
| E1.4 | `packages/telemetry` v0 — frame schema, decoder, golden-frame tests | done | `@connectivity-owner` | m | E0.2, E1.3 | TD-003 |
| E1.5 | `modules/ble-link` v0 (native) — scan, connect, notify, fragment reconstitution, dual watchdog | todo | `@connectivity-owner` | l | E1.4 | HAZ-LINK-001, HAZ-LINK-002 |
| E1.6 | `tools/signal-bench` skeleton — replay synthetic stream through telemetry decoder + algorithm stub | done (skeleton) | `@vv-owner` | m | E1.3, E1.4 | — |
| E1.7 | `packages/safety` v1 — refinement of v0 spike against the differential corpus, requirement IDs added | done | `@safety-owner` | s | E0.3, E0.5 | REQ-SAFE-001..007 |
| E1.8 | `modules/event-log` v0 (native) — append-only API, no integrations yet | todo | `@safety-owner` + `@regulatory-owner` | m | E1.1 | TD-005, HAZ-DATA-001 |
| E1.9 | `tools/traceability` CLI — parses `@req` / `@hazard` tags, writes `traceability-matrix.md` | done (skeleton) | `@vv-owner` | m | E0.5 | — |
| E1.10 | CI extension — per-workspace coverage thresholds, trace-check job, dependency-check job | todo | `@vv-owner` + `@project-lead` | m | E1.9 | engineering-rules §7 |
| E1.11 | Reanimated worklet ECG renderer prototype | todo | `@app-owner` | m | E1.1 | — |
| E1.12 | Algorithm research plan (how baseline + arrhythmia will be rederived against an annotated dataset) | done | `@algo-owner` + `@regulatory-owner` | m | E0.11 | `documents/algorithm-research-plan.md` |
| E1.12a | `packages/baseline` v0 sketch — types, rolling means, motion gating, deltaFrom (locks API shape ahead of E2.1) | done | `@algo-owner` | s | E1.3, E1.12 | REQ-BASE-001..003, HAZ-BASE-001 |
| E1.13 | Hardware requirements specification — production wearable | done | `@hw-owner` | l | E0.2 | `documents/hardware-requirements.md` |
| E1.14 | Production-track hardware concept design + vendor outreach | todo | `@hw-owner` | l | E1.13 | strategy §10 |

**Phase 1 exit:**
- Test bench runs end-to-end (synthetic data → decoded `Sample`s → algorithm stub → report).
- Native BLE module connects to the ESP32 prototype and produces clean samples.
- Safety state machine exhaustively tested.
- CI enforces traceability and coverage thresholds.
- Architecture and software-lifecycle plan reviewed by an external SaMD consultant.

---

## Phase 2 — MVP for Seed Close (M5 → M9)

| ID | Title | Status | Owner | Effort | Depends on | Linked |
|----|-------|--------|-------|--------|------------|--------|
| E2.1 | `packages/baseline` v1 — bounded calibration, recalibration triggers, confidence | todo | `@algo-owner` | l | E1.3, E1.12 | HAZ-BASE-001 |
| E2.2 | `packages/arrhythmia` v1 + `modules/inference-runtime` v1 (LiteRT) | todo | `@algo-owner` | xl (split) | E1.3, E1.6 | TD-004, HAZ-DET-* |
| E2.3 | `tools/validation-harness` v1 — locked dataset + protocol, CI regression gate | todo | `@vv-owner` + `@algo-owner` | l | E1.6, E2.2 | engineering-rules §9 |
| E2.4 | `modules/emergency-dialler` v1 — native tier state machine, cancel window, locale resolver, fail-closed last tier | todo | `@safety-owner` + `@app-owner` | l | E1.7, E1.8 | TD-007, HAZ-DIAL-* |
| E2.4-diff | Differential test corpus — runs E1.7 and E2.4 with identical inputs, fails CI on divergence | todo | `@safety-owner` + `@vv-owner` | m | E1.7, E2.4 | TD-007 |
| E2.5 | `modules/foreground-service` v1 — Android foreground service, OEM matrix coverage | todo | `@connectivity-owner` + `@safety-owner` | l | E1.5 | TD-006, HAZ-BG-001 |
| E2.6 | `features/onboarding` rebuilt — pair, consent, locale, contacts, baseline kickoff | todo | `@app-owner` + `@safety-owner` | l | E2.1, E2.4 | — |
| E2.7 | `features/live` v1 — worklet ECG, vitals cards, baseline-delta, link quality | todo | `@app-owner` | l | E1.11, E1.4 | — |
| E2.8 | `features/critical-event` — cancel-window UI to safety-critical UX standard | todo | `@app-owner` + `@safety-owner` | l | E2.4 | HAZ-UX-001, HAZ-DIAL-001 |
| E2.9 | `features/settings` — contacts, locale, opt-out, data wipe | todo | `@app-owner` + `@safety-owner` | m | E2.4, E1.8 | — |
| E2.10 | `features/history` v1 — event list, segment review, clinical-summary PDF export | todo | `@app-owner` | l | E1.8 | — |
| E2.11 | Demo-day automation — scripted-scenario replay through the BLE simulator | todo | `@vv-owner` | m | E1.6, E2.7, E2.8 | strategy phase 2 |
| E2.12 | Maestro e2e suite — onboarding, live, simulated cancel, simulated proceed-to-dial-sandboxed | todo | `@vv-owner` | l | E2.6..E2.10 | engineering-rules §7 |
| E2.13 | Provisional-patent technical disclosure — novel logic in safety / baseline / arrhythmia | todo | `@project-lead` + `@safety-owner` | m | E1.7, E2.1, E2.2 | strategy phase 2 |
| E2.14 | Cybersecurity threat model v1 | todo | `@security-owner` (fractional) | m | E1.5, E1.8, E2.4 | — |
| E2.15 | Pre-submission package draft (regulatory) | todo | `@regulatory-owner` | l | E0.10, E2.3 | — |

**Phase 2 exit:**
- End-to-end demo runs without operator intervention.
- Validation harness produces a documented performance report on the chosen dataset.
- Cancel window and fail-closed last tier proven in Maestro.
- Clinical advisory board signs a letter of support.
- Seed round closed (or term sheet signed).

---

## Phase 3 — Clinical-Grade Beta (M9 → M14)

| ID | Title | Status | Owner | Effort | Depends on | Linked |
|----|-------|--------|-------|--------|------------|--------|
| E3.1 | Production-hardware bring-up — `firmware/production-hw` parity with research firmware on the binary frame | todo | `@firmware-owner` + `@hw-owner` | xl (split) | E1.14, E1.4 | TD-003 |
| E3.2 | Bridge validation — replay production-hardware captures through unchanged algorithms; signed-off report | todo | `@vv-owner` + `@algo-owner` | m | E3.1, E2.3 | strategy phase 3 |
| E3.3 | Algorithm freeze — tag `algorithm-of-record-v1`; documented deviation process | todo | `@algo-owner` + `@regulatory-owner` | s | E3.2 | — |
| E3.4 | Cybersecurity hardening — pairing review, on-device storage, penetration test | todo | `@security-owner` | l | E2.14, E1.5, E1.8, E2.4 | HAZ-SEC-001 |
| E3.5 | Field-update mechanism — controlled OTA (app + firmware), kill-switch on production channel | todo | `@vv-owner` + `@regulatory-owner` | l | E0.7 | HAZ-OPS-001 |
| E3.6 | Pilot instrumentation — opt-in, local-only enriched event log for clinician review on-device | todo | `@app-owner` + `@regulatory-owner` | m | E1.8, E2.10 | — |
| E3.7 | Formative usability evaluations — adults across dexterity / tech-comfort spread | todo | `@app-owner` + `@regulatory-owner` | l | E2.6..E2.10 | HAZ-UX-001 |
| E3.8 | Supervised in-clinic pilot — small cohort under medical supervision | todo | `@regulatory-owner` + `@safety-owner` | xl | E3.3, E3.5, E3.6 | strategy phase 3 |

**Phase 3 exit:** as strategy plan.

---

## Phase 4 — Verification, Validation & Submission (M14 → M19)

| ID | Title | Status | Owner | Effort | Depends on | Linked |
|----|-------|--------|-------|--------|------------|--------|
| E4.1 | Formal software V&V campaign | todo | `@vv-owner` + `@safety-owner` + `@algo-owner` | xl | E3.3 | engineering-rules §8 |
| E4.2 | Cybersecurity submission artifacts | todo | `@security-owner` + `@regulatory-owner` | l | E3.4 | — |
| E4.3 | IFU & labelling — final content; in-app help generated where applicable | todo | `@regulatory-owner` + `@app-owner` | l | E0.6, E0.10 | — |
| E4.4 | Post-market plumbing — local-only complaint intake, off-device transmission only after per-complaint consent | todo | `@regulatory-owner` + `@app-owner` | m | E3.5 | HAZ-DATA-002 |
| E4.5 | Submission package filed | todo | `@regulatory-owner` | l | E4.1..E4.4 | strategy phase 4 |

---

## Phase 5 — Production Hardening & Launch Prep (M19 → M22)

| ID | Title | Status | Owner | Effort |
|----|-------|--------|-------|--------|
| E5.1 | Manufacturing partner selection + first low-volume batch | todo | `@hw-owner` + `@ops-owner` | xl |
| E5.2 | Fulfilment, packaging, accessory kit, RMA flow | todo | `@ops-owner` | l |
| E5.3 | Customer support process + escalation tree | todo | `@ops-owner` + `@regulatory-owner` | l |
| E5.4 | Final user-facing content (videos, in-app help, knowledge base) | todo | `@app-owner` + `@regulatory-owner` | l |
| E5.5 | GTM channel decision and contracts | todo | `@gtm-owner` | l |
| E5.6 | Liability and product-liability insurance | todo | `@project-lead` | m |

---

## Phase 6 — Controlled Commercial Launch (M22 → M24)

| ID | Title | Status | Owner | Effort |
|----|-------|--------|-------|--------|
| E6.1 | Soft launch to first cohort (capped volume, initial geography) | todo | `@gtm-owner` + `@ops-owner` | l |
| E6.2 | Live post-market metrics monitoring | todo | `@vv-owner` + `@regulatory-owner` | ongoing |
| E6.3 | First formal post-market surveillance report | todo | `@regulatory-owner` | m |
| E6.4 | v1.1 backlog informed by launch data | todo | `@project-lead` | s |

---

## Cross-cutting tickets (no single phase)

| ID | Title | Status | Owner | Notes |
|----|-------|--------|-------|-------|
| EX.1 | Glossary maintenance | ongoing | `@project-lead` | living document |
| EX.2 | Risk-register maintenance | ongoing | `@safety-owner` | living document |
| EX.3 | Technical-decisions amendments | as-needed | `@project-lead` | per the amendment procedure |
| EX.4 | Supported-OEM matrix updates | ongoing | `@connectivity-owner` | drives `HAZ-BG-001` mitigation |
| EX.5 | Dependency advisories triage | ongoing | `@project-lead` + `@safety-owner` | per `sbom-notes.md` §5 |

---

## How to use this file

- **Start of a phase:** open the phase's section, mark the first ticket `in-progress`, assign reviewers per `CODEOWNERS-template.md`.
- **In a PR description:** reference the ticket ID (`E1.4`) and the requirements / hazards it binds to.
- **In a commit message:** include the ticket ID in the subject line (`feat(packages/telemetry): E1.4 frame decoder`).
- **On ticket completion:** mark `done` here in the same PR that ships the work.
- **Adding a ticket:** append it to the relevant phase with a new ID. Do not renumber existing tickets.
- **Cutting a ticket:** mark `cut` with a one-line rationale; do not delete.

---

## Open items

- The clinical pilot ticket (E3.8) is currently sized `xl` but depends on partner-site arrangement; it will be split into setup, run, and analysis sub-tickets when the partner is named.
- Phase 5 and Phase 6 tickets are placeholders; they will be refined at the start of each phase.
- Once a separate issue tracker is selected, decide whether this file remains the source of truth (and the tracker mirrors it) or whether the tracker becomes primary and this file is generated.
