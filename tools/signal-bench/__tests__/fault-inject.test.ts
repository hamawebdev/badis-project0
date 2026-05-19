import { FIELD_IDS, encodeFrame } from '@guardian/telemetry';
import { applyFaults, type InjectStats } from '../src/fault-inject';
import { mulberry32 } from '../src/rng';

function makeFrame(): Uint8Array {
  return encodeFrame({
    seq: 1,
    deviceTsMs: 1000,
    fields: [{ fieldId: FIELD_IDS.HR, raw: 70 }],
  });
}

function freshStats(): InjectStats {
  return { dropped: 0, duplicated: 0, crcCorrupted: 0 };
}

describe('applyFaults', () => {
  it('with zero probabilities, returns the input unchanged', () => {
    const frame = makeFrame();
    const stats = freshStats();
    const out = applyFaults(frame, mulberry32(1), { dropProb: 0, duplicateProb: 0, crcCorruptProb: 0 }, stats);
    expect(out).toEqual([frame]);
    expect(stats).toEqual({ dropped: 0, duplicated: 0, crcCorrupted: 0 });
  });

  it('with dropProb=1, drops every frame', () => {
    const stats = freshStats();
    const out = applyFaults(makeFrame(), mulberry32(2), { dropProb: 1, duplicateProb: 0, crcCorruptProb: 0 }, stats);
    expect(out).toEqual([]);
    expect(stats.dropped).toBe(1);
  });

  it('with duplicateProb=1, returns two copies', () => {
    const stats = freshStats();
    const out = applyFaults(makeFrame(), mulberry32(3), { dropProb: 0, duplicateProb: 1, crcCorruptProb: 0 }, stats);
    expect(out).toHaveLength(2);
    expect(stats.duplicated).toBe(1);
  });

  it('with crcCorruptProb=1, mutates a byte and the result no longer matches the original', () => {
    const original = makeFrame();
    const stats = freshStats();
    const out = applyFaults(original, mulberry32(4), { dropProb: 0, duplicateProb: 0, crcCorruptProb: 1 }, stats);
    expect(out).toHaveLength(1);
    expect(out[0]).not.toEqual(original);
    expect(stats.crcCorrupted).toBe(1);
  });

  it('is deterministic across runs with the same seed', () => {
    const probs = { dropProb: 0.3, duplicateProb: 0.2, crcCorruptProb: 0.1 };
    const a = applyFaults(makeFrame(), mulberry32(42), probs, freshStats());
    const b = applyFaults(makeFrame(), mulberry32(42), probs, freshStats());
    expect(a).toEqual(b);
  });
});
