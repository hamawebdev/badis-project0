/**
 * BLE contract constants for the prototype ESP32_GUARDIAN device.
 *
 * These mirror the values used by the Flutter prototype (documents/ble_service.dart) and
 * by the prototype firmware. Switching to the production-direction binary frame (TD-003)
 * does not change these UUIDs — only the *payload encoding* on the notify characteristic.
 */

export const DEVICE_NAME = 'ESP32_GUARDIAN';

/** The service the wearable advertises. We filter scan results by this UUID. */
export const SERVICE_UUID = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';

/** Characteristic that streams CSV/binary telemetry lines via notifications. */
export const TELEMETRY_CHARACTERISTIC_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';

/** Active watchdog tick — how often we check whether frames are still arriving. */
export const WATCHDOG_TICK_MS = 5_000;

/** Active watchdog threshold — if no frame in this long, we force a reconnect. */
export const WATCHDOG_STALE_MS = 10_000;

/** Back-off floor and ceiling for automatic reconnect attempts. */
export const RECONNECT_BACKOFF_MIN_MS = 1_000;
export const RECONNECT_BACKOFF_MAX_MS = 30_000;
