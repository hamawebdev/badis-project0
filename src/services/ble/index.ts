export {
  DEVICE_NAME,
  RECONNECT_BACKOFF_MAX_MS,
  RECONNECT_BACKOFF_MIN_MS,
  SERVICE_UUID,
  TELEMETRY_CHARACTERISTIC_UUID,
  WATCHDOG_STALE_MS,
  WATCHDOG_TICK_MS,
} from './constants';
export { BleService, getBleService } from './service';
export { requestBlePermissions, requestPhoneCallPermission, type PermissionResult } from './permissions';
export type { BleEvent, BleListener, BleStatus, LinkPhase } from './types';
