/**
 * Pure reducer for the tiered-escalation state machine.
 *
 * Authority: this file is the behavioural specification for modules/emergency-dialler.
 * Any divergence between this file and that native module is a CI failure (the
 * differential test corpus in tools/ exercises both with identical input sequences).
 *
 * Invariants:
 * - step() is a pure function: same (state, event, ctx) ⇒ same (state, effects[]).
 * - step() is total: every (state, event) pair returns a defined result.
 * - No clocks, no timers, no I/O. Time is read from ctx.snapshot.now.
 * - All hard refusals from TD-007 are enforced here.
 *
 * @req REQ-SAFE-001..006
 * @hazard HAZ-DIAL-001, HAZ-DIAL-002
 */

import type {
  Config,
  Context,
  DoneReason,
  Effect,
  Event,
  Snapshot,
  State,
  StepResult,
  Tier,
} from './types';

export const initialState: State = { phase: 'idle' };

/**
 * Apply one event to the state machine.
 *
 * Events the current phase does not care about are a no-op (state unchanged, no effects).
 * This matches the dialler's tolerance for late/duplicate native callbacks.
 */
export function step(state: State, event: Event, ctx: Context): StepResult {
  switch (state.phase) {
    case 'idle':
      return stepFromIdle(event, ctx);
    case 'cancelWindow':
      return stepFromCancelWindow(state, event, ctx);
    case 'dialling':
      return stepFromDialling(state, event, ctx);
    case 'done':
      return noOp(state);
  }
}

function stepFromIdle(event: Event, ctx: Context): StepResult {
  if (event.type !== 'criticalEventDeclared') {
    return noOp(initialState);
  }

  // Hard refusals applied at declaration time. Locale is NOT checked here —
  // locale only matters at the moment of dialling the public-emergency tier.
  if (!event.eventId) {
    return done(undefined, 'refused-no-eventid');
  }
  if (ctx.config.tiers.length === 0) {
    return done(event.eventId, 'refused-no-tiers');
  }
  if (!ctx.snapshot.permissionGranted) {
    return done(event.eventId, 'refused-permission');
  }
  if (isServiceStale(ctx.snapshot)) {
    return done(event.eventId, 'refused-service-silent');
  }

  const next: State = {
    phase: 'cancelWindow',
    eventId: event.eventId,
    declaredAt: event.at,
  };
  return {
    state: next,
    effects: [
      {
        kind: 'beginCancelWindow',
        eventId: event.eventId,
        durationMs: ctx.config.cancelWindowMs,
      },
    ],
  };
}

function stepFromCancelWindow(
  state: Extract<State, { phase: 'cancelWindow' }>,
  event: Event,
  ctx: Context,
): StepResult {
  switch (event.type) {
    case 'userCancel':
      return done(state.eventId, 'cancelled-by-user');

    case 'permissionRevoked':
      return done(state.eventId, 'refused-permission');

    case 'cancelWindowElapsed': {
      // Re-check the safety preconditions at the moment we would begin dialling.
      if (!ctx.snapshot.permissionGranted) {
        return done(state.eventId, 'refused-permission');
      }
      if (isServiceStale(ctx.snapshot)) {
        return done(state.eventId, 'refused-service-silent');
      }
      return tryStartTier(state.eventId, 0, event.at, ctx);
    }

    // Out-of-phase events: ignore.
    case 'criticalEventDeclared':
    case 'tierAnswered':
    case 'tierUnanswered':
    case 'tierTimeout':
      return noOp(state);
  }
}

function stepFromDialling(
  state: Extract<State, { phase: 'dialling' }>,
  event: Event,
  ctx: Context,
): StepResult {
  switch (event.type) {
    case 'tierAnswered':
      return done(state.eventId, 'connected');

    case 'permissionRevoked':
      return done(state.eventId, 'refused-permission');

    case 'tierUnanswered':
    case 'tierTimeout':
      return tryStartTier(state.eventId, state.tierIndex + 1, event.at, ctx);

    // Out-of-phase events: ignore.
    case 'criticalEventDeclared':
    case 'userCancel':
    case 'cancelWindowElapsed':
      return noOp(state);
  }
}

function tryStartTier(
  eventId: string,
  tierIndex: number,
  at: number,
  ctx: Context,
): StepResult {
  if (tierIndex >= ctx.config.tiers.length) {
    return done(eventId, 'exhausted');
  }

  // Re-check liveness preconditions on every dial attempt, not just the first.
  if (!ctx.snapshot.permissionGranted) {
    return done(eventId, 'refused-permission');
  }
  if (isServiceStale(ctx.snapshot)) {
    return done(eventId, 'refused-service-silent');
  }

  const tier = ctx.config.tiers[tierIndex] as Tier;

  // Locale fail-closed at the public-emergency tier (TD-007 hard refusal).
  if (tier.kind === 'public-emergency' && !ctx.snapshot.locale.resolved) {
    return done(eventId, 'refused-locale-unknown');
  }

  const next: State = {
    phase: 'dialling',
    eventId,
    tierIndex,
    startedAt: at,
  };
  return {
    state: next,
    effects: [
      {
        kind: 'startDial',
        eventId,
        tierIndex,
        tier,
        perTierTimeoutMs: ctx.config.perTierTimeoutMs,
      },
    ],
  };
}

function isServiceStale(snapshot: Snapshot): boolean {
  return snapshot.now - snapshot.lastServiceHeartbeatAt > snapshot.maxServiceSilenceMs;
}

function done(eventId: string | undefined, reason: DoneReason): StepResult {
  const state: State = { phase: 'done', eventId, reason };
  const effect: Effect = { kind: 'resolveDone', eventId, reason };
  return { state, effects: [effect] };
}

function noOp(state: State): StepResult {
  return { state, effects: [] };
}

/** Helper: run a sequence of events against an initial state. Useful for the differential corpus. */
export function run(
  events: readonly Event[],
  ctx: Context,
  start: State = initialState,
): { readonly state: State; readonly effects: readonly Effect[] } {
  let state = start;
  const effects: Effect[] = [];
  for (const event of events) {
    const result = step(state, event, ctx);
    state = result.state;
    for (const e of result.effects) effects.push(e);
  }
  return { state, effects };
}

export type { Config, Context, DoneReason, Effect, Event, Snapshot, State, StepResult, Tier } from './types';
