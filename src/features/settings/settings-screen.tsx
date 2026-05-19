import * as React from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';

import {
  useContactsStore,
  useTelemetryStore,
} from '@/services';

/**
 * MVP Settings screen.
 *
 * Three sections: emergency contacts (priority-ordered), automated-calling opt-out,
 * baseline status + recalibrate. No theme picker / language picker — MVP scope.
 *
 * The fuller version (ticket E2.9) adds locale, data wipe, IFU pointer, opt-in cloud
 * controls (when v2 adds them), and accessibility settings.
 */
export function SettingsScreen() {
  const contacts = useContactsStore((s) => s.contacts);
  const optOut = useContactsStore((s) => s.optOut);
  const setOptOut = useContactsStore((s) => s.setOptOut);
  const addContact = useContactsStore((s) => s.addContact);
  const removeContact = useContactsStore((s) => s.removeContact);
  const moveUp = useContactsStore((s) => s.moveUp);
  const moveDown = useContactsStore((s) => s.moveDown);

  const baseline = useTelemetryStore((s) => s.baseline);
  const resetBaseline = useTelemetryStore((s) => s.resetBaseline);
  const startCalibration = useTelemetryStore((s) => s.startCalibration);

  const [label, setLabel] = React.useState('');
  const [number, setNumber] = React.useState('');

  const onAdd = () => {
    if (label.trim() === '' || number.trim() === '') {
      Alert.alert('Missing field', 'Enter both a label and a phone number.');
      return;
    }
    addContact({ label: label.trim(), number: number.trim() });
    setLabel('');
    setNumber('');
  };

  const onResetBaseline = () => {
    Alert.alert(
      'Reset baseline?',
      'You will need to recalibrate. Subsequent detections will use absolute thresholds only until a new baseline is learned.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            resetBaseline();
            startCalibration();
          },
        },
      ],
    );
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 48, paddingBottom: 48 }}>
      <Text style={{ fontSize: 22, fontWeight: '700' }}>Settings</Text>

      <Section title="Emergency contacts" subtitle="Called in this order on a critical event.">
        {contacts.length === 0
          ? <Text style={{ color: '#64748b' }}>No contacts yet.</Text>
          : contacts.map((c, i) => (
              <View
                key={c.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 8,
                  borderBottomColor: '#e2e8f0',
                  borderBottomWidth: 1,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: '600' }}>{c.label}</Text>
                  <Text style={{ color: '#64748b' }}>{c.number}</Text>
                </View>
                <Pressable
                  onPress={() => moveUp(c.id)}
                  disabled={i === 0}
                  style={{ marginHorizontal: 4, opacity: i === 0 ? 0.3 : 1 }}
                >
                  <Text style={{ fontSize: 18 }}>▲</Text>
                </Pressable>
                <Pressable
                  onPress={() => moveDown(c.id)}
                  disabled={i === contacts.length - 1}
                  style={{
                    marginHorizontal: 4,
                    opacity: i === contacts.length - 1 ? 0.3 : 1,
                  }}
                >
                  <Text style={{ fontSize: 18 }}>▼</Text>
                </Pressable>
                <Pressable
                  onPress={() => removeContact(c.id)}
                  style={{ marginLeft: 8, padding: 4 }}
                >
                  <Text style={{ color: '#dc2626' }}>Remove</Text>
                </Pressable>
              </View>
            ))}

        <View style={{ marginTop: 12 }}>
          <TextInput
            placeholder="Label (e.g. Mum)"
            value={label}
            onChangeText={setLabel}
            style={inputStyle}
          />
          <TextInput
            placeholder="Phone number (with country code, e.g. +213…)"
            value={number}
            onChangeText={setNumber}
            keyboardType="phone-pad"
            style={inputStyle}
          />
          <Pressable
            onPress={onAdd}
            style={{
              marginTop: 8,
              backgroundColor: '#0f172a',
              paddingVertical: 12,
              borderRadius: 8,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: 'white', fontWeight: '600' }}>Add contact</Text>
          </Pressable>
        </View>
      </Section>

      <Section
        title="Automated emergency calling"
        subtitle="When OFF, the app still detects events but never auto-dials."
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={{ fontSize: 16 }}>{optOut ? 'OFF' : 'ON'}</Text>
          <Switch value={!optOut} onValueChange={(v) => setOptOut(!v)} />
        </View>
      </Section>

      <Section title="Personal baseline">
        {baseline
          ? (
              <View>
                <Text style={{ fontSize: 14 }}>
                  HR {baseline.hrMean.toFixed(0)} bpm · HRV {baseline.hrvMean.toFixed(0)} ms
                </Text>
                <Text style={{ marginTop: 4, color: '#64748b' }}>
                  Learned from {baseline.samplesUsed} samples — confidence {(baseline.confidence * 100).toFixed(0)}%
                </Text>
                <Pressable
                  onPress={onResetBaseline}
                  style={{
                    marginTop: 12,
                    paddingVertical: 8,
                    paddingHorizontal: 12,
                    borderColor: '#dc2626',
                    borderWidth: 1,
                    borderRadius: 8,
                    alignSelf: 'flex-start',
                  }}
                >
                  <Text style={{ color: '#dc2626' }}>Reset baseline + recalibrate</Text>
                </Pressable>
              </View>
            )
          : <Text style={{ color: '#64748b' }}>No baseline yet. Complete onboarding to calibrate.</Text>}
      </Section>
    </ScrollView>
  );
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ marginTop: 32 }}>
      <Text style={{ fontSize: 12, color: '#64748b', textTransform: 'uppercase' }}>
        {title}
      </Text>
      {subtitle
        ? <Text style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>{subtitle}</Text>
        : null}
      <View style={{ marginTop: 12 }}>{children}</View>
    </View>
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
