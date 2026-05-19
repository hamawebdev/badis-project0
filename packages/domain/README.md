# @guardian/domain

Vital-signs types, unit constants, plausibility classifiers, and Zod validators for Guardian AI.

This package is the single source of truth for what a `Sample` contains and what counts as valid. Bound to `documents/data-dictionary.md` field-by-field. No I/O. No platform imports.

## Surface

```ts
import {
  // Field-level types
  Ecg, HeartRate, Hrv, Spo2, QrsWidth, PoincareSd1, PoincareSd2,
  ApproxEntropy, MotionActivity,
  // Composite types
  Sample, LinkQuality, BaselineDelta,
  // Validation
  validateSample,            // Zod parse; throws on hard-reject violation
  isValidSample,             // type-guard form
  tagPlausibility,           // 'in_range' | 'out_of_range' per field
  // Reference data
  UNITS, PLAUSIBILITY_RANGES, HARD_REJECT_RANGES,
} from '@guardian/domain';
```

## What this package does *not* do

- Decode wire frames — that's `@guardian/telemetry`.
- Learn baselines or detect arrhythmias — those are `@guardian/baseline`, `@guardian/arrhythmia`.
- Reach the network or the file system.

## Status

**v0 — ticket E1.3.** Fields F01–F09 from `documents/data-dictionary.md` are typed and validated. The composite `Sample` schema treats every measurement as optional because the production wire frame can emit ECG and derived-metric frames at different cadences.
