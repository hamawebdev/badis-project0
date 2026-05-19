export { encodeStep } from './encode-step';
export { applyFaults, type FaultProbabilities, type InjectStats } from './fault-inject';
export { mulberry32, type Rng } from './rng';
export { replay } from './replay';
export type {
  BenchFaults,
  BenchReport,
  BenchScenario,
  BenchStep,
  DecodeErrorCounts,
  PerFieldPlausibility,
  PlausibilityCounts,
} from './types';
