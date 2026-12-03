import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radii } from '@leadpilot/design-system';
import { useMobileAuth } from '../src/authContext';
import { MobileButton, MobileCard, MobileNotice } from '../src/ui';

export default function ForgotPasswordScreen() {
  const { api } = useMobileAuth();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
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

  async function completeReset() {
    if (!token.trim() || newPassword.length < 8) {
      setError('Enter the reset token from your email and a password of at least 8 characters (letter + number).');
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await api.resetPassword(token.trim(), newPassword);
      setMessage(res.message);
      setTimeout(() => router.replace('/login'), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Reset Password</Text>
      {error ? <MobileNotice message={error} tone="error" /> : null}
      {message ? <MobileNotice message={message} /> : null}
      <MobileCard subtitle="Request a single-use password reset link via transactional email.">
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
          <MobileButton title={busy ? 'Sending...' : 'Send Reset Link'} disabled={busy} onPress={() => void requestReset()} />
        </View>
      </MobileCard>

      <MobileCard subtitle="Have a reset token from your email? Set your new password below.">
        <TextInput
          value={token}
          onChangeText={setToken}
          placeholder="Paste reset token"
          placeholderTextColor={colors.textSubtle}
          autoCapitalize="none"
          style={styles.input}
        />
        <TextInput
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="New password (min 8 chars, letters + numbers)"
          placeholderTextColor={colors.textSubtle}
          secureTextEntry
          style={[styles.input, { marginTop: 10 }]}
        />
        <View style={{ marginTop: 12 }}>
          <MobileButton title={busy ? 'Updating...' : 'Update Password'} disabled={busy} onPress={() => void completeReset()} />
        </View>
      </MobileCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: colors.bgCanvas, padding: 20, gap: 14 },
  title: { color: colors.textPrimary, fontSize: 22, fontWeight: '800', marginBottom: 4 },
  input: { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault, borderWidth: 1, borderRadius: radii.md, color: colors.textPrimary, padding: 12 },
});
