/**
 * CRC-32/IEEE (polynomial 0xEDB88320). Identical to the polynomial used in Ethernet,
 * gzip, PNG, and zlib. Chosen for ubiquity and trivial firmware-side implementation.
 *
 * Test vector (verified in __tests__/crc32.test.ts):
 *   crc32(utf8 'Hello world!') === 0x1B851995
 */

const TABLE: ReadonlyArray<number> = (() => {
  const t = new Array<number>(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[i] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = TABLE[((crc ^ bytes[i]!) & 0xff)]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
