/**
 * Scenario format for serializable input sequences.
 *
 * A Scenario is a JSON record that names an input sequence and its expected outcome.
 * It is the seed for the future differential test corpus (ticket E2.4-diff, TD-007),
 * which feeds the same scenarios through the TS reference state machine in this package
 * and the native authoritative state machine in modules/emergency-dialler and asserts
 * behavioural equivalence.
 *
 * Constraints:
 * - Scenarios are pure JSON. No functions, no symbols, no Dates. This is so the same file
 *   can be read by a Kotlin test harness without bespoke deserialisation.
 * - A scenario asserts (a) the final state's phase + reason and (b) the sequence of effect
 *   kinds. It deliberately does *not* assert the full effect payloads — that level of
 *   coupling is the differential test's job once the native implementation exists.
 *
 * @req REQ-SAFE-007  Behavioural specification is serializable and language-independent.
 */

import { initialState, run } from './state-machine';
import type { Config, Effect, Event, Snapshot, State } from './types';

export type Scenario = {
  readonly name: string;
  readonly description: string;
  readonly config: Config;
  readonly snapshot: Snapshot;
  readonly events: ReadonlyArray<Event>;
  readonly expected: {
    readonly finalPhase: State['phase'];
    readonly finalReason?: NonNullable<Extract<State, { phase: 'done' }>['reason']>;
    readonly effectKinds: ReadonlyArray<Effect['kind']>;
  };
};

export type ScenarioOutcome = {
  readonly scenario: Scenario;
  readonly ok: boolean;
  readonly failures: ReadonlyArray<string>;
  readonly finalState: State;
  readonly effects: ReadonlyArray<Effect>;
};

/** Run a scenario against the reference state machine and check it against its expectations. */
export function runScenario(scenario: Scenario): ScenarioOutcome {
  const ctx = { config: scenario.config, snapshot: scenario.snapshot };
  const { state, effects } = run(scenario.events, ctx, initialState);

  const failures: string[] = [];

  if (state.phase !== scenario.expected.finalPhase) {
    failures.push(
      `expected final phase '${scenario.expected.finalPhase}', got '${state.phase}'`,
    );
  }
  if (scenario.expected.finalReason !== undefined) {
    const actualReason = state.phase === 'done' ? state.reason : undefined;
    if (actualReason !== scenario.expected.finalReason) {
      failures.push(
        `expected final reason '${scenario.expected.finalReason}', got '${actualReason ?? '(none)'}'`,
      );
    }
  }

  const actualKinds = effects.map((e) => e.kind);
  if (!arraysEqual(actualKinds, scenario.expected.effectKinds)) {
    failures.push(
      `expected effect kinds [${scenario.expected.effectKinds.join(', ')}], got [${actualKinds.join(', ')}]`,
    );
  }

  return {
    scenario,
    ok: failures.length === 0,
    failures,
    finalState: state,
    effects,
  };
}

function arraysEqual<T>(a: ReadonlyArray<T>, b: ReadonlyArray<T>): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
