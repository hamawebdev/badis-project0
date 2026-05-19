import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { Pressable, Text, View } from 'react-native';

import { useContactsStore, useSafetyRuntime } from '@/services';

/**
 * Full-screen critical-event screen.
 *
 * Rendered from src/app/_layout.tsx (overlay) when the safety state is `cancelWindow` or
 * `dialling`. Holds the cancel countdown and the cancel button; if the user does not
 * tap before the window elapses, the safety runtime advances to dialling on its own.
 *
 * MVP-grade: visual + haptic, no audio. Audio alert is a TODO.
 *
 * @req REQ-SAFE-002  Cancel window with an unmissable UI.
 * @hazard HAZ-UX-001 Cancel UI not perceivable.
 * @hazard HAZ-DIAL-001 Unintended emergency call — cancel UI is the user's correction path.
 */
export function CriticalEventScreen() {
  const state = useSafetyRuntime((s) => s.state);
  const trigger = useSafetyRuntime((s) => s.currentTrigger);
  const openedAt = useSafetyRuntime((s) => s.cancelWindowOpenedAt);
  const cancelWindowMs = useSafetyRuntime((s) => s.cancelWindowMs);
  const userCancel = useSafetyRuntime((s) => s.userCancel);
  const optOut = useContactsStore((s) => s.optOut);
  const contacts = useContactsStore((s) => s.contacts);

  const [remainingMs, setRemainingMs] = React.useState<number>(cancelWindowMs);

  React.useEffect(() => {
    if (state.phase !== 'cancelWindow' || openedAt === null) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
    const id = setInterval(() => {
      const elapsed = Date.now() - openedAt;
      const left = Math.max(0, cancelWindowMs - elapsed);
      setRemainingMs(left);
    }, 100);
    return () => clearInterval(id);
  }, [state.phase, openedAt, cancelWindowMs]);

  if (state.phase !== 'cancelWindow' && state.phase !== 'dialling') return null;

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const tierLabel
    = state.phase === 'dialling'
      ? (contacts[state.tierIndex]?.label ?? `Tier ${state.tierIndex + 1}`)
      : null;

  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: '#dc2626',
        paddingHorizontal: 24,
        paddingTop: 60,
        zIndex: 1000,
        elevation: 1000,
      }}
      accessible
      accessibilityLiveRegion="assertive"
      accessibilityRole="alert"
    >
      <Text style={{ color: 'white', fontSize: 28, fontWeight: '800' }}>
        {state.phase === 'cancelWindow' ? 'Critical event detected' : 'Calling…'}
      </Text>
      <Text style={{ marginTop: 8, color: '#fee2e2', fontSize: 16 }}>
        {triggerLabel(trigger?.kind)}
        {trigger ? ` (observed ${trigger.observedValue.toFixed(0)})` : ''}
      </Text>

      {optOut
        ? (
            <Text style={{ marginTop: 24, color: '#fee2e2', fontSize: 14 }}>
              Automated calling is OFF in settings. Press Cancel to dismiss.
            </Text>
          )
        : null}

      {state.phase === 'cancelWindow'
        ? (
            <>
              <View style={{ marginTop: 36, alignItems: 'center' }}>
                <Text style={{ color: 'white', fontSize: 72, fontWeight: '900' }}>
                  {secondsLeft}
                </Text>
                <Text style={{ color: '#fee2e2', fontSize: 14, marginTop: 8 }}>
                  Calling your emergency contact in {secondsLeft} second{secondsLeft === 1 ? '' : 's'}.
                </Text>
              </View>
              <Pressable
                onPress={userCancel}
                accessibilityRole="button"
                accessibilityLabel="Cancel the emergency call"
                style={{
                  marginTop: 48,
                  alignSelf: 'center',
                  backgroundColor: 'white',
                  paddingHorizontal: 48,
                  paddingVertical: 20,
                  borderRadius: 36,
                }}
              >
                <Text style={{ color: '#dc2626', fontSize: 24, fontWeight: '800' }}>
                  Cancel
                </Text>
              </Pressable>
            </>
          )
        : (
            <View style={{ marginTop: 36 }}>
              <Text style={{ color: 'white', fontSize: 18 }}>
                {tierLabel ? `Calling ${tierLabel}…` : 'Calling…'}
              </Text>
              <Text style={{ color: '#fee2e2', fontSize: 12, marginTop: 8 }}>
                The phone app should open momentarily.
              </Text>
            </View>
          )}
    </View>
  );
}

function triggerLabel(kind: string | undefined): string {
  switch (kind) {
    case 'hr-high': return 'Heart rate is dangerously high.';
    case 'hr-low': return 'Heart rate is dangerously low.';
    case 'spo2-low': return 'Oxygen saturation is dangerously low.';
    case 'hr-baseline-deviation': return 'Heart rate has deviated from your baseline.';
    default: return 'Abnormal cardiac pattern detected.';
  }
}
