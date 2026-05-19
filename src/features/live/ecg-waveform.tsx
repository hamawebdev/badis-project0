import * as React from 'react';
import { View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';

type Props = {
  readonly samples: ReadonlyArray<number>;
  readonly width: number;
  readonly height: number;
  /** Vertical scale (mV → pixels). The data dictionary's hard-reject envelope is ±10 mV. */
  readonly scaleY?: number;
};

/**
 * Minimal SVG ECG renderer. Good enough for the MVP demo on a mid-range Android device
 * with windows up to ~600 points. For higher cadence or longer windows, ticket E1.11
 * replaces this with a Reanimated worklet drawing onto a Skia canvas.
 */
export function EcgWaveform({ samples, width, height, scaleY = 40 }: Props) {
  if (samples.length === 0) {
    return <View style={{ width, height }} />;
  }
  const midY = height / 2;
  const stepX = width / Math.max(1, samples.length - 1);
  const points = samples
    .map((mV, i) => `${(i * stepX).toFixed(1)},${(midY - mV * scaleY).toFixed(1)}`)
    .join(' ');
  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        <Polyline points={points} stroke="#22c55e" strokeWidth={2} fill="none" />
      </Svg>
    </View>
  );
}
