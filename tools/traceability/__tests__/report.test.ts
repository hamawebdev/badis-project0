import { registryFromText } from '../src/registry';
import { buildReport, renderMarkdown } from '../src/report';
import type { Tag } from '../src/types';

const REGISTRY = registryFromText(`
# Risk Register

### HAZ-DIAL-001 — Unintended emergency call
some prose mentioning HAZ-OTHER-999 that should NOT be harvested.

### HAZ-DIAL-002 — Failed call
`);

const TAGS: Tag[] = [
  { kind: 'req', id: 'REQ-SAFE-001', file: 'packages/safety/src/state-machine.ts', line: 10, site: 'source' },
  { kind: 'req', id: 'REQ-SAFE-001', file: 'packages/safety/__tests__/state-machine.test.ts', line: 20, site: 'test' },
  { kind: 'hazard', id: 'HAZ-DIAL-001', file: 'packages/safety/src/state-machine.ts', line: 12, site: 'source' },
  { kind: 'hazard', id: 'HAZ-DIAL-001', file: 'packages/safety/__tests__/state-machine.test.ts', line: 25, site: 'test' },
  // Dangling hazard tag (referenced but not in the registry):
  { kind: 'hazard', id: 'HAZ-GHOST-099', file: 'packages/whatever/src/x.ts', line: 1, site: 'source' },
];

describe('registryFromText', () => {
  it('harvests only IDs from hazard headers, not from prose', () => {
    expect([...REGISTRY.knownHazards]).toEqual(['HAZ-DIAL-001', 'HAZ-DIAL-002']);
  });
});

describe('buildReport', () => {
  const report = buildReport(TAGS, REGISTRY);

  it('detects dangling hazard tags', () => {
    expect(report.danglingHazardTags.map((t) => t.id)).toEqual(['HAZ-GHOST-099']);
  });

  it('reports HAZ-DIAL-002 as untested (no tag points at it)', () => {
    expect(report.hazardsWithoutTests).toContain('HAZ-DIAL-002');
  });

  it('does not flag HAZ-DIAL-001 as untested (covered by a test-site tag)', () => {
    expect(report.hazardsWithoutTests).not.toContain('HAZ-DIAL-001');
  });

  it('lists all distinct REQ IDs seen', () => {
    expect([...report.requirementsSeen]).toEqual(['REQ-SAFE-001']);
  });
});

describe('renderMarkdown', () => {
  it('emits a non-empty dangling-tags section only when dangling tags exist', () => {
    const md = renderMarkdown(buildReport(TAGS, REGISTRY), '2026-05-18T00:00:00Z');
    expect(md).toContain('Dangling tags');
    expect(md).toContain('HAZ-GHOST-099');
  });

  it('omits the dangling-tags section when there are no dangling tags', () => {
    const clean = TAGS.filter((t) => t.id !== 'HAZ-GHOST-099');
    const md = renderMarkdown(buildReport(clean, REGISTRY), '2026-05-18T00:00:00Z');
    expect(md).not.toContain('Dangling tags');
  });

  it('renders both the Requirements and Hazards sections', () => {
    const md = renderMarkdown(buildReport(TAGS, REGISTRY), '2026-05-18T00:00:00Z');
    expect(md).toContain('## Requirements (REQ-*)');
    expect(md).toContain('## Hazards (HAZ-*)');
  });
});
