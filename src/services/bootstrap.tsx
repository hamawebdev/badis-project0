/**
 * App-wide bootstrap for the BLE → store → detector → safety-runtime pipeline.
 *
 * Mounted once near the root of the React tree (src/app/_layout.tsx). Subscribes the
 * telemetry store to the BLE service and routes detections into the safety runtime.
 *
 * Keep-awake is engaged while the BLE service is alive so the OS doesn't dim the screen
 * during active monitoring. The full Android foreground-service (ticket E2.5) is out of
 * MVP scope.
 */

import { useKeepAwake } from 'expo-keep-awake';
import * as React from 'react';

import {
  getBleService,
  useSafetyRuntime,
  useTelemetryStore,
} from './index';

export function GuardianBootstrap({ children }: { children: React.ReactNode }) {
  useKeepAwake();
  const pushSample = useTelemetryStore((s) => s.pushSample);
  const setPhase = useTelemetryStore((s) => s.setPhase);
  const setLinkQuality = useTelemetryStore((s) => s.setLinkQuality);
  const declareCritical = useSafetyRuntime((s) => s.declareCritical);
  const notifyHeartbeat = useSafetyRuntime((s) => s.notifyServiceHeartbeat);

  React.useEffect(() => {
    const service = getBleService();
    const unsubscribe = service.addListener((event) => {
      notifyHeartbeat(); // any BLE event counts as service liveness for MVP
      switch (event.kind) {
        case 'phase':
          setPhase(event.phase);
          break;
        case 'link-quality':
          setLinkQuality(event.linkQuality);
          break;
        case 'sample': {
          const detection = pushSample(event.sample);
          if (detection !== null) declareCritical(detection);
          break;
        }
        case 'error':
        case 'status':
        case 'invalid-line':
          // intentionally not surfaced in the MVP UI; logged silently
          break;
      }
    });
    return () => {
      unsubscribe();
      // Do not stop() the service on unmount; the React tree may rebuild without the user
      // intending to stop monitoring. The Settings / lifecycle path owns explicit stop.
    };
  }, [declareCritical, notifyHeartbeat, pushSample, setLinkQuality, setPhase]);

  return <>{children}</>;
}
