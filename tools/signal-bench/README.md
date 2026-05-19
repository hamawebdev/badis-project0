# @guardian/signal-bench

Headless replay tool. Encodes a scenario into wire frames using `@guardian/telemetry`, optionally injects faults (drops, duplicates, CRC corruption), decodes the result, and emits a structured report.

This is the seed of the validation harness (ticket E2.3). It runs entirely offline in Node, with no native dependencies and no real radio.

## Status

**v0 — ticket E1.6.** Frame-level fault injection only. BLE-MTU fragmentation is owned by `modules/ble-link` (its loopback test target lives there) and is *not* in scope here. Algorithm-package integration (`packages/baseline`, `packages/arrhythmia`) is wired as a stub until Phase 2.

## CLI

```
guardian-signal-bench \
    --scenario tools/signal-bench/fixtures/example.bench.json \
    --out reports/example.report.json \
    [--seed 42]
```

The scenario file is JSON; see `fixtures/example.bench.json` for the schema. The report is JSON and includes:

- Number of frames encoded, dropped, duplicated, CRC-corrupted.
- Decode result counts by error kind.
- Number of samples successfully emitted vs. hard-rejected.
- Per-field plausibility counts (in_range vs out_of_range).

## Determinism

Fault injection is driven by a seeded LCG so a given scenario + seed produces the same report every run. The seed is included in the report.

## Programmatic API

```ts
import { replay, type BenchScenario, type BenchReport } from '@guardian/signal-bench';
```
