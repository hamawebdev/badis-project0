# @guardian/baseline

Personal cardiac-baseline learning. Pure functions over a window of `Sample`s.

This package is the sketch that locks the **shape** of the baseline API; the *numbers* (window length, motion thresholds, confidence model) are explicitly deferred to ticket **E2.1** (`packages/baseline` v1) and the protocol in `documents/algorithm-research-plan.md` §7.

## Status

**v0 sketch — ticket E1.12 follow-on, not yet E2.1.**

What v0 delivers:
- Types: `Baseline`, `BaselineDelta`, `BaselineConfig`, `BaselineState`.
- Pure rolling-window means (motion-gated) for HR, HRV, SD1, SD2.
- A "confidence" placeholder derived from samplesUsed and motion-gated coverage.
- A `deltaFrom(baseline, sample)` helper.
- Tests covering: empty-window edge case, motion gating, exact means, deterministic outputs.

What v0 does *not* deliver:
- The clinically-locked calibration duration / sample count.
- The clinically-locked motion-class thresholds.
- Recalibration triggers (only the *shape* of when to recalibrate is sketched).
- Baseline-corruption detection (HAZ-BASE-001 mitigation comes in v1).

## Surface

```ts
import {
  // Types
  type Baseline, type BaselineDelta, type BaselineConfig, type BaselineState,
  // Functions
  newBaselineState, observe, freeze, deltaFrom, DEFAULT_BASELINE_CONFIG,
} from '@guardian/baseline';
```

## Mental model

A `BaselineState` is the *in-progress* accumulator: it grows as `Sample`s arrive. When the
configured calibration criteria are met, `freeze(state)` produces a `Baseline` — the
immutable, on-device record against which subsequent `Sample`s are compared via
`deltaFrom(baseline, sample) → BaselineDelta`.

The accumulator and the freeze step are deliberately split: the accumulator can be
inspected at any time (for UI progress indicators), and the freeze step is the one that
records the moment a baseline becomes authoritative.
