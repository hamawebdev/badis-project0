# @guardian/traceability

CLI tool that scans source for `@req` and `@hazard` tags, cross-references with `documents/risk-register.md`, and emits `documents/traceability-matrix.md`.

Required by `documents/engineering-rules.md` §2 (source tags, test tags) and §7 (CI gates).

## Status

**v0 — ticket E1.9.** Skeleton implementation: discovery, extraction, dangling-tag detection, markdown report emission. Coverage thresholds and full requirements-doc cross-reference are stubs that grow as `packages/*` get requirement IDs.

## Surface

```
guardian-traceability \
    --root <repo-root> \
    --scan packages,tools \
    --hazards documents/risk-register.md \
    --out documents/traceability-matrix.md \
    [--check]
```

- `--scan` is a comma-separated list of directories under `--root` to walk.
- `--hazards` points at the file from which `HAZ-AAA-NNN` IDs are harvested as the "universe of known hazards". A tag referencing an ID outside this universe is *dangling*.
- `--out` is where the report is written.
- `--check` makes the tool exit non-zero if any dangling tag is found or if any known hazard ID is referenced by zero tagged tests in the scanned tree. Use this in CI.

When run without `--check`, the tool always writes the report and exits 0 unless an I/O error occurs.

## What this tool does *not* do

- Read the requirements file (it doesn't exist yet — once it does, this tool grows a `--requirements` flag).
- Enforce per-workspace coverage thresholds — that's the Jest coverage reporter's job.
- Run any code from the scanned tree. It only reads source bytes.

## Programmatic API

```ts
import { scan, extract, buildReport, type Tag, type Report } from '@guardian/traceability';
```

## Output format

`traceability-matrix.md` has two sections:

1. **Requirements (REQ-*).** For each ID seen: source declarations and tests that tag it.
2. **Hazards (HAZ-*).** For each ID listed in the risk register: source declarations and tests that mitigate / verify it. Hazards with zero tagged tests are surfaced under a "Hazards lacking verifying tests" subsection.

A dangling-tags section appears only when dangling tags exist.
