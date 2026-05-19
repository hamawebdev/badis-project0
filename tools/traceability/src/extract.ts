/**
 * Tag extraction. Two recognised forms:
 *
 *   1. Source/JSDoc tag form:  // @req REQ-AAA-NNN   or   * @hazard HAZ-AAA-NNN
 *      Captures every comma- or whitespace-separated ID following the directive on the
 *      same line. Multiple tags on one line are allowed.
 *
 *   2. Test-description prefix:   it('REQ-AAA-NNN — text', …)   or
 *      describe('HAZ-AAA-NNN: text', …). Captures the first ID at the start of a
 *      string literal passed to it/describe/test/it.each.
 */

import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { isTestPath } from './scan';
import type { Tag, TagKind } from './types';

const ID_PATTERN = '[A-Z]{2,8}-\\d{3,4}';

// Directive form: `@req <ids>` or `@hazard <ids>` on a single line.
const DIRECTIVE_REGEX = new RegExp(`@(req|hazard)\\b([^\\n]*)`, 'gi');
const ID_REGEX = new RegExp(`(REQ|HAZ)-${ID_PATTERN}`, 'g');

// Test-description prefix: a string literal argument to it/describe/test that begins with
// a REQ-/HAZ- ID. We approximate this by detecting it("…ID…  on the same line.
const TEST_DESC_REGEX = new RegExp(
  `\\b(?:it|test|describe)(?:\\.each\\([^)]*\\))?\\(\\s*['\`"]\\s*((?:REQ|HAZ)-${ID_PATTERN})\\b`,
);

export async function extractFromFile(
  filePath: string,
  repoRoot: string,
): Promise<Tag[]> {
  const source = await fs.readFile(filePath, 'utf8');
  const rel = path.relative(repoRoot, filePath);
  const site = isTestPath(filePath) ? 'test' : 'source';
  return extractFromSource(source, rel, site);
}

export function extractFromSource(
  source: string,
  relativePath: string,
  site: 'source' | 'test',
): Tag[] {
  const tags: Tag[] = [];
  const lines = source.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const lineNumber = i + 1;

    // Directive matches first. A line can carry multiple directives in the unlikely case.
    const directiveMatches = [...line.matchAll(DIRECTIVE_REGEX)];
    for (const match of directiveMatches) {
      const kind = match[1]!.toLowerCase() === 'req' ? 'req' : 'hazard';
      const rest = match[2] ?? '';
      const ids = [...rest.matchAll(ID_REGEX)].map((m) => m[0]);
      for (const id of ids) {
        if (matchesKind(kind, id)) {
          tags.push({ kind, id, file: relativePath, line: lineNumber, site });
        }
      }
    }

    // Test-description prefix (test files only — we still allow this in source files in case
    // someone tags a vitest-style describe block in a non-test file, but it's rare).
    const tdMatch = line.match(TEST_DESC_REGEX);
    if (tdMatch) {
      const id = tdMatch[1]!;
      const kind: TagKind = id.startsWith('REQ-') ? 'req' : 'hazard';
      tags.push({ kind, id, file: relativePath, line: lineNumber, site });
    }
  }

  return tags;
}

function matchesKind(kind: TagKind, id: string): boolean {
  if (kind === 'req') return id.startsWith('REQ-');
  return id.startsWith('HAZ-');
}
