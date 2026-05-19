/**
 * Permission acquisition for BLE on Android. iOS is out of scope for the MVP.
 *
 * Android 12+ (API 31+): BLUETOOTH_SCAN, BLUETOOTH_CONNECT.
 * Android <  12:          ACCESS_FINE_LOCATION (BLE scan is otherwise denied silently).
 */

import { PermissionsAndroid, Platform } from 'react-native';

export type PermissionResult = {
  readonly ok: boolean;
  readonly missing: ReadonlyArray<string>;
};

export async function requestBlePermissions(): Promise<PermissionResult> {
  if (Platform.OS !== 'android') {
    return { ok: true, missing: [] };
  }

  const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : Number.parseInt(String(Platform.Version), 10);
  const required: string[] = [];
  if (apiLevel >= 31) {
    required.push(
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    );
  } else {
    required.push(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
  }

  const granted = await PermissionsAndroid.requestMultiple(required);
  const missing = required.filter((p) => granted[p] !== PermissionsAndroid.RESULTS.GRANTED);
  return { ok: missing.length === 0, missing };
}

export async function requestPhoneCallPermission(): Promise<PermissionResult> {
  if (Platform.OS !== 'android') return { ok: true, missing: [] };
  const granted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.CALL_PHONE,
  );
  if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
    return { ok: false, missing: [PermissionsAndroid.PERMISSIONS.CALL_PHONE] };
  }
  return { ok: true, missing: [] };
}
