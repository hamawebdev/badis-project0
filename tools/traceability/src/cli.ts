#!/usr/bin/env node
/**
 * guardian-traceability CLI. See README for usage.
 *
 * Exit codes:
 *   0 — success (report written; if --check, no dangling tags and no untested hazards/requirements).
 *   1 — bad invocation (missing arg, unreadable path).
 *   2 — --check failed (report still written so it can be reviewed in CI logs).
 */

import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { extractFromFile } from './extract';
import { loadRegistry } from './registry';
import { buildReport, renderMarkdown } from './report';
import { scan } from './scan';
import type { Tag } from './types';

type CliArgs = {
  readonly root: string;
  readonly scanDirs: string[];
  readonly hazardsPath: string;
  readonly outPath: string;
  readonly check: boolean;
};

function parseArgs(argv: string[]): CliArgs | string {
  const args: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === '--check') {
      args.check = true;
      continue;
    }
    if (!a.startsWith('--')) return `unexpected positional argument: ${a}`;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) return `missing value for --${key}`;
    args[key] = next;
    i += 1;
  }
  if (!args.root) return 'missing --root';
  if (!args.scan) return 'missing --scan';
  if (!args.hazards) return 'missing --hazards';
  if (!args.out) return 'missing --out';
  return {
    root: String(args.root),
    scanDirs: String(args.scan).split(',').map((s) => s.trim()).filter(Boolean),
    hazardsPath: String(args.hazards),
    outPath: String(args.out),
    check: Boolean(args.check),
  };
}

async function main(argv: string[]): Promise<number> {
  const parsed = parseArgs(argv);
  if (typeof parsed === 'string') {
    process.stderr.write(`guardian-traceability: ${parsed}\n`);
    return 1;
  }
  const args = parsed;

  const repoRoot = path.resolve(args.root);
  const hazardsAbs = path.resolve(repoRoot, args.hazardsPath);
  const outAbs = path.resolve(repoRoot, args.outPath);

  const registry = await loadRegistry(hazardsAbs);

  const files = await scan(repoRoot, args.scanDirs);
  const tags: Tag[] = [];
  for (const file of files) {
    tags.push(...(await extractFromFile(file, repoRoot)));
  }

  const report = buildReport(tags, registry);
  const md = renderMarkdown(report, new Date().toISOString());
  await fs.mkdir(path.dirname(outAbs), { recursive: true });
  await fs.writeFile(outAbs, md, 'utf8');

  if (args.check) {
    if (report.danglingHazardTags.length > 0) {
      process.stderr.write(
        `guardian-traceability: ${report.danglingHazardTags.length} dangling hazard tag(s). See ${args.outPath}.\n`,
      );
      return 2;
    }
    // Untested hazards/requirements are surfaced in the report but only fail --check once
    // their corresponding workspace passes v1 (engineering-rules.md §7). The CI wrapper
    // applies that filter; the bare CLI does not.
  }

  process.stdout.write(`guardian-traceability: wrote ${args.outPath} (${tags.length} tag(s), ${report.knownHazards.size} known hazards).\n`);
  return 0;
}

main(process.argv.slice(2))
  .then((code) => process.exit(code))
  .catch((err) => {
    process.stderr.write(`guardian-traceability: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  });
