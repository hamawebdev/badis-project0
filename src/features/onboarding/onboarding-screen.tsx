import { useRouter } from 'expo-router';
import * as React from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useIsFirstTime } from '@/lib/hooks';
import {
  getBleService,
  requestBlePermissions,
  requestPhoneCallPermission,
  useContactsStore,
  useTelemetryStore,
} from '@/services';

/**
 * MVP onboarding.
 *
 * Four steps: permissions → pair → first contact → start calibration. The user can finish
 * before calibration completes; the Live screen will show calibration progress.
 *
 * Replacement plan: ticket E2.6 rebuilds this with the full SaMD-grade flow (consent, IFU
 * acknowledgement, locale, multi-contact priority, accessibility paths).
 */
export function OnboardingScreen() {
  const router = useRouter();
  const [, setIsFirstTime] = useIsFirstTime();
  const addContact = useContactsStore((s) => s.addContact);
  const startCalibration = useTelemetryStore((s) => s.startCalibration);

  const [step, setStep] = React.useState<0 | 1 | 2 | 3>(0);
  const [permissionsOk, setPermissionsOk] = React.useState(false);
  const [paired, setPaired] = React.useState(false);
  const [label, setLabel] = React.useState('');
  const [number, setNumber] = React.useState('');

  const onRequestPermissions = async () => {
    const ble = await requestBlePermissions();
    const phone = await requestPhoneCallPermission();
    if (!ble.ok || !phone.ok) {
      Alert.alert(
        'Permissions needed',
        'Guardian AI needs Bluetooth and phone permissions to monitor and to call your contact.',
      );
      return;
    }
    setPermissionsOk(true);
    setStep(1);
  };

  const onStartPairing = async () => {
    try {
      await getBleService().start();
      setPaired(true);
      setStep(2);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      Alert.alert('Could not start scan', message);
    }
  };

  const onSaveContact = () => {
    if (label.trim() === '' || number.trim() === '') {
      Alert.alert('Missing field', 'Enter both a label and a phone number.');
      return;
    }
    addContact({ label: label.trim(), number: number.trim() });
    setStep(3);
  };

  const onFinish = () => {
    startCalibration();
    setIsFirstTime(false);
    router.replace('/');
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 56 }}>
      <Text style={{ fontSize: 28, fontWeight: '800' }}>Guardian AI</Text>
      <Text style={{ marginTop: 8, fontSize: 14, color: '#64748b' }}>
        Set up your wearable, your emergency contact, and your personal baseline.
      </Text>

      <Step
        index={0}
        active={step === 0}
        done={step > 0}
        title="Grant permissions"
        body="Bluetooth (to talk to the wearable) and Phone (to call your contact)."
        actionLabel={permissionsOk ? 'Permissions granted' : 'Grant permissions'}
        onAction={onRequestPermissions}
        disabled={permissionsOk}
      />

      <Step
        index={1}
        active={step === 1}
        done={step > 1}
        title="Pair the wearable"
        body="Power on your ESP32_GUARDIAN device and tap Start scan."
        actionLabel={paired ? 'Scanning…' : 'Start scan'}
        onAction={onStartPairing}
        disabled={!permissionsOk || paired}
      />

      <Step
        index={2}
        active={step === 2}
        done={step > 2}
        title="Add your first emergency contact"
        body="Used as tier 1 when a critical event is detected."
      >
        {step === 2
          ? (
              <View>
                <TextInput
                  placeholder="Label (e.g. Mum)"
                  value={label}
                  onChangeText={setLabel}
                  style={inputStyle}
                />
                <TextInput
                  placeholder="Phone number (e.g. +213…)"
                  value={number}
                  onChangeText={setNumber}
                  keyboardType="phone-pad"
                  style={inputStyle}
                />
                <Action onPress={onSaveContact} label="Save contact" />
              </View>
            )
          : null}
      </Step>

      <Step
        index={3}
        active={step === 3}
        done={false}
        title="Start the baseline calibration"
        body="Sit still for the calibration window. The app will keep monitoring afterwards."
        actionLabel="Start"
        onAction={onFinish}
        disabled={step !== 3}
      />
    </ScrollView>
  );
}

function Step({
  index,
  active,
  done,
  title,
  body,
  actionLabel,
  onAction,
  disabled,
  children,
}: {
  index: number;
  active: boolean;
  done: boolean;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  disabled?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <View
      style={{
        marginTop: 24,
        padding: 16,
        borderColor: active ? '#0f172a' : '#e2e8f0',
        borderWidth: 1,
        borderRadius: 12,
        backgroundColor: done ? '#f8fafc' : 'white',
      }}
    >
      <Text style={{ fontSize: 12, color: '#94a3b8' }}>
        Step {index + 1}
        {done ? ' • done' : active ? '' : ' • upcoming'}
      </Text>
      <Text style={{ marginTop: 4, fontSize: 18, fontWeight: '700' }}>{title}</Text>
      <Text style={{ marginTop: 4, fontSize: 14, color: '#475569' }}>{body}</Text>
      {children}
      {actionLabel !== undefined
        ? <Action onPress={onAction!} label={actionLabel} disabled={disabled} />
        : null}
    </View>
  );
}

function Action({
  onPress,
  label,
  disabled,
}: {
  onPress: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{
        marginTop: 12,
        backgroundColor: disabled ? '#cbd5e1' : '#0f172a',
        paddingVertical: 12,
        borderRadius: 8,
        alignItems: 'center',
      }}
    >
      <Text style={{ color: 'white', fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

const inputStyle = {
  borderColor: '#cbd5e1',
  borderWidth: 1,
  borderRadius: 8,
  paddingHorizontal: 12,
  paddingVertical: 8,
  marginTop: 8,
  fontSize: 16,
} as const;
