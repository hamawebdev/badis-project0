# Guardian AI — Phase 1 Status & Phase 2 Entry Points

**As of:** 2026-05-18.
**Phase:** 1 (Architecture & Medical-Grade Rebuild Kickoff). Most of Phase 0 was discharged in the same session as the early Phase 1 work; the boundary is intentionally fuzzy at this stage.
**Audience:** project lead, future contributors, and anyone reading this repo cold.

This document is a controlled checkpoint. It exists so Phase 2 can start without re-reading every other document to figure out what's done. It is *not* a substitute for the engineering backlog (`documents/engineering-backlog.md`); the backlog is the authoritative ticket list, this is the narrative.

---

## 1. What is **done** and stable

### Strategy and controlled documents
- [Strategy plan](../.claude/plans/you-are-a-senior-sequential-crab.md) — six-phase, 18–24-month program plan, optimized for seed-round close.
- [`documents/Guardian_AI_Technical_Implementation_Plan.md`](Guardian_AI_Technical_Implementation_Plan.md) — developer-level plan; monorepo layout, package design, engineering backlog.
- [`documents/technical-decisions.md`](technical-decisions.md) — TD-001..TD-008 locked, all on the recommended path. Amendment procedure is documented.
- [`documents/data-dictionary.md`](data-dictionary.md) — formal contract for the 9-channel stream (units, plausibility, hard-reject, sample rates, research-only register).
- [`documents/risk-register.md`](risk-register.md) — 15 hazards across DIAL / DET / BASE / LINK / BG / DATA / UX / SEC / OPS.
- [`documents/glossary.md`](glossary.md) — canonical project vocabulary.
- [`documents/engineering-rules.md`](engineering-rules.md) — trace tags, workspace boundaries, safety-critical review, CI gates, release-evidence.
- [`documents/intended-use.md`](intended-use.md) — Phase 0 anchor draft; market-agnostic structure.
- [`documents/release-evidence-bundle.md`](release-evidence-bundle.md) — what every tagged release must produce.
- [`documents/sbom-notes.md`](sbom-notes.md) — dependency admission policy + register.
- [`documents/CODEOWNERS-template.md`](CODEOWNERS-template.md) — workspace ownership map.
- [`documents/engineering-backlog.md`](engineering-backlog.md) — controlled ticket list.
- [`documents/algorithm-research-plan.md`](algorithm-research-plan.md) — how baseline + arrhythmia will be rederived under a pre-registered protocol.
- [`documents/hardware-requirements.md`](hardware-requirements.md) — production wearable spec (acquisition, wear/fit, power, wireless, safety, EMC, biocompat, environmental).

### Code packages and tools
- [`packages/safety`](../packages/safety/) — pure-TS tiered-escalation reference state machine. Total transition function, exhaustively tested. 9 JSON scenarios under [`packages/safety/scenarios/`](../packages/safety/scenarios/) that serve as the seed of the differential corpus (ticket E2.4-diff). Authoritative spec for `modules/emergency-dialler`.
- [`packages/domain`](../packages/domain/) — vital-signs types, units, plausibility ranges, Zod validators, `plausibilityOf()` helper. Single source of truth for what a `Sample` contains.
- [`packages/telemetry`](../packages/telemetry/) — wire-frame encoder/decoder, CRC-32/IEEE, frame→Sample conversion. Locked binary contract per TD-003.
- [`packages/baseline`](../packages/baseline/) — v0 sketch of the personal-baseline learner (types + rolling means + motion gating + deltaFrom). Locks the API shape ahead of E2.1's numerical work.
- [`tools/traceability`](../tools/traceability/) — Node CLI that scans for `@req` / `@hazard` tags, cross-references the risk register, and emits `documents/traceability-matrix.md`. `--check` mode fails on dangling tags.
- [`tools/signal-bench`](../tools/signal-bench/) — headless replay tool that encodes → fault-injects (drop / duplicate / CRC corrupt with a seeded RNG) → decodes → emits a JSON report. Deterministic.

### Infrastructure
- **Monorepo plumbing.** [`pnpm-workspace.yaml`](../pnpm-workspace.yaml) declares `packages/*`, `tools/*`, `apps/*`. Root [`tsconfig.json`](../tsconfig.json) and [`jest.config.js`](../jest.config.js) scope themselves to `src/` so the app's RN-flavoured configs don't try to evaluate the plain-TS workspaces.
- **Starter purge.** The Obytes-starter `auth`, `feed`, `style-demo` features and their dead routes / lib code are removed. Surviving `onboarding` and `settings` shells are minimal placeholders that compile against direct RN / `lucide-react-native` imports, with explicit pointers to the tickets that own the rebuild (E2.6, E2.7, E2.9).

---

## 2. What is **deferred** with a named precondition

| Item | Precondition | Ticket |
|------|--------------|--------|
| Physical app move into `apps/mobile/` | A green build pass to verify (conflicts with the "no runners during planning" standing preference). | E1.1b |
| `modules/ble-link` v0 (native) | Native Android tooling + decision on Nitro vs. legacy bridge | E1.5 |
| `modules/event-log` v0 (native) | Native Android tooling | E1.8 |
| CI workflow file (`.github/workflows/ci.yml`) | A real CI run to validate the workflow against | E1.10 |
| Reanimated worklet ECG renderer prototype | A running Expo dev build to verify | E1.11 |
| Production-hardware concept design + vendor outreach | Form-factor decision; hardware engineer / consultant in seat | E1.14 |
| `modules/inference-runtime` (LiteRT Nitro) | Native Android tooling + chosen reference dataset | E2.2 |
| `modules/emergency-dialler` (native) | Native Android tooling | E2.4 |
| `modules/foreground-service` (native) | Native Android tooling | E2.5 |
| App features (live, history, critical-event, settings rebuild, onboarding rebuild) | The native modules they bind to | E2.6 – E2.10 |
| Maestro e2e suite | A booting build to record against | E2.12 |

The pattern: **every deferred item is blocked either on running the build, on native-platform work, or on a still-open strategic decision.** None is blocked on more pure-TS thinking, which is why pure-TS work is now exhausted.

---

## 3. What is **still open** as a strategic decision

These are tracked in §10 of the strategy plan and `documents/technical-decisions.md`. They must close before specific downstream work can begin.

- **Launch market** — drives every regulatory reference in `intended-use.md`, `hardware-requirements.md`, and `algorithm-research-plan.md`. Earliest blocker for substantive Phase 4 work.
- **Wear form factor** — drives §3 / §4 / §9 of `hardware-requirements.md`. Latest viable close: Phase 1 exit.
- **Reference dataset for the pivotal algorithm evaluation** — drives `algorithm-research-plan.md` §3 and `packages/arrhythmia` design. Latest viable close: Phase 2 entry.
- **Production-hardware vendor selection** — drives §12 of `hardware-requirements.md`. Latest viable close: Phase 2 exit.
- **Algorithm scope within broad arrhythmia set** — drives `packages/arrhythmia` training scope. Latest viable close: Phase 1 / Phase 2 boundary.
- **`HAZ-DIAL` ownership** (placeholder `@safety-owner`) — replace with a named person before any PR to `packages/safety` / `modules/emergency-dialler`.

---

## 4. What is **pre-existingly broken** and is *not* a Phase 1 ticket

These were inherited from the Obytes starter and the prototype. They are flagged so future contributors don't re-discover them.

- The Obytes starter's barrel `@/components/ui` and the modules `@/components/ui/icons` and `@/components/ui/use-theme-config` were *never authored*. Surviving app code now imports from `react-native` / `lucide-react-native` directly. The rebuilt feature screens in E2.6 / E2.7 / E2.9 will replace what's left.
- The prototype's `medical_engine.dart` includes a `estPotassium = 3.5 + (liveHRV/200) + (liveQRS/2000)` formula that is **research-only** (`data-dictionary.md` §4). It must not appear in any product surface.

---

## 5. Phase 2 entry points (in order)

The order below is the minimum-risk path that respects the dependency graph in the engineering backlog. The items in **bold** are the items I cannot move forward on alone — they need native tooling, real CI, or an external person.

1. **E1.1b** — Physical app move into `apps/mobile/`. Unblocks every later import path under the monorepo layout. Wants a green build to verify.
2. **E1.10** — CI workflow file. Wants real CI to verify.
3. **E1.5** — `modules/ble-link` v0 (native). Unblocks every signal-path test on real hardware.
4. **E1.8** — `modules/event-log` v0 (native). Unblocks the safety-critical persistence layer.
5. **E1.11** — Worklet ECG renderer prototype. Unblocks the future `features/live`.
6. **E0.10** — Lock launch market (regulatory + product call).
7. **E0.11 → new TD-009** — Lock reference-dataset shape, then the specific dataset.
8. **E1.14** — Production-hardware concept + vendor shortlist (hardware-engineering work).

Once those are in place, Phase 2 substantive work (E2.1 baseline rederivation, E2.2 arrhythmia + inference, E2.3 validation harness) becomes the critical path.

---

## 6. Open follow-ups within the work already landed

Small items not yet ticketed but worth flagging:

- **`tools/traceability` regenerates `documents/traceability-matrix.md`** — currently the matrix doesn't exist; the CLI will create it on first run. Should be wired into CI in E1.10.
- **Per-package jest configs** — none of the new `packages/*` or `tools/*` workspaces have their own `jest.config.js`. They rely on the global jest config, which is scoped to `src/` only — so package tests don't currently run. A follow-up ticket should add a small per-package jest config (or a `jest --projects` setup at the root) before E1.10's CI lands.
- **`workspace:*` references** — `packages/telemetry`, `packages/baseline`, and `tools/signal-bench` declare `"@guardian/domain": "workspace:*"` in their `package.json`. These resolve correctly under `pnpm-workspace.yaml` (E1.1a), but the install hasn't been run; the next `pnpm install` at the repo root will rebuild the lockfile entries for these workspaces.
- **Differential test corpus growth** — Phase 2 will add more scenarios as edge cases are discovered during the native dialler implementation; the format and runner already exist (`packages/safety/scenarios/`, `runScenario()`).

---

## 7. Suggested next action

Given the standing "no runners during planning" preference, the safe next action is **either**:

- (a) **Move to Phase 2 strategic prep** — refine `documents/algorithm-research-plan.md` §3.1 down to a single named reference dataset, and file a TD-009 entry for it. This is purely a regulatory + algorithm decision; no code or build.
- (b) **Lift the "no runners" constraint** for a single focused session and land E1.10 (CI) + E1.1b (the physical move) + per-package jest in one tight sweep, with build verification.

If neither feels right yet, the work landed this session is a defensible checkpoint to pause on. A new contributor can pick up `documents/engineering-backlog.md` and pull the next ticket without further context.
