import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radii } from '@leadpilot/design-system';
import { useMobileAuth } from '../src/authContext';
import { MobileButton, MobileCard, MobileNotice } from '../src/ui';

export default function ForgotPasswordScreen() {
  const { api } = useMobileAuth();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function requestReset() {
    if (!email.trim()) {
      setError('Enter your account email first.');
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await api.forgotPassword(email.trim());
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit reset request');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Password Reset Architecture</Text>
      {error ? <MobileNotice message={error} tone="error" /> : null}
      {message ? <MobileNotice message={message} /> : null}
      <MobileCard subtitle="In Local Demo mode, reset requests are recorded securely without sending external emails.">
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Enter account email"
          placeholderTextColor={colors.textSubtle}
          autoCapitalize="none"
          keyboardType="email-address"
          style={styles.input}
        />
        <View style={{ marginTop: 12 }}>
          <MobileButton title={busy ? 'Submitting...' : 'Request Reset Link (Demo)'} disabled={busy} onPress={() => void requestReset()} />
        </View>
      </MobileCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgCanvas, padding: 20 },
  title: { color: colors.textPrimary, fontSize: 22, fontWeight: '800', marginBottom: 12 },
  input: { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault, borderWidth: 1, borderRadius: radii.md, color: colors.textPrimary, padding: 12 },
});
