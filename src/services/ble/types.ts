import type { LinkQuality, Sample } from '@guardian/domain';

export type BleStatus =
  | 'unknown'
  | 'unsupported'
  | 'unauthorized'
  | 'poweredOff'
  | 'poweredOn';

export type LinkPhase =
  | 'idle'
  | 'scanning'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected';

export type BleEvent =
  | { readonly kind: 'status'; readonly status: BleStatus }
  | { readonly kind: 'phase'; readonly phase: LinkPhase }
  | { readonly kind: 'sample'; readonly sample: Sample }
  | { readonly kind: 'invalid-line'; readonly count: number }
  | { readonly kind: 'link-quality'; readonly linkQuality: LinkQuality }
  | { readonly kind: 'error'; readonly message: string };

export type BleListener = (event: BleEvent) => void;
