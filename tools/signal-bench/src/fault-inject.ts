/**
 * Frame-stream fault injection. Pure functions; the caller supplies an Rng.
 *
 * Three knobs:
 *   - drop: with probability p, the frame is removed from the stream.
 *   - duplicate: with probability p, the frame is emitted twice.
 *   - crcCorrupt: with probability p, a single byte inside the payload is flipped.
 *     The decoder will then fail CRC verification (HAZ-LINK-002 coverage).
 *
 * The order of operations is fixed: drop first; if it survives, optionally duplicate; for
 * each surviving copy, optionally corrupt. This order matches how a real radio behaves
 * (fading drops a packet outright; duplication is rarer; bit-flips happen on whatever
 * survives) and keeps the report easy to reason about.
 */

import { HEADER_BYTES } from '@guardian/telemetry';
import type { Rng } from './rng';

export type InjectStats = {
  dropped: number;
  duplicated: number;
  crcCorrupted: number;
};

export type FaultProbabilities = {
  dropProb: number;
  duplicateProb: number;
  crcCorruptProb: number;
};

export function applyFaults(
  frame: Uint8Array,
  rng: Rng,
  probs: FaultProbabilities,
  stats: InjectStats,
): Uint8Array[] {
  if (rng() < probs.dropProb) {
    stats.dropped += 1;
    return [];
  }

  const copies: Uint8Array[] = [frame];
  if (rng() < probs.duplicateProb) {
    copies.push(frame);
    stats.duplicated += 1;
  }

  const out: Uint8Array[] = [];
  for (const c of copies) {
    if (rng() < probs.crcCorruptProb) {
      const mutated = corruptOneByte(c, rng);
      stats.crcCorrupted += 1;
      out.push(mutated);
    } else {
      out.push(c);
    }
  }
  return out;
}

function corruptOneByte(frame: Uint8Array, rng: Rng): Uint8Array {
  // Flip a byte inside the payload (after the header, before the CRC). For a frame with
  // an empty payload, flip a byte inside the header so the CRC check still fails.
  const total = frame.length;
  const payloadStart = HEADER_BYTES;
  const payloadEnd = total - 4; // CRC is the last 4 bytes
  const targetRange = payloadEnd - payloadStart;
  const out = new Uint8Array(frame);
  if (targetRange > 0) {
    const idx = payloadStart + Math.floor(rng() * targetRange);
    out[idx] = (out[idx]! ^ 0xff) & 0xff;
  } else {
    // No payload: flip the seq u16 instead.
    out[2] = (out[2]! ^ 0xff) & 0xff;
  }
  return out;
}

