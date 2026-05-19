export type TagKind = 'req' | 'hazard';

export type TagSite = 'source' | 'test';

export type Tag = {
  readonly kind: TagKind;
  readonly id: string;            // e.g. 'REQ-SAFE-014' or 'HAZ-DIAL-001'
  readonly file: string;          // relative to repo root
  readonly line: number;          // 1-based
  readonly site: TagSite;         // best-effort: tests live under __tests__ or end in .test.ts
};

export type Registry = {
  /** All HAZ-* IDs discovered in the risk register. The "universe of known hazards". */
  readonly knownHazards: ReadonlySet<string>;
};

export type Report = {
  readonly tags: ReadonlyArray<Tag>;
  readonly knownHazards: ReadonlySet<string>;
  readonly danglingHazardTags: ReadonlyArray<Tag>;
  readonly hazardsWithoutTests: ReadonlyArray<string>;
  /** All distinct REQ-* IDs seen in source. The requirements doc doesn't exist yet, so we
   *  cannot detect *dangling* REQ tags. We can detect REQ IDs that have no tagged test. */
  readonly requirementsSeen: ReadonlySet<string>;
  readonly requirementsWithoutTests: ReadonlyArray<string>;
};
