import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as LocalAuthentication from 'expo-local-authentication';
import { colors, radii } from '@leadpilot/design-system';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard } from '../src/ui';

export default function LoginScreen() {
  const { login, apiBaseUrl, setCustomApiBaseUrl, testBackendHealth } = useMobileAuth();
  const router = useRouter();
  const [email, setEmail] = useState('owner@northstar-demo.example');
  const [password, setPassword] = useState('DemoPass123!');
  const [error, setError] = useState<string | null>(null);
  const [healthNote, setHealthNote] = useState<string | null>(null);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverDraft, setServerDraft] = useState(apiBaseUrl);
  const [busy, setBusy] = useState(false);

  async function submit(targetEmail = email, targetPw = password) {
    setError(null);
    setBusy(true);
    try {
      await login(targetEmail, targetPw);
      router.replace('/workspaces');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      setError(
        msg.toLowerCase().includes('network request failed')
          ? `Network request failed connecting to ${apiBaseUrl}. Ensure Mac and phone are on the same Wi-Fi and test/set your Mac LAN IP below.`
          : msg
      );
    } finally {
      setBusy(false);
    }
  }

  async function runConnectionTest(urlToCheck = apiBaseUrl) {
    setHealthNote('Testing backend health...');
    const res = await testBackendHealth(urlToCheck);
    setHealthNote(
      res.ok
        ? `Connected: ${res.url} (${res.status} • ${res.database})`
        : `Unreachable (${res.url}): ${res.error}`
    );
  }

  async function saveServerUrl() {
    const next = await setCustomApiBaseUrl(serverDraft.trim() || null);
    setServerDraft(next);
    await runConnectionTest(next);
  }

  async function biometricPrompt() {
    const supported = await LocalAuthentication.hasHardwareAsync();
    if (!supported) {
      setError('Biometric hardware unavailable on this simulator/device.');
      return;
    }
    const res = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock LeadPilot Demo' });
    if (res.success) {
      await submit('owner@northstar-demo.example', 'DemoPass123!');
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container}>
        <MobileBadge label="LOCAL DEMO AUTH" tone="warning" />
        <Text style={styles.heading}>Sign In to LeadPilot</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <MobileCard>
          <Text style={styles.label}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
            placeholderTextColor={colors.textSubtle}
          />
          <Text style={styles.label}>Password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            style={styles.input}
            placeholderTextColor={colors.textSubtle}
          />
          <View style={styles.gap}>
            <MobileButton title={busy ? 'Signing in...' : 'Sign In'} disabled={busy} onPress={() => submit()} />
            <MobileButton title="Biometric Quick Unlock (Demo)" variant="secondary" onPress={biometricPrompt} />
            <MobileButton title="Forgot Password?" variant="secondary" onPress={() => router.push('/forgot-password')} />
          </View>
        </MobileCard>

        <MobileCard title="Demo Accounts (Password: DemoPass123!)">
          <View style={styles.gap}>
            <MobileButton title="Maya Lin (Owner — Northstar)" variant="secondary" onPress={() => submit('owner@northstar-demo.example', 'DemoPass123!')} />
            <MobileButton title="Liam Carter (Agent — Northstar)" variant="secondary" onPress={() => submit('agent@northstar-demo.example', 'DemoPass123!')} />
            <MobileButton title="Noah Patel (Read-Only)" variant="secondary" onPress={() => submit('viewer@northstar-demo.example', 'DemoPass123!')} />
            <MobileButton title="Alex Rivera (Apex B2B)" variant="secondary" onPress={() => submit('alex@apex-demo.example', 'DemoPass123!')} />
          </View>
        </MobileCard>
        <Text style={styles.apiMeta}>API Endpoint: {apiBaseUrl}</Text>
        <MobileButton
          title={showServerConfig ? 'Hide Server Connection Settings' : 'Test / Configure Server URL'}
          variant="secondary"
          onPress={() => {
            setServerDraft(apiBaseUrl);
            setShowServerConfig((v) => !v);
          }}
        />
        {showServerConfig ? (
          <MobileCard title="Backend Server Connection">
            <Text style={styles.label}>Spring Boot API Base URL (Mac LAN IP)</Text>
            <TextInput
              value={serverDraft}
              onChangeText={setServerDraft}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="http://10.16.192.161:8080/api/v1"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
            {healthNote ? <Text style={styles.apiMeta}>{healthNote}</Text> : null}
            <View style={styles.gap}>
              <MobileButton title="Save &amp; Test Connection" onPress={() => void saveServerUrl()} />
              <MobileButton
                title="Reset to Auto-Detected LAN"
                variant="secondary"
                onPress={async () => {
                  const resetUrl = await setCustomApiBaseUrl(null);
                  setServerDraft(resetUrl);
                  await runConnectionTest(resetUrl);
                }}
              />
            </View>
          </MobileCard>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bgCanvas },
  container: { padding: 20, gap: 12 },
  heading: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: 6, marginTop: 8 },
  input: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14,
  },
  gap: { gap: 10, marginTop: 14 },
  error: { color: '#FFFFFF', backgroundColor: '#181818', borderColor: '#525252', borderWidth: 1, padding: 10, borderRadius: radii.md, fontSize: 13 },
  apiMeta: { color: colors.textMuted, fontSize: 11, textAlign: 'center', marginTop: 4 },
});
