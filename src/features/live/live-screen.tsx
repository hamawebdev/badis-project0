import * as React from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { useTelemetryStore } from '@/services';

import { EcgWaveform } from './ecg-waveform';
import { VitalsCard } from './vitals-card';

const PHASE_LABEL: Record<string, string> = {
  idle: 'Not started',
  scanning: 'Scanning for wearable…',
  connecting: 'Connecting…',
  connected: 'Connected',
  reconnecting: 'Reconnecting…',
  disconnected: 'Disconnected',
};

const PHASE_COLOR: Record<string, string> = {
  idle: '#94a3b8',
  scanning: '#f59e0b',
  connecting: '#f59e0b',
  connected: '#22c55e',
  reconnecting: '#f59e0b',
  disconnected: '#ef4444',
};

export function LiveScreen() {
  const { width } = useWindowDimensions();
  const phase = useTelemetryStore((s) => s.phase);
  const latest = useTelemetryStore((s) => s.latest);
  const delta = useTelemetryStore((s) => s.delta);
  const ecgWindow = useTelemetryStore((s) => s.ecgWindow);
  const linkQuality = useTelemetryStore((s) => s.linkQuality);
  const baseline = useTelemetryStore((s) => s.baseline);
  const calibration = useTelemetryStore((s) => s.calibration);

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 24 }}>
        <Text style={{ fontSize: 22, fontWeight: '700' }}>Live monitoring</Text>
        <View
          style={{
            marginTop: 8,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: PHASE_COLOR[phase] ?? '#94a3b8',
            }}
          />
          <Text style={{ fontSize: 14, color: '#475569' }}>
            {PHASE_LABEL[phase] ?? phase}
          </Text>
          {linkQuality.lastPacketAgeMs > 0
            ? (
                <Text style={{ marginLeft: 'auto', fontSize: 12, color: '#94a3b8' }}>
                  last frame {linkQuality.lastPacketAgeMs}ms ago
                </Text>
              )
            : null}
        </View>

        <View style={{ marginTop: 16, borderRadius: 12, overflow: 'hidden', backgroundColor: '#0f172a' }}>
          <EcgWaveform samples={ecgWindow} width={width - 32} height={140} />
        </View>

        <View style={{ marginTop: 16, flexDirection: 'row' }}>
          <VitalsCard label="Heart rate" value={latest?.hr} unit="bpm" delta={delta?.hrDelta ?? null} />
          <VitalsCard label="HRV" value={latest?.hrv} unit="ms" delta={delta?.hrvDelta ?? null} />
        </View>
        <View style={{ marginTop: 8, flexDirection: 'row' }}>
          <VitalsCard label="SpO₂" value={latest?.spo2} unit="%" />
          <VitalsCard label="QRS" value={latest?.qrs} unit="ms" />
        </View>
        <View style={{ marginTop: 8, flexDirection: 'row' }}>
          <VitalsCard label="SD1" value={latest?.sd1} unit="ms" delta={delta?.sd1Delta ?? null} />
          <VitalsCard label="SD2" value={latest?.sd2} unit="ms" delta={delta?.sd2Delta ?? null} />
        </View>

        <View style={{ marginTop: 16, padding: 12, backgroundColor: '#f8fafc', borderRadius: 12 }}>
          <Text style={{ fontSize: 12, color: '#64748b' }}>Baseline</Text>
          {baseline
            ? (
                <Text style={{ marginTop: 4, fontSize: 14 }}>
                  HR {baseline.hrMean.toFixed(0)} bpm · HRV {baseline.hrvMean.toFixed(0)} ms ·
                  confidence {(baseline.confidence * 100).toFixed(0)}%
                </Text>
              )
            : calibration.mode === 'learning'
              ? <Text style={{ marginTop: 4, fontSize: 14 }}>Calibrating… {calibration.samplesUsed} samples</Text>
              : <Text style={{ marginTop: 4, fontSize: 14, color: '#475569' }}>Not calibrated yet — start from onboarding.</Text>}
        </View>
      </View>
    </ScrollView>
  );
}
