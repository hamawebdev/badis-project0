/**
 * Scenario-corpus test. Loads every JSON file under packages/safety/scenarios and runs it
 * through the reference state machine, asserting it matches its declared expectations.
 *
 * Once the native dialler exists, a sibling Kotlin test runs the same JSON files and the
 * two outcomes are diffed (ticket E2.4-diff, TD-007).
 *
 * @req REQ-SAFE-007  Behavioural specification is serializable and language-independent.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { runScenario, type Scenario } from '../src/scenario';

const SCENARIOS_DIR = path.resolve(__dirname, '..', 'scenarios');

function loadScenarios(): { name: string; scenario: Scenario }[] {
  const files = fs
    .readdirSync(SCENARIOS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();
  return files.map((f) => {
    const raw = fs.readFileSync(path.join(SCENARIOS_DIR, f), 'utf8');
    const scenario = JSON.parse(raw) as Scenario;
    return { name: f, scenario };
  });
}

describe('scenario corpus', () => {
  const scenarios = loadScenarios();

  it('REQ-SAFE-007 — corpus is non-empty', () => {
    expect(scenarios.length).toBeGreaterThan(0);
  });

  it.each(scenarios)('REQ-SAFE-007 — $name matches its expected outcome', ({ scenario }) => {
    const outcome = runScenario(scenario);
    if (!outcome.ok) {
      throw new Error(
        `scenario '${scenario.name}' failed:\n  - ${outcome.failures.join('\n  - ')}`,
      );
    }
    expect(outcome.ok).toBe(true);
  });
});
