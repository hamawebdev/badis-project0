// Constants and contract
export {
  APEN_SCALE,
  CRC_BYTES,
  ECG_SCALE_MV_PER_LSB,
  FIELD_BYTE_LENGTHS,
  FIELD_IDS,
  FRAME_VERSION,
  HEADER_BYTES,
  isKnownFieldId,
  type FieldId,
} from './constants';

// CRC (exported so firmware test vectors can cross-check)
export { crc32 } from './crc32';

// Codec
export { encodeFrame } from './encoder';
export { decodeFrame } from './decoder';

// Frame → Sample
export { frameToSample, type FrameToSampleResult } from './frame-to-sample';

// CSV adapter (prototype wire format → Sample)
export {
  CsvLineAccumulator,
  csvLineToSample,
  type CsvAdapterError,
  type CsvAdapterResult,
} from './csv-adapter';

// Types
export type {
  DecodeError,
  DecodeResult,
  DecodedField,
  DecodedFrame,
  EncodeInput,
  FrameToSampleError,
} from './types';
