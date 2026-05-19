/**
 * Safety runtime — the bridge between live events (detections, user input, timers) and
 * the pure-TS @guardian/safety state machine.
 *
 * Responsibilities:
 *  - Turn real time into Events the state machine consumes.
 *  - Execute Effects the state machine emits (begin cancel window timer; start dial; resolve).
 *  - Surface the current critical-event lifecycle to the UI via a Zustand store.
 *  - Honour the user's opt-out toggle (skip declaring critical events when opted out).
 *
 * Replacement plan: ticket E2.4 moves all of this into the in-house native dialler. The
 * pure-TS state machine in @guardian/safety stays as the spec; the runtime is a JS-side
 * driver for the MVP.
 *
 * @req REQ-SAFE-001..006
 * @hazard HAZ-DIAL-001, HAZ-DIAL-002, HAZ-UX-001
 */

import { create } from 'zustand';

import type { Detection } from '@guardian/arrhythmia';
import {
  initialState as safetyInitial,
  step as safetyStep,
  type Config as SafetyConfig,
  type Context as SafetyContext,
  type Effect as SafetyEffect,
  type Locale,
  type State as SafetyState,
  type Tier,
} from '@guardian/safety';

import { dialTier } from './dialler';
import { useContactsStore } from './contacts-store';

const CANCEL_WINDOW_MS = 15_000;
const PER_TIER_TIMEOUT_MS = 30_000;
const SERVICE_MAX_SILENCE_MS = 12_000;

export type SafetyRuntimeState = {
  readonly state: SafetyState;
  readonly currentTrigger: Detection | null;
  /** Wall-clock the cancel window opened at, for UI countdown. */
  readonly cancelWindowOpenedAt: number | null;
  readonly cancelWindowMs: number;

  readonly declareCritical: (detection: Detection) => void;
  readonly userCancel: () => void;
  readonly notifyServiceHeartbeat: () => void;
};

let cancelWindowTimer: ReturnType<typeof setTimeout> | null = null;
let tierTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
let lastServiceHeartbeatAt = Date.now();

function clearTimers(): void {
  if (cancelWindowTimer !== null) {
    clearTimeout(cancelWindowTimer);
    cancelWindowTimer = null;
  }
  if (tierTimeoutTimer !== null) {
    clearTimeout(tierTimeoutTimer);
    tierTimeoutTimer = null;
  }
}

function buildTiers(): Tier[] {
  // MVP: dial pre-configured personal contacts only (no public-emergency tier).
  const contacts = useContactsStore.getState().contacts;
  return contacts.map((c, i) => ({ kind: 'contact' as const, index: i, number: c.number }));
}

function buildLocale(): Locale {
  // MVP: locale fail-closed for the public-emergency tier means we simply don't include
  // a public-emergency tier in the MVP (see buildTiers). Locale is reported unresolved
  // for safety; if someone adds a public-emergency tier later, it will refuse to dial.
  return { resolved: false };
}

function buildContext(): SafetyContext {
  const config: SafetyConfig = {
    cancelWindowMs: CANCEL_WINDOW_MS,
    perTierTimeoutMs: PER_TIER_TIMEOUT_MS,
    tiers: buildTiers(),
  };
  return {
    config,
    snapshot: {
      now: Date.now(),
      permissionGranted: true,
      locale: buildLocale(),
      lastServiceHeartbeatAt,
      maxServiceSilenceMs: SERVICE_MAX_SILENCE_MS,
    },
  };
}

export const useSafetyRuntime = create<SafetyRuntimeState>((set, get) => ({
  state: safetyInitial,
  currentTrigger: null,
  cancelWindowOpenedAt: null,
  cancelWindowMs: CANCEL_WINDOW_MS,

  declareCritical: (detection) => {
    // Respect the user's opt-out toggle.
    if (useContactsStore.getState().optOut) return;
    // Ignore if a lifecycle is already in progress.
    const s = get().state;
    if (s.phase !== 'idle' && s.phase !== 'done') return;

    const eventId = `evt_${detection.ts}_${detection.kind}`;
    const ctx = buildContext();
    const result = safetyStep(get().state, {
      type: 'criticalEventDeclared',
      eventId,
      at: detection.ts,
    }, ctx);
    set({
      state: result.state,
      currentTrigger: detection,
      cancelWindowOpenedAt: result.state.phase === 'cancelWindow' ? Date.now() : null,
    });
    applyEffects(result.effects);
  },

  userCancel: () => {
    const ctx = buildContext();
    const result = safetyStep(get().state, { type: 'userCancel', at: Date.now() }, ctx);
    set({
      state: result.state,
      cancelWindowOpenedAt: null,
    });
    applyEffects(result.effects);
  },

  notifyServiceHeartbeat: () => {
    lastServiceHeartbeatAt = Date.now();
  },
}));

function applyEffects(effects: ReadonlyArray<SafetyEffect>): void {
  for (const eff of effects) {
    switch (eff.kind) {
      case 'beginCancelWindow':
        clearTimers();
        cancelWindowTimer = setTimeout(() => {
          cancelWindowTimer = null;
          const ctx = buildContext();
          const r = safetyStep(
            useSafetyRuntime.getState().state,
            { type: 'cancelWindowElapsed', at: Date.now() },
            ctx,
          );
          useSafetyRuntime.setState({ state: r.state, cancelWindowOpenedAt: null });
          applyEffects(r.effects);
        }, eff.durationMs);
        break;

      case 'startDial':
        void dialTier(eff.tier).then((res) => {
          if (!res.ok) {
            // Treat a dial-launch failure as an unanswered tier; the state machine
            // advances to the next tier.
            const ctx = buildContext();
            const r = safetyStep(
              useSafetyRuntime.getState().state,
              { type: 'tierUnanswered', at: Date.now() },
              ctx,
            );
            useSafetyRuntime.setState({ state: r.state });
            applyEffects(r.effects);
          } else {
            // For MVP, we treat the OS-level call request as the lifecycle endpoint.
            // The user is in a phone call; further telephony state is OS-owned.
            const ctx = buildContext();
            const r = safetyStep(
              useSafetyRuntime.getState().state,
              { type: 'tierAnswered', at: Date.now() },
              ctx,
            );
            useSafetyRuntime.setState({ state: r.state });
            applyEffects(r.effects);
          }
        });

        // Also arm a per-tier timeout, in case the dial-launch promise never resolves.
        if (tierTimeoutTimer !== null) clearTimeout(tierTimeoutTimer);
        tierTimeoutTimer = setTimeout(() => {
          tierTimeoutTimer = null;
          const ctx = buildContext();
          const r = safetyStep(
            useSafetyRuntime.getState().state,
            { type: 'tierTimeout', at: Date.now() },
            ctx,
          );
          useSafetyRuntime.setState({ state: r.state });
          applyEffects(r.effects);
        }, eff.perTierTimeoutMs);
        break;

      case 'resolveDone':
        clearTimers();
        break;
    }
  }
}
