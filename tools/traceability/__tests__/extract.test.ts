import { extractFromSource } from '../src/extract';

describe('extractFromSource', () => {
  it('extracts a single @req tag', () => {
    const tags = extractFromSource('// @req REQ-SAFE-014\nconst x = 1;', 'a.ts', 'source');
    expect(tags).toEqual([
      { kind: 'req', id: 'REQ-SAFE-014', file: 'a.ts', line: 1, site: 'source' },
    ]);
  });

  it('extracts a single @hazard tag', () => {
    const tags = extractFromSource(' * @hazard HAZ-DIAL-001', 'a.ts', 'source');
    expect(tags).toEqual([
      { kind: 'hazard', id: 'HAZ-DIAL-001', file: 'a.ts', line: 1, site: 'source' },
    ]);
  });

  it('extracts multiple IDs on a single tag line', () => {
    const tags = extractFromSource(' * @req REQ-SAFE-001, REQ-SAFE-002 REQ-SAFE-003', 'a.ts', 'source');
    expect(tags.map((t) => t.id)).toEqual(['REQ-SAFE-001', 'REQ-SAFE-002', 'REQ-SAFE-003']);
  });

  it('extracts both @req and @hazard from a JSDoc block', () => {
    const src = `/**
 * Some function.
 *
 * @req REQ-SAFE-014
 * @hazard HAZ-DIAL-001
 */
function f() {}`;
    const tags = extractFromSource(src, 'a.ts', 'source');
    expect(tags.map((t) => t.id)).toEqual(['REQ-SAFE-014', 'HAZ-DIAL-001']);
  });

  it('ignores @req/@hazard on the wrong kind (mismatched ID prefix)', () => {
    // @req HAZ-FOO-001 should not produce a 'req' tag.
    const tags = extractFromSource('// @req HAZ-DIAL-001\n// @hazard REQ-SAFE-014', 'a.ts', 'source');
    expect(tags).toEqual([]);
  });

  it('extracts test-description prefix from it(...)', () => {
    const src = `describe('x', () => {
  it('REQ-SAFE-014 — dialler refuses when …', () => {});
});`;
    const tags = extractFromSource(src, 'a.test.ts', 'test');
    expect(tags).toEqual([
      { kind: 'req', id: 'REQ-SAFE-014', file: 'a.test.ts', line: 2, site: 'test' },
    ]);
  });

  it('extracts test-description prefix from it.each', () => {
    const src = `it.each([1,2])('HAZ-DIAL-001 — %s', (n) => {});`;
    const tags = extractFromSource(src, 'a.test.ts', 'test');
    expect(tags.map((t) => t.id)).toEqual(['HAZ-DIAL-001']);
  });

  it('returns empty for source with no tags', () => {
    expect(extractFromSource('const x = 1;', 'a.ts', 'source')).toEqual([]);
  });

  it('records the correct 1-based line number', () => {
    const src = `\n\n\n// @req REQ-SAFE-014`;
    const tags = extractFromSource(src, 'a.ts', 'source');
    expect(tags[0]!.line).toBe(4);
  });
});
