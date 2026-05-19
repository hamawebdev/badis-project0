# @guardian/telemetry

Binary wire-frame schema, encoder, decoder, and frame→Sample conversion for the Guardian AI telemetry stream.

Authoritative for the contract recorded in `documents/technical-decisions.md` TD-003 and `documents/data-dictionary.md` §1 and §2. Firmware mirrors this contract; this package is the single source of truth.

## Surface

```ts
import {
  // Constants
  FRAME_VERSION, FIELD_IDS, FIELD_BYTE_LENGTHS, ECG_SCALE_MV_PER_LSB, APEN_SCALE,
  // Encoder (used by tests and the signal simulator)
  encodeFrame,
  // Decoder
  decodeFrame, type DecodedFrame, type DecodeResult, type DecodeError,
  // Conversion to the domain Sample
  frameToSample, type FrameToSampleResult,
  // CRC (exposed for cross-checking with firmware test vectors)
  crc32,
} from '@guardian/telemetry';
```

## Frame layout (little-endian)

```
+--------+--------+----------+--------------+--------------+----------+----------+
| version|  flags |   seq    |  deviceTsMs  |  payloadLen  | payload  |  crc32   |
|  u8    |   u8   |   u16    |     u32      |     u16      |   ...    |   u32    |
+--------+--------+----------+--------------+--------------+----------+----------+
   1B       1B       2B            4B             2B         payloadLen   4B
```

CRC is computed over header + payload (everything except the CRC trailer itself), polynomial `0xEDB88320` (CRC-32/IEEE).

Payload is a sequence of `[fieldId u8][value …]` records. The byte length per field is fixed by `FIELD_BYTE_LENGTHS`; the contract does not carry a per-field length on the wire. Both sides must agree on field encodings.

## Field encodings

| Field ID | Field | Wire encoding | Conversion to Sample |
|---|---|---|---|
| 0x01 | ECG (F01) | `i16` LE | `mV = raw × 0.001` |
| 0x02 | HR (F02) | `u8` | `bpm = raw` |
| 0x03 | HRV (F03) | `u16` LE | `ms = raw` |
| 0x04 | SpO₂ (F04) | `u8` | `percent = raw` |
| 0x05 | QRS (F05) | `u16` LE | `ms = raw` |
| 0x06 | SD1 (F06) | `u16` LE | `ms = raw` |
| 0x07 | SD2 (F07) | `u16` LE | `ms = raw` |
| 0x08 | ApEn (F08) | `u16` LE | `value = raw × 0.001` |
| 0x09 | Motion (F09) | `u8` | `index = raw` |

## Error model

`decodeFrame` is total: every input produces either `{ ok: true, frame }` or `{ ok: false, error }`. Decode errors are typed (`DecodeError`) and counted by the BLE link as link-quality telemetry (`HAZ-LINK-002`).

`frameToSample` separates binary errors (handled at decode) from semantic errors (hard-reject values from the data dictionary): a value that decodes correctly but violates the hard-reject range produces a typed `frame-to-sample` error and is dropped.

## Status

**v0 — ticket E1.4.** Locks the frame format, the field-encoding contract, and the conversion to `@guardian/domain.Sample`. The ESP32 production firmware (when it exists) and any future signal simulator binds to this package.
