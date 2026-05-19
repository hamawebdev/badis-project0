export {
  DEFAULT_BASELINE_CONFIG,
  type Baseline,
  type BaselineConfig,
  type BaselineDelta,
  type BaselineState,
} from './types';

export { deltaFrom, freeze, newBaselineState, observe, type FreezeResult } from './learner';
