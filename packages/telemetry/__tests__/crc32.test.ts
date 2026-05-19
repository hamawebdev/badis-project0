/**
 * CRC-32/IEEE test vectors. If this file fails, every downstream firmware/codec test will
 * fail too — fix here first.
 */

import { crc32 } from '../src/crc32';

function fromAscii(s: string): Uint8Array {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
}

describe('crc32', () => {
  it('empty input → 0', () => {
    expect(crc32(new Uint8Array(0))).toBe(0);
  });

  it("known vector: 'Hello world!' → 0x1B851995", () => {
    expect(crc32(fromAscii('Hello world!'))).toBe(0x1b851995);
  });

  it("known vector: 'The quick brown fox jumps over the lazy dog' → 0x414FA339", () => {
    expect(crc32(fromAscii('The quick brown fox jumps over the lazy dog'))).toBe(0x414fa339);
  });

  it("known vector: '123456789' → 0xCBF43926", () => {
    expect(crc32(fromAscii('123456789'))).toBe(0xcbf43926);
  });
});
