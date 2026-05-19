/**
 * MVP dialler — places a phone call when the safety state machine decides to.
 *
 * The dialler is a thin executor; the decision (which tier, when, fail-closed rules) lives
 * in @guardian/safety. This file just performs the OS call.
 *
 * Replacement plan: ticket E2.4 replaces this file with the in-house native module that
 * owns the tier state machine + cancel-window + locale resolver + safety event log,
 * none of which can live on the JS bridge for the regulated v1 (TD-007).
 */

import { Platform } from 'react-native';
import type { Tier } from '@guardian/safety';

/**
 * Place a phone call to the given tier. Returns when the call has been *requested* of the
 * OS, which is not the same as the call having connected — connection is reported back
 * via UI / sensors and is the caller's responsibility to track.
 */
export async function dialTier(tier: Tier): Promise<{ ok: true } | { ok: false; error: string }> {
  const number = numberFor(tier);
  if (number === null) {
    return { ok: false, error: 'no resolved number for this tier' };
  }
  if (Platform.OS !== 'android') {
    return { ok: false, error: 'iOS dialler not implemented in MVP' };
  }
  try {
    // Lazily required so a Jest run in plain Node does not fail at import time.
    // eslint-disable-next-line ts/no-require-imports
    const mod = require('react-native-immediate-phone-call');
    const lib = mod.default ?? mod;
    if (typeof lib.immediatePhoneCall === 'function') {
      lib.immediatePhoneCall(number);
    } else if (typeof lib === 'function') {
      lib(number);
    } else {
      return { ok: false, error: 'react-native-immediate-phone-call API not recognised' };
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: message };
  }
}

function numberFor(tier: Tier): string | null {
  if (tier.kind === 'contact') return tier.number;
  return tier.fallbackNumber ?? null;
}
