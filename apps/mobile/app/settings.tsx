import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, radii } from '@leadpilot/design-system';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard } from '../src/ui';

export default function MobileSettingsScreen() {
  const { session, apiBaseUrl, setCustomApiBaseUrl, testBackendHealth } = useMobileAuth();
  const router = useRouter();
  const [serverDraft, setServerDraft] = useState(apiBaseUrl);
  const [healthStatus, setHealthStatus] = useState<string | null>(null);

  async function saveAndCheck() {
    const resolved = await setCustomApiBaseUrl(serverDraft.trim() || null);
    setServerDraft(resolved);
    const res = await testBackendHealth(resolved);
    setHealthStatus(res.ok ? `Connected (${res.status} • ${res.database})` : `Failed: ${res.error}`);
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <MobileBadge label="HUMAN APPROVAL MANDATORY • SELF-HOSTED" tone="warning" />
      <MobileCard title="Workspace Settings" subtitle={session?.activeWorkspace.name}>
        <Text style={styles.text}>Organization: {session?.activeWorkspace.organizationName ?? '—'}</Text>
        <Text style={styles.text}>Industry: {session?.activeWorkspace.industryName ?? '—'}</Text>
        <Text style={styles.text}>Role: {session?.activeWorkspace.role ?? '—'}</Text>
        <Text style={styles.text}>Timezone: {session?.activeWorkspace.timezone ?? 'UTC'}</Text>
        <Text style={styles.text}>Currency: {session?.activeWorkspace.currency ?? 'USD'}</Text>
        <Text style={styles.text}>Outbound Gate: Human Approval Mandatory</Text>
      </MobileCard>
      <MobileCard title="Connected Backend API">
        <Text style={styles.text}>Active Base URL: {apiBaseUrl}</Text>
        <Text style={styles.text}>External Outbound: Blocked (428) until SMTP, WhatsApp, or Twilio credentials are connected</Text>
        <TextInput
          value={serverDraft}
          onChangeText={setServerDraft}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="https://leadpilot-backend-o1j0.onrender.com/api/v1"
          placeholderTextColor={colors.textSubtle}
          style={styles.input}
        />
        {healthStatus ? <Text style={styles.text}>{healthStatus}</Text> : null}
        <View style={{ gap: 8 }}>
          <MobileButton title="Save &amp; Test Backend API" variant="secondary" onPress={() => void saveAndCheck()} />
          <MobileButton
            title="Reset Auto-Detected URL"
            variant="secondary"
            onPress={async () => {
              const reset = await setCustomApiBaseUrl(null);
              setServerDraft(reset);
              const res = await testBackendHealth(reset);
              setHealthStatus(res.ok ? `Connected (${res.status} • ${res.database})` : `Failed: ${res.error}`);
            }}
          />
        </View>
      </MobileCard>
      <MobileButton title="Switch Workspace" variant="secondary" onPress={() => router.push('/workspaces')} />
      <MobileButton title="Open User Profile" variant="secondary" onPress={() => router.push('/profile')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  text: { color: colors.textSecondary, fontSize: 13, marginBottom: 4 },
  input: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    padding: 10,
    marginVertical: 8,
  },
});
