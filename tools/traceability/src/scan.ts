/**
 * File-discovery helpers. Walks one or more directories under a repo root and yields
 * absolute paths of TypeScript files (excluding dist, node_modules, .git).
 */

import { promises as fs } from 'node:fs';
import * as path from 'node:path';

const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.expo', '.maestro', 'coverage']);

export async function scan(repoRoot: string, scanDirs: ReadonlyArray<string>): Promise<string[]> {
  const out: string[] = [];
  for (const rel of scanDirs) {
    const root = path.resolve(repoRoot, rel);
    if (!(await exists(root))) continue;
    await walk(root, out);
  }
  return out;
}

async function walk(dir: string, out: string[]): Promise<void> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(full, out);
    } else if (entry.isFile() && (full.endsWith('.ts') || full.endsWith('.tsx'))) {
      out.push(full);
    }
  }
}

async function exists(p: string): Promise<boolean> {
  try {
    await fs.stat(p);
    return true;
  } catch {
    return false;
  }
}

export function isTestPath(filePath: string): boolean {
  return (
    filePath.includes(`${path.sep}__tests__${path.sep}`) ||
    filePath.endsWith('.test.ts') ||
    filePath.endsWith('.test.tsx') ||
    filePath.endsWith('.spec.ts') ||
    filePath.endsWith('.spec.tsx')
  );
}
