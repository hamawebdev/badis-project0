#!/usr/bin/env node
/**
 * guardian-signal-bench CLI. See README for usage.
 *
 * Exit codes:
 *   0 — success
 *   1 — bad invocation / I/O failure
 */

import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { replay } from './replay';
import type { BenchScenario } from './types';

type CliArgs = {
  readonly scenarioPath: string;
  readonly outPath: string;
  readonly seedOverride?: number;
};

function parseArgs(argv: string[]): CliArgs | string {
  const args: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (!a.startsWith('--')) return `unexpected positional argument: ${a}`;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) return `missing value for --${key}`;
    args[key] = next;
    i += 1;
  }
  if (!args.scenario) return 'missing --scenario';
  if (!args.out) return 'missing --out';
  const seedOverride = args.seed === undefined ? undefined : Number.parseInt(args.seed, 10);
  if (seedOverride !== undefined && Number.isNaN(seedOverride)) return '--seed must be an integer';
  return {
    scenarioPath: String(args.scenario),
    outPath: String(args.out),
    seedOverride,
  };
}

async function main(argv: string[]): Promise<number> {
  const parsed = parseArgs(argv);
  if (typeof parsed === 'string') {
    process.stderr.write(`guardian-signal-bench: ${parsed}\n`);
    return 1;
  }

  const scenarioAbs = path.resolve(parsed.scenarioPath);
  const outAbs = path.resolve(parsed.outPath);

  const raw = await fs.readFile(scenarioAbs, 'utf8');
  const scenario = JSON.parse(raw) as BenchScenario;
  const effective: BenchScenario =
    parsed.seedOverride !== undefined
      ? { ...scenario, faults: { ...(scenario.faults ?? {}), seed: parsed.seedOverride } }
      : scenario;

  const report = replay(effective);

  await fs.mkdir(path.dirname(outAbs), { recursive: true });
  await fs.writeFile(outAbs, JSON.stringify(report, null, 2), 'utf8');

  process.stdout.write(
    `guardian-signal-bench: ${report.scenario} → ${parsed.outPath} ` +
      `(seed=${report.seed}, framesEncoded=${report.framesEncoded}, ` +
      `decodeOk=${report.decodeOk}, samplesEmitted=${report.samplesEmitted}).\n`,
  );
  return 0;
}

main(process.argv.slice(2))
  .then((code) => process.exit(code))
  .catch((err) => {
    process.stderr.write(
      `guardian-signal-bench: ${err instanceof Error ? err.message : String(err)}\n`,
    );
    process.exit(1);
  });
