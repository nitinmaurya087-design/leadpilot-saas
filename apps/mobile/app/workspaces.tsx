import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileNotice } from '../src/ui';

export default function WorkspaceSelectScreen() {
  const { session, switchWorkspace } = useMobileAuth();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function enterWorkspace(wsId: string) {
    setBusyId(wsId);
    setError(null);
    try {
      if (wsId !== session?.activeWorkspace.id) {
        await switchWorkspace(wsId);
      }
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch workspace');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Select Workspace</Text>
      {error ? <MobileNotice message={error} tone="error" /> : null}
      {session?.workspaces.map((ws) => (
        <MobileCard key={ws.id} title={ws.name} subtitle={`${ws.organizationName} • ${ws.industryName}`}>
          <MobileBadge label={`${ws.role} • ${ws.isDemo ? 'DEMO' : 'LIVE'}`} tone="primary" />
          <MobileButton
            title={
              busyId === ws.id
                ? 'Opening...'
                : ws.id === session.activeWorkspace.id
                  ? 'Enter Active Workspace'
                  : 'Switch & Enter'
            }
            disabled={busyId !== null}
            onPress={() => void enterWorkspace(ws.id)}
          />
        </MobileCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: colors.bgCanvas, padding: 20, gap: 12 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800', marginBottom: 8 },
});
