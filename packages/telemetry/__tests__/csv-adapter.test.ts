/**
 * Tests for the prototype CSV adapter.
 */

import { CsvLineAccumulator, csvLineToSample } from '../src';
import type { LinkQuality } from '@guardian/domain';

const LQ: LinkQuality = { droppedFrames: 0, crcFailures: 0, lastPacketAgeMs: 0 };

describe('csvLineToSample', () => {
  it('parses a well-formed 9-column line and converts QRS s → ms', () => {
    // QRS = 0.090 s → 90 ms after the ×1000 conversion.
    const r = csvLineToSample('0.4,72,45,98,0.090,22,65,1.0,20', 1234, LQ);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sample.ecg).toBeCloseTo(0.4);
    expect(r.sample.hr).toBe(72);
    expect(r.sample.hrv).toBe(45);
    expect(r.sample.spo2).toBe(98);
    expect(r.sample.qrs).toBeCloseTo(90);
    expect(r.sample.sd1).toBe(22);
    expect(r.sample.sd2).toBe(65);
    expect(r.sample.apEn).toBeCloseTo(1.0);
    expect(r.sample.motion).toBe(20);
    expect(r.sample.ts).toBe(1234);
    expect(r.sample.provenance).toBe('prototype');
  });

  it('rejects a line with the wrong number of columns', () => {
    const r = csvLineToSample('70,45,98', 0, LQ);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error.kind).toBe('wrong-column-count');
  });

  it('rejects a line with a non-numeric column', () => {
    const r = csvLineToSample('0.4,abc,45,98,0.090,22,65,1.0,20', 0, LQ);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error.kind).toBe('non-numeric');
    if (r.error.kind !== 'non-numeric') return;
    expect(r.error.column).toBe(1);
  });

  it('rejects a value outside the hard-reject envelope', () => {
    // HR 5 is below the hard-reject minimum (20).
    const r = csvLineToSample('0.4,5,45,98,0.090,22,65,1.0,20', 0, LQ);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error.kind).toBe('hard-reject');
  });

  it('tolerates surrounding whitespace inside a column', () => {
    const r = csvLineToSample(' 0.4 , 72, 45 ,98,0.090,22,65,1.0,20', 0, LQ);
    expect(r.ok).toBe(true);
  });
});

describe('CsvLineAccumulator', () => {
  const linkQuality = () => LQ;

  it('emits one Sample per newline-terminated line', () => {
    const acc = new CsvLineAccumulator();
    const out = acc.ingest('0.4,72,45,98,0.090,22,65,1.0,20\n', 1, linkQuality);
    expect(out).toHaveLength(1);
    expect(out[0]!.hr).toBe(72);
  });

  it('reconstitutes a line split across multiple ingests (the prototype-fix path)', () => {
    const acc = new CsvLineAccumulator();
    expect(acc.ingest('0.4,72', 1, linkQuality)).toEqual([]);
    expect(acc.ingest(',45,98,0.090', 2, linkQuality)).toEqual([]);
    const out = acc.ingest(',22,65,1.0,20\n', 3, linkQuality);
    expect(out).toHaveLength(1);
    expect(out[0]!.hr).toBe(72);
    expect(out[0]!.ts).toBe(3);
  });

  it('emits multiple Samples when a buffer contains several complete lines', () => {
    const acc = new CsvLineAccumulator();
    const text = '0.4,72,45,98,0.090,22,65,1.0,20\n0.5,75,46,97,0.092,23,66,1.1,21\n';
    const out = acc.ingest(text, 1, linkQuality);
    expect(out).toHaveLength(2);
    expect(out[0]!.hr).toBe(72);
    expect(out[1]!.hr).toBe(75);
  });

  it('drops an invalid line silently and counts it in stats', () => {
    const acc = new CsvLineAccumulator();
    const text = 'malformed,line\n0.4,72,45,98,0.090,22,65,1.0,20\n';
    const out = acc.ingest(text, 1, linkQuality);
    expect(out).toHaveLength(1);
    expect(acc.stats().invalidLines).toBe(1);
  });

  it('reset() clears any buffered partial line and increments droppedFrames if data was pending', () => {
    const acc = new CsvLineAccumulator();
    acc.ingest('0.4,72,45', 1, linkQuality);
    acc.reset();
    expect(acc.stats().bufferedBytes).toBe(0);
    expect(acc.stats().droppedFrames).toBe(1);
  });

  it('reset() with an empty buffer does not increment droppedFrames', () => {
    const acc = new CsvLineAccumulator();
    acc.reset();
    expect(acc.stats().droppedFrames).toBe(0);
  });
});
