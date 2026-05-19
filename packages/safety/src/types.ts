/**
 * Reference state machine for the tiered-escalation emergency-response path.
 *
 * @req REQ-SAFE-001  Tiered escalation: personal contacts first, public emergency as the last tier.
 * @req REQ-SAFE-002  Cancel window must elapse before any dial.
 * @req REQ-SAFE-003  Refuse to dial without a safety-log event id.
 * @req REQ-SAFE-004  Refuse to dial the public-emergency tier when locale resolution is unknown.
 * @req REQ-SAFE-005  Refuse to dial when telephony permission is not granted.
 * @req REQ-SAFE-006  Refuse to dial when foreground service liveness is stale.
 * @hazard HAZ-DIAL-001 Unintended emergency call.
 * @hazard HAZ-DIAL-002 Failed emergency call when a real event is in progress.
 *
 * See documents/technical-decisions.md (TD-007) and documents/risk-register.md.
 */

/** A target the dialler may call. Order in {@link Config.tiers} is the dialling order. */
export type Tier =
  | { readonly kind: 'contact'; readonly index: number; readonly number: string }
  | { readonly kind: 'public-emergency'; readonly fallbackNumber?: string };

/** The result of locale resolution. The dialler uses this only when reaching the public-emergency tier. */
export type Locale =
  | { readonly resolved: true; readonly publicEmergencyNumber: string }
  | { readonly resolved: false };

/** Configuration that does not change inside a single critical-event lifecycle. */
export type Config = {
  readonly cancelWindowMs: number;
  readonly perTierTimeoutMs: number;
  readonly tiers: readonly Tier[];
};

/** Mutable-ish world state, supplied per call. Time is an input, never read from a clock. */
export type Snapshot = {
  readonly now: number;
  readonly permissionGranted: boolean;
  readonly locale: Locale;
  readonly lastServiceHeartbeatAt: number;
  readonly maxServiceSilenceMs: number;
};

export type Context = {
  readonly config: Config;
  readonly snapshot: Snapshot;
};

/** Reasons a critical-event lifecycle reached its terminal state. */
export type DoneReason =
  | 'cancelled-by-user'
  | 'connected'
  | 'exhausted'
  | 'refused-no-eventid'
  | 'refused-no-tiers'
  | 'refused-permission'
  | 'refused-service-silent'
  | 'refused-locale-unknown';

export type State =
  | { readonly phase: 'idle' }
  | {
      readonly phase: 'cancelWindow';
      readonly eventId: string;
      readonly declaredAt: number;
    }
  | {
      readonly phase: 'dialling';
      readonly eventId: string;
      readonly tierIndex: number;
      readonly startedAt: number;
    }
  | { readonly phase: 'done'; readonly eventId?: string; readonly reason: DoneReason };

/** Inputs to the state machine. */
export type Event =
  | { readonly type: 'criticalEventDeclared'; readonly eventId: string; readonly at: number }
  | { readonly type: 'userCancel'; readonly at: number }
  | { readonly type: 'cancelWindowElapsed'; readonly at: number }
  | { readonly type: 'tierAnswered'; readonly at: number }
  | { readonly type: 'tierUnanswered'; readonly at: number }
  | { readonly type: 'tierTimeout'; readonly at: number }
  | { readonly type: 'permissionRevoked'; readonly at: number };

/**
 * Effects the state machine asks the caller to perform. Effects are data, never functions.
 * The caller (native dialler in production; the test runner under test) executes them.
 */
export type Effect =
  | {
      readonly kind: 'beginCancelWindow';
      readonly eventId: string;
      readonly durationMs: number;
    }
  | {
      readonly kind: 'startDial';
      readonly eventId: string;
      readonly tierIndex: number;
      readonly tier: Tier;
      readonly perTierTimeoutMs: number;
    }
  | {
      readonly kind: 'resolveDone';
      readonly eventId?: string;
      readonly reason: DoneReason;
    };

export type StepResult = {
  readonly state: State;
  readonly effects: readonly Effect[];
};
