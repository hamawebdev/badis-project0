# @guardian/arrhythmia

Critical-event detection for Guardian AI. Pure functions; no I/O; no platform imports.

## Status

**v0 — MVP rule-based detector.** No model file, no inference runtime. Detects a critical
event when *any* of these rules is violated continuously for `persistenceMs`:

- HR > `hrUpperAbs` (default 180)
- HR < `hrLowerAbs` (default 35)
- SpO₂ < `spo2LowerAbs` (default 90)
- |HR − baseline.hrMean| > `hrBaselineDelta` (default 25 bpm) *(only when a baseline is provided)*

This is **not** the regulated detector. Ticket E2.2 replaces it with the classifier
described in [`documents/algorithm-research-plan.md`](../../documents/algorithm-research-plan.md)
§8 — trained against a locked reference dataset under a pre-registered protocol.

The point of shipping v0 is to **close the MVP loop end-to-end** (BLE → live → detection →
cancel window → dial) without blocking on the model-training work. The clinical thresholds
above are placeholders chosen for credibility, not for clinical validity.

## Surface

```ts
import {
  newDetectorState,
  observe,
  DEFAULT_DETECTOR_CONFIG,
  type DetectorConfig,
  type DetectorState,
  type Detection,
  type DetectionKind,
} from '@guardian/arrhythmia';
```

`observe(state, sample, baseline | null, nowMs) → { state, detection? }` — pure transition.
When a rule's continuous-violation duration exceeds `persistenceMs`, the call returns a
`Detection` and resets that rule's violation tracker so subsequent samples don't keep
firing.

## What v0 does *not* do

- AFib / brady / tachy / PVC classification per the regulated indication set.
- Hysteresis on recovery — the rule's tracker resets on any in-range sample (intentional
  for MVP simplicity).
- Motion gating — out of scope for v0; in scope for E2.2.
- Confidence scoring.
