/**
 * Decoder and encoder types. See README.md for the wire layout.
 */

import type { FieldId } from './constants';

/** A field carries a *raw* value (post-endian, pre-scale). Scaling to mV / dimensionless
 *  happens in frameToSample using ECG_SCALE_MV_PER_LSB and APEN_SCALE. */
export type DecodedField = {
  readonly fieldId: FieldId;
  readonly raw: number;
};

export type DecodedFrame = {
  readonly version: number;
  readonly flags: number;
  readonly seq: number;
  readonly deviceTsMs: number;
  readonly fields: ReadonlyArray<DecodedField>;
};

export type DecodeError =
  | { readonly kind: 'too-short'; readonly need: number; readonly have: number }
  | { readonly kind: 'unsupported-version'; readonly version: number }
  | { readonly kind: 'crc-mismatch'; readonly expected: number; readonly actual: number }
  | { readonly kind: 'payload-length-mismatch'; readonly declared: number; readonly actual: number }
  | { readonly kind: 'unknown-field-id'; readonly fieldId: number; readonly offset: number }
  | { readonly kind: 'truncated-field'; readonly fieldId: number; readonly offset: number };

export type DecodeResult =
  | { readonly ok: true; readonly frame: DecodedFrame }
  | { readonly ok: false; readonly error: DecodeError };

/** Input for the encoder. Fields are listed in the desired wire order. */
export type EncodeInput = {
  readonly version?: number; // defaults to FRAME_VERSION
  readonly flags?: number; // defaults to 0
  readonly seq: number;
  readonly deviceTsMs: number;
  readonly fields: ReadonlyArray<DecodedField>;
};

/** Result of converting a DecodedFrame into a domain Sample. */
export type FrameToSampleError =
  | { readonly kind: 'hard-reject'; readonly fieldId: number; readonly scaledValue: number }
  | { readonly kind: 'unsupported-version'; readonly version: number };
