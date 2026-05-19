/**
 * Read documents/risk-register.md and harvest the universe of HAZ-* IDs declared there.
 * The risk register is the authoritative source; an ID referenced by source/tests but
 * not present here is a *dangling tag*.
 */

import { promises as fs } from 'node:fs';
import type { Registry } from './types';

const HAZ_ID_REGEX = /\bHAZ-[A-Z]{2,8}-\d{3,4}\b/g;

export async function loadRegistry(riskRegisterPath: string): Promise<Registry> {
  const text = await fs.readFile(riskRegisterPath, 'utf8');
  return registryFromText(text);
}

export function registryFromText(text: string): Registry {
  const knownHazards = new Set<string>();
  // Restrict harvest to lines that look like a hazard header (`### HAZ-...`) to avoid
  // picking up incidental mentions in prose that don't represent declared hazards.
  for (const line of text.split('\n')) {
    if (/^#{2,6}\s+HAZ-/.test(line.trim())) {
      const ids = line.match(HAZ_ID_REGEX) ?? [];
      for (const id of ids) knownHazards.add(id);
    }
  }
  return { knownHazards };
}
