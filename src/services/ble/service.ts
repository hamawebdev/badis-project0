/**
 * Guardian AI BLE service — MVP.
 *
 * Direct port of documents/ble_service.dart with two material additions:
 *  - CSV → Sample conversion via @guardian/telemetry's CsvLineAccumulator.
 *  - LinkQuality counters published as an event so the dashboard can render them.
 *
 * The service is the *only* BLE consumer in the app. UI subscribes via `addListener`.
 * Background lifecycle is owned by the caller; this service does not start scanning until
 * `start()` is called.
 *
 * Replacement plan: when modules/ble-link (ticket E1.5) lands, this file is rewritten to
 * delegate to that native module. The public surface (start / stop / addListener) stays.
 */

import { Buffer } from 'buffer';
import {
  type BleError,
  BleErrorCode,
  type BleManager as BleManagerType,
  type Characteristic,
  type Device,
  type Subscription,
} from 'react-native-ble-plx';
import { CsvLineAccumulator } from '@guardian/telemetry';
import type { LinkQuality } from '@guardian/domain';

import {
  DEVICE_NAME,
  RECONNECT_BACKOFF_MAX_MS,
  RECONNECT_BACKOFF_MIN_MS,
  SERVICE_UUID,
  TELEMETRY_CHARACTERISTIC_UUID,
  WATCHDOG_STALE_MS,
  WATCHDOG_TICK_MS,
} from './constants';
import type { BleEvent, BleListener, LinkPhase } from './types';

// Lazily required so a Jest run in plain Node (which has no native bindings) does not
// fail at import time. The service is only instantiated from app code.
function loadBleManager(): new () => BleManagerType {
  // eslint-disable-next-line ts/no-require-imports
  const mod = require('react-native-ble-plx');
  return mod.BleManager;
}

export class BleService {
  private manager: BleManagerType | null = null;
  private device: Device | null = null;
  private notifySub: Subscription | null = null;
  private connectionSub: Subscription | null = null;
  private stateSub: Subscription | null = null;
  private accumulator: CsvLineAccumulator;
  private listeners = new Set<BleListener>();
  private watchdog: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectBackoff = RECONNECT_BACKOFF_MIN_MS;
  private lastPacketAt = 0;
  private droppedFrames = 0;
  private crcFailures = 0;
  private invalidLines = 0;
  private currentPhase: LinkPhase = 'idle';
  private stopped = true;

  constructor() {
    this.accumulator = new CsvLineAccumulator('prototype');
  }

  /** Subscribe to BLE events. Returns an unsubscribe function. */
  addListener(listener: BleListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Start scanning + connecting. Idempotent; calling twice while already running is a
   * no-op. Caller is responsible for permission acquisition (Bluetooth Scan/Connect,
   * Location on Android < 12).
   */
  async start(): Promise<void> {
    if (!this.stopped) return;
    this.stopped = false;

    if (this.manager === null) {
      const Manager = loadBleManager();
      this.manager = new Manager();
    }

    // Wait for the radio to be powered on before scanning.
    this.stateSub = this.manager.onStateChange((state) => {
      this.emit({ kind: 'status', status: state as never });
      if (state === 'PoweredOn' && this.currentPhase === 'idle') {
        this.beginScan();
      }
    }, true);

    this.watchdog = setInterval(() => this.checkLiveness(), WATCHDOG_TICK_MS);
  }

  /** Stop scanning + disconnect + tear down all subscriptions. */
  async stop(): Promise<void> {
    if (this.stopped) return;
    this.stopped = true;

    if (this.watchdog !== null) {
      clearInterval(this.watchdog);
      this.watchdog = null;
    }
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.notifySub) {
      this.notifySub.remove();
      this.notifySub = null;
    }
    if (this.connectionSub) {
      this.connectionSub.remove();
      this.connectionSub = null;
    }
    if (this.stateSub) {
      this.stateSub.remove();
      this.stateSub = null;
    }
    if (this.manager !== null) {
      this.manager.stopDeviceScan();
      if (this.device) {
        try {
          await this.manager.cancelDeviceConnection(this.device.id);
        } catch {
          // already disconnected
        }
      }
    }
    this.device = null;
    this.setPhase('idle');
  }

  private beginScan(): void {
    if (this.stopped || this.manager === null) return;
    this.setPhase('scanning');
    this.accumulator.reset();
    this.manager.startDeviceScan([SERVICE_UUID], null, (error, device) => {
      if (error) {
        this.emit({ kind: 'error', message: `scan failed: ${error.message}` });
        this.scheduleReconnect();
        return;
      }
      if (device && device.name === DEVICE_NAME) {
        this.manager?.stopDeviceScan();
        void this.connect(device);
      }
    });
  }

  private async connect(device: Device): Promise<void> {
    if (this.stopped) return;
    this.setPhase('connecting');
    try {
      const connected = await device.connect({ autoConnect: false });
      await connected.discoverAllServicesAndCharacteristics();
      this.device = connected;
      this.reconnectBackoff = RECONNECT_BACKOFF_MIN_MS;

      this.connectionSub = this.manager!.onDeviceDisconnected(connected.id, () => {
        this.setPhase('disconnected');
        this.scheduleReconnect();
      });

      this.notifySub = connected.monitorCharacteristicForService(
        SERVICE_UUID,
        TELEMETRY_CHARACTERISTIC_UUID,
        (error: BleError | null, characteristic: Characteristic | null) => {
          if (error) {
            if (error.errorCode !== BleErrorCode.OperationCancelled) {
              this.emit({ kind: 'error', message: `notify failed: ${error.message}` });
            }
            return;
          }
          if (characteristic?.value) {
            this.onNotification(characteristic.value);
          }
        },
      );

      this.setPhase('connected');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.emit({ kind: 'error', message: `connect failed: ${message}` });
      this.scheduleReconnect();
    }
  }

  private onNotification(base64: string): void {
    const text = Buffer.from(base64, 'base64').toString('utf-8');
    const now = Date.now();
    this.lastPacketAt = now;
    const samples = this.accumulator.ingest(text, now, () => this.currentLinkQuality());
    for (const sample of samples) {
      this.emit({ kind: 'sample', sample });
    }
    const stats = this.accumulator.stats();
    if (stats.invalidLines !== this.invalidLines) {
      this.invalidLines = stats.invalidLines;
      this.emit({ kind: 'invalid-line', count: this.invalidLines });
    }
    this.emit({ kind: 'link-quality', linkQuality: this.currentLinkQuality() });
  }

  private currentLinkQuality(): LinkQuality {
    return {
      droppedFrames: this.droppedFrames,
      crcFailures: this.crcFailures,
      lastPacketAgeMs:
        this.lastPacketAt === 0 ? 0 : Math.max(0, Date.now() - this.lastPacketAt),
    };
  }

  private checkLiveness(): void {
    if (this.currentPhase !== 'connected') return;
    const age = Date.now() - this.lastPacketAt;
    if (this.lastPacketAt !== 0 && age > WATCHDOG_STALE_MS) {
      // Active watchdog fired: OS thinks we're connected but no frames are arriving.
      this.emit({
        kind: 'error',
        message: `watchdog: ${age}ms since last frame, forcing reconnect`,
      });
      this.droppedFrames += 1;
      this.accumulator.reset();
      void this.hardReset();
    }
  }

  private async hardReset(): Promise<void> {
    if (this.device && this.manager) {
      try {
        await this.manager.cancelDeviceConnection(this.device.id);
      } catch {
        // already gone
      }
    }
    this.device = null;
    if (this.notifySub) {
      this.notifySub.remove();
      this.notifySub = null;
    }
    this.scheduleReconnect();
  }

  private scheduleReconnect(): void {
    if (this.stopped) return;
    if (this.reconnectTimer !== null) return;
    this.setPhase('reconnecting');
    const delay = this.reconnectBackoff;
    this.reconnectBackoff = Math.min(this.reconnectBackoff * 2, RECONNECT_BACKOFF_MAX_MS);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.beginScan();
    }, delay);
  }

  private setPhase(phase: LinkPhase): void {
    if (this.currentPhase === phase) return;
    this.currentPhase = phase;
    this.emit({ kind: 'phase', phase });
  }

  private emit(event: BleEvent): void {
    for (const listener of this.listeners) listener(event);
  }
}

/**
 * Single-instance accessor. The app uses one BLE service for its lifetime; a second
 * instance would compete for the same hardware.
 */
let singleton: BleService | null = null;
export function getBleService(): BleService {
  if (singleton === null) singleton = new BleService();
  return singleton;
}
