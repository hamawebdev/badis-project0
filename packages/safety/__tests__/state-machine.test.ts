/**
 * Exhaustive tests for the tiered-escalation reference state machine.
 *
 * Strategy:
 *  1. Cover every (state.phase × event.type) pair so no transition is undefined.
 *  2. Cover every hard refusal from TD-007 with its own named test.
 *  3. Cover happy paths: cancel, single-tier connect, multi-tier escalation, exhaustion,
 *     and locale fail-closed reached only at the public-emergency tier.
 *  4. Verify purity (same input ⇒ same output) and idempotence in terminal state.
 *
 * Trace tags appear in each test description so the traceability CLI (in tools/, not yet built)
 * can later parse them and build the requirement/hazard coverage matrix.
 */

import { initialState, run, step } from '../src/state-machine';
import type {
  Config,
  Context,
  Event,
  Locale,
  Snapshot,
  State,
  StepResult,
  Tier,
} from '../src/types';

// -----------------------------------------------------------------------------
// Test fixtures
// -----------------------------------------------------------------------------

const CONTACT_A: Tier = { kind: 'contact', index: 0, number: '+1-555-0100' };
const CONTACT_B: Tier = { kind: 'contact', index: 1, number: '+1-555-0101' };
const PUBLIC_EMERGENCY: Tier = { kind: 'public-emergency' };

const RESOLVED_LOCALE: Locale = {
  resolved: true,
  publicEmergencyNumber: '112',
};
const UNRESOLVED_LOCALE: Locale = { resolved: false };

const BASE_CONFIG: Config = {
  cancelWindowMs: 10_000,
  perTierTimeoutMs: 30_000,
  tiers: [CONTACT_A, CONTACT_B, PUBLIC_EMERGENCY],
};

const BASE_SNAPSHOT: Snapshot = {
  now: 1_000_000,
  permissionGranted: true,
  locale: RESOLVED_LOCALE,
  lastServiceHeartbeatAt: 1_000_000,
  maxServiceSilenceMs: 5_000,
};

const BASE_CTX: Context = { config: BASE_CONFIG, snapshot: BASE_SNAPSHOT };

function ctxWith(overrides: {
  config?: Partial<Config>;
  snapshot?: Partial<Snapshot>;
}): Context {
  return {
    config: { ...BASE_CONFIG, ...(overrides.config ?? {}) },
    snapshot: { ...BASE_SNAPSHOT, ...(overrides.snapshot ?? {}) },
  };
}

const DECLARE: Event = {
  type: 'criticalEventDeclared',
  eventId: 'evt-1',
  at: 1_000_000,
};

function declareAt(at: number): Event {
  return { type: 'criticalEventDeclared', eventId: 'evt-1', at };
}

function eventAt(type: Exclude<Event['type'], 'criticalEventDeclared'>, at = 1_000_000): Event {
  return { type, at } as Event;
}

// -----------------------------------------------------------------------------
// 1. Happy paths
// -----------------------------------------------------------------------------

describe('happy paths', () => {
  it('REQ-SAFE-001 — declaring an event opens the cancel window and emits beginCancelWindow', () => {
    const result = step(initialState, DECLARE, BASE_CTX);
    expect(result.state).toEqual({
      phase: 'cancelWindow',
      eventId: 'evt-1',
      declaredAt: DECLARE.at,
    });
    expect(result.effects).toEqual([
      {
        kind: 'beginCancelWindow',
        eventId: 'evt-1',
        durationMs: BASE_CONFIG.cancelWindowMs,
      },
    ]);
  });

  it('REQ-SAFE-002 — user cancel during the cancel window resolves to cancelled-by-user with no dial', () => {
    const result = run(
      [DECLARE, eventAt('userCancel')],
      BASE_CTX,
    );
    expect(result.state).toEqual({ phase: 'done', eventId: 'evt-1', reason: 'cancelled-by-user' });
    // Effects: open the cancel window, then resolve done. No startDial anywhere.
    expect(result.effects.map((e) => e.kind)).toEqual(['beginCancelWindow', 'resolveDone']);
  });

  it('REQ-SAFE-001 — cancel window elapsed dials tier 0 first', () => {
    const result = run([DECLARE, eventAt('cancelWindowElapsed')], BASE_CTX);
    expect(result.state).toMatchObject({ phase: 'dialling', tierIndex: 0 });
    const startDial = result.effects.find((e) => e.kind === 'startDial');
    expect(startDial).toEqual({
      kind: 'startDial',
      eventId: 'evt-1',
      tierIndex: 0,
      tier: CONTACT_A,
      perTierTimeoutMs: BASE_CONFIG.perTierTimeoutMs,
    });
  });

  it('REQ-SAFE-001 — tier answered resolves to connected', () => {
    const result = run(
      [DECLARE, eventAt('cancelWindowElapsed'), eventAt('tierAnswered')],
      BASE_CTX,
    );
    expect(result.state).toEqual({ phase: 'done', eventId: 'evt-1', reason: 'connected' });
  });

  it('REQ-SAFE-001 — unanswered tiers advance, eventually reaching the public-emergency tier', () => {
    const result = run(
      [
        DECLARE,
        eventAt('cancelWindowElapsed'),
        eventAt('tierUnanswered'),
        eventAt('tierUnanswered'),
      ],
      BASE_CTX,
    );
    expect(result.state).toMatchObject({ phase: 'dialling', tierIndex: 2 });
    const dials = result.effects.filter((e) => e.kind === 'startDial');
    expect(dials.map((d) => d.kind === 'startDial' ? d.tier : null)).toEqual([
      CONTACT_A,
      CONTACT_B,
      PUBLIC_EMERGENCY,
    ]);
  });

  it('REQ-SAFE-001 — tier timeout advances the same way as unanswered', () => {
    const result = run(
      [
        DECLARE,
        eventAt('cancelWindowElapsed'),
        eventAt('tierTimeout'),
      ],
      BASE_CTX,
    );
    expect(result.state).toMatchObject({ phase: 'dialling', tierIndex: 1 });
  });

  it('REQ-SAFE-001 — all tiers unanswered resolves to exhausted', () => {
    const result = run(
      [
        DECLARE,
        eventAt('cancelWindowElapsed'),
        eventAt('tierUnanswered'),
        eventAt('tierUnanswered'),
        eventAt('tierUnanswered'),
      ],
      BASE_CTX,
    );
    expect(result.state).toEqual({ phase: 'done', eventId: 'evt-1', reason: 'exhausted' });
  });
});

// -----------------------------------------------------------------------------
// 2. Hard refusals from TD-007
// -----------------------------------------------------------------------------

describe('hard refusals at declaration', () => {
  it('REQ-SAFE-003 — refuses an event with an empty eventId (HAZ-DIAL-001)', () => {
    const ev: Event = { type: 'criticalEventDeclared', eventId: '', at: 1 };
    const result = step(initialState, ev, BASE_CTX);
    expect(result.state).toEqual({ phase: 'done', eventId: undefined, reason: 'refused-no-eventid' });
  });

  it('refuses when there are no tiers configured (HAZ-DIAL-002)', () => {
    const result = step(initialState, DECLARE, ctxWith({ config: { tiers: [] } }));
    expect(result.state).toEqual({ phase: 'done', eventId: 'evt-1', reason: 'refused-no-tiers' });
  });

  it('REQ-SAFE-005 — refuses when telephony permission is not granted (HAZ-DIAL-002)', () => {
    const result = step(initialState, DECLARE, ctxWith({ snapshot: { permissionGranted: false } }));
    expect(result.state).toEqual({ phase: 'done', eventId: 'evt-1', reason: 'refused-permission' });
  });

  it('REQ-SAFE-006 — refuses when foreground service liveness is stale (HAZ-BG-001)', () => {
    const result = step(initialState, DECLARE, ctxWith({
      snapshot: { now: 1_000_000, lastServiceHeartbeatAt: 1_000_000 - 10_000 },
    }));
    expect(result.state).toEqual({ phase: 'done', eventId: 'evt-1', reason: 'refused-service-silent' });
  });
});

describe('hard refusals at end of cancel window', () => {
  it('REQ-SAFE-005 — refuses if permission is revoked silently before the window elapses', () => {
    let state: State = initialState;
    let result: StepResult = step(state, DECLARE, BASE_CTX);
    state = result.state;
    // Permission revoked between declaration and the timer firing.
    const ctx = ctxWith({ snapshot: { permissionGranted: false } });
    result = step(state, eventAt('cancelWindowElapsed'), ctx);
    expect(result.state).toEqual({ phase: 'done', eventId: 'evt-1', reason: 'refused-permission' });
  });

  it('REQ-SAFE-006 — refuses if the foreground service goes silent before the window elapses', () => {
    let state: State = initialState;
    let result: StepResult = step(state, DECLARE, BASE_CTX);
    state = result.state;
    const ctx = ctxWith({
      snapshot: { now: 1_000_000, lastServiceHeartbeatAt: 1_000_000 - 10_000 },
    });
    result = step(state, eventAt('cancelWindowElapsed'), ctx);
    expect(result.state).toEqual({ phase: 'done', eventId: 'evt-1', reason: 'refused-service-silent' });
  });
});

describe('locale fail-closed at the public-emergency tier', () => {
  it('REQ-SAFE-004 — public-emergency tier with unresolved locale is refused (HAZ-DIAL-001)', () => {
    const onlyPublic: Tier[] = [PUBLIC_EMERGENCY];
    const ctx = ctxWith({
      config: { tiers: onlyPublic },
      snapshot: { locale: UNRESOLVED_LOCALE },
    });
    const result = run([DECLARE, eventAt('cancelWindowElapsed')], ctx);
    expect(result.state).toEqual({ phase: 'done', eventId: 'evt-1', reason: 'refused-locale-unknown' });
  });

  it('REQ-SAFE-004 — personal tiers dial normally; only the public-emergency tier triggers the locale check', () => {
    const ctx = ctxWith({ snapshot: { locale: UNRESOLVED_LOCALE } });
    const result = run(
      [
        DECLARE,
        eventAt('cancelWindowElapsed'),
        eventAt('tierUnanswered'),
        eventAt('tierUnanswered'),
        // about to dial the public-emergency tier — now the unresolved locale bites
      ],
      ctx,
    );
    expect(result.state).toEqual({ phase: 'done', eventId: 'evt-1', reason: 'refused-locale-unknown' });
    // Two personal-tier dials should have occurred before the refusal.
    const dialKinds = result.effects.filter((e) => e.kind === 'startDial');
    expect(dialKinds).toHaveLength(2);
  });
});

describe('mid-flight refusals while dialling', () => {
  it('REQ-SAFE-005 — permissionRevoked during dialling resolves to refused-permission', () => {
    const result = run(
      [
        DECLARE,
        eventAt('cancelWindowElapsed'),
        eventAt('permissionRevoked'),
      ],
      BASE_CTX,
    );
    expect(result.state).toEqual({ phase: 'done', eventId: 'evt-1', reason: 'refused-permission' });
  });

  it('REQ-SAFE-006 — service-silent observed between tiers resolves to refused-service-silent', () => {
    // Start normally; between tier 0 and tier 1, service goes silent.
    let state: State = initialState;
    let result: StepResult = step(state, DECLARE, BASE_CTX);
    state = result.state;
    result = step(state, eventAt('cancelWindowElapsed'), BASE_CTX);
    state = result.state;
    // Now advance to next tier under a stale-service snapshot.
    const stale = ctxWith({
      snapshot: { now: 2_000_000, lastServiceHeartbeatAt: 1_000_000 },
    });
    result = step(state, eventAt('tierUnanswered'), stale);
    expect(result.state).toEqual({ phase: 'done', eventId: 'evt-1', reason: 'refused-service-silent' });
  });
});

describe('permissionRevoked during cancelWindow', () => {
  it('REQ-SAFE-005 — resolves to refused-permission before the window elapses', () => {
    const result = run([DECLARE, eventAt('permissionRevoked')], BASE_CTX);
    expect(result.state).toEqual({ phase: 'done', eventId: 'evt-1', reason: 'refused-permission' });
  });
});

// -----------------------------------------------------------------------------
// 3. Out-of-phase / unexpected events: every (phase × event) pair is defined
// -----------------------------------------------------------------------------

describe('idle phase ignores events other than criticalEventDeclared', () => {
  const otherEvents: Event[] = [
    eventAt('userCancel'),
    eventAt('cancelWindowElapsed'),
    eventAt('tierAnswered'),
    eventAt('tierUnanswered'),
    eventAt('tierTimeout'),
    eventAt('permissionRevoked'),
  ];

  it.each(otherEvents)('idle + %s → idle, no effects', (ev) => {
    const result = step(initialState, ev, BASE_CTX);
    expect(result.state).toEqual(initialState);
    expect(result.effects).toEqual([]);
  });
});

describe('cancelWindow phase ignores out-of-phase events', () => {
  function intoCancelWindow(): State {
    return step(initialState, DECLARE, BASE_CTX).state;
  }
  const irrelevant: Event[] = [
    declareAt(1_000_001),
    eventAt('tierAnswered'),
    eventAt('tierUnanswered'),
    eventAt('tierTimeout'),
  ];

  it.each(irrelevant)('cancelWindow + %s → no change, no effects', (ev) => {
    const state = intoCancelWindow();
    const result = step(state, ev, BASE_CTX);
    expect(result.state).toEqual(state);
    expect(result.effects).toEqual([]);
  });
});

describe('dialling phase ignores out-of-phase events', () => {
  function intoDialling(): State {
    let s: State = initialState;
    s = step(s, DECLARE, BASE_CTX).state;
    s = step(s, eventAt('cancelWindowElapsed'), BASE_CTX).state;
    return s;
  }
  const irrelevant: Event[] = [
    declareAt(1_000_002),
    eventAt('userCancel'),
    eventAt('cancelWindowElapsed'),
  ];

  it.each(irrelevant)('dialling + %s → no change, no effects', (ev) => {
    const state = intoDialling();
    const result = step(state, ev, BASE_CTX);
    expect(result.state).toEqual(state);
    expect(result.effects).toEqual([]);
  });
});

describe('done phase is terminal and absorbs all events', () => {
  const allEvents: Event[] = [
    DECLARE,
    eventAt('userCancel'),
    eventAt('cancelWindowElapsed'),
    eventAt('tierAnswered'),
    eventAt('tierUnanswered'),
    eventAt('tierTimeout'),
    eventAt('permissionRevoked'),
  ];

  it.each(allEvents)('done + %s → done, no effects', (ev) => {
    const terminal: State = { phase: 'done', eventId: 'evt-1', reason: 'cancelled-by-user' };
    const result = step(terminal, ev, BASE_CTX);
    expect(result.state).toEqual(terminal);
    expect(result.effects).toEqual([]);
  });
});

// -----------------------------------------------------------------------------
// 4. Purity & determinism
// -----------------------------------------------------------------------------

describe('purity', () => {
  it('same input twice produces deep-equal outputs', () => {
    const a = step(initialState, DECLARE, BASE_CTX);
    const b = step(initialState, DECLARE, BASE_CTX);
    expect(a).toEqual(b);
  });

  it('does not mutate its inputs', () => {
    const stateSnapshot = JSON.parse(JSON.stringify(initialState));
    const ctxSnapshot = JSON.parse(JSON.stringify(BASE_CTX));
    const eventSnapshot = JSON.parse(JSON.stringify(DECLARE));
    step(initialState, DECLARE, BASE_CTX);
    expect(initialState).toEqual(stateSnapshot);
    expect(BASE_CTX).toEqual(ctxSnapshot);
    expect(DECLARE).toEqual(eventSnapshot);
  });
});

// -----------------------------------------------------------------------------
// 5. run() helper agrees with sequential step() calls
// -----------------------------------------------------------------------------

describe('run() helper', () => {
  it('agrees with manual stepping for a non-trivial sequence', () => {
    const events: Event[] = [
      DECLARE,
      eventAt('cancelWindowElapsed'),
      eventAt('tierUnanswered'),
      eventAt('tierAnswered'),
    ];
    const viaHelper = run(events, BASE_CTX);

    let state: State = initialState;
    const effects = [];
    for (const ev of events) {
      const r = step(state, ev, BASE_CTX);
      state = r.state;
      effects.push(...r.effects);
    }

    expect(viaHelper.state).toEqual(state);
    expect(viaHelper.effects).toEqual(effects);
  });
});
