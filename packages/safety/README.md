# @guardian/safety

The **reference** tiered-escalation state machine for Guardian AI's emergency-response path. Pure TypeScript. No platform imports. No I/O. No timers. Every transition is a pure function.

This package is the **specification** for the authoritative native implementation in `modules/emergency-dialler`. The two are kept in sync by a differential test (ticket E2.4-diff), which feeds identical input sequences through both implementations and fails CI on any divergence.

See `documents/technical-decisions.md#td-007` and `documents/risk-register.md#haz-dial-001` for the policy this package encodes.

## Status

**v0 spike (2026-05-18).** Behaviour locked at the level needed to start the differential test corpus. Coverage thresholds from `documents/engineering-rules.md` §3.3 are not yet enforced in CI for this package because the monorepo restructure (ticket E1.1) has not landed; once it does, per-workspace coverage gates take effect.

## Surface

```ts
import { initialState, step, type State, type Event, type Context, type Effect } from '@guardian/safety';
```

- `initialState: State` — the unique starting state (`{ phase: 'idle' }`).
- `step(state, event, ctx) => { state, effects }` — pure transition function.
- All inputs and outputs are total: every `(state, event)` pair produces a defined result.

## What this package does *not* do

- **No side effects.** Effects are returned as plain data; a caller (the native dialler, or a unit test) decides what to do with them.
- **No timers.** Time is supplied via `ctx.snapshot.now`.
- **No persistence.** The caller persists the safety log (see `modules/event-log`).
- **No telephony.** Effects describe *what* to dial; the caller executes the dial.

## Why a pure-TS reference of something that runs natively

Per TD-007: placing the JavaScript bridge between "decide to dial" and "OS dials" is unacceptable, so the dialler is native. But a native state machine is hard to exhaustively unit-test and hard to review on a PR diff. The pure-TS reference is the cheap, exhaustively-tested specification; the native implementation is what runs in production; differential testing keeps them honest.

## Files

- `src/types.ts` — the State / Event / Effect / Context types.
- `src/state-machine.ts` — `initialState` and `step`.
- `src/index.ts` — public re-exports.
- `__tests__/state-machine.test.ts` — exhaustive test suite (every state × event combination plus targeted hazard cases).
