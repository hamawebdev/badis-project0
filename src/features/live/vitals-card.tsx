import * as React from 'react';
import { Text, View } from 'react-native';

type Props = {
  readonly label: string;
  readonly value: number | undefined;
  readonly unit: string;
  readonly delta?: number | null;
  readonly fractionDigits?: number;
};

export function VitalsCard({ label, value, unit, delta, fractionDigits = 0 }: Props) {
  const hasValue = value !== undefined && Number.isFinite(value);
  const display = hasValue ? value!.toFixed(fractionDigits) : '—';
  const deltaText
    = hasValue && delta !== undefined && delta !== null && Number.isFinite(delta)
      ? `${delta >= 0 ? '+' : ''}${delta.toFixed(fractionDigits)} ${unit}`
      : null;
  return (
    <View
      style={{
        flex: 1,
        marginHorizontal: 4,
        padding: 12,
        backgroundColor: '#f1f5f9',
        borderRadius: 12,
        minHeight: 84,
      }}
    >
      <Text style={{ fontSize: 12, color: '#64748b' }}>{label}</Text>
      <Text style={{ fontSize: 28, fontWeight: '700', marginTop: 4 }}>
        {display}{' '}
        <Text style={{ fontSize: 14, fontWeight: '400', color: '#64748b' }}>{unit}</Text>
      </Text>
      {deltaText !== null
        ? <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>Δ {deltaText}</Text>
        : null}
    </View>
  );
}
