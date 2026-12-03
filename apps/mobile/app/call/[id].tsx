import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import type { CallRecord } from '@leadpilot/shared-types';
import { useMobileAuth } from '../../src/authContext';
import { MobileBadge, MobileCard, MobileError, MobileLoading } from '../../src/ui';

export default function MobileCallDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useMobileAuth();
  const [call, setCall] = useState<CallRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await api.listCalls();
      const found = r.items.find((c) => c.id === id) ?? r.items[0] ?? null;
      setCall(found);
      if (!found) setError('Call record not found');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load call details');
    } finally {
      setLoading(false);
    }
  }, [api, id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !call) return <MobileLoading label="Loading call details..." />;
  if (error || !call) return <MobileError message={error ?? 'Call not found'} onRetry={load} />;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <MobileBadge label={`${call.status} • APPROVAL LOG`} tone="warning" />
      <Text style={styles.title}>{call.leadName}</Text>
      <MobileCard title="Call Script & Consent">
        <Text style={styles.line}>{call.script}</Text>
        <Text style={styles.line}>{call.consentMetadata}</Text>
      </MobileCard>
      {call.transcript ? (
        <MobileCard title="Call Transcript">
          <Text style={styles.line}>{call.transcript}</Text>
        </MobileCard>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  title: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  line: { color: colors.textSecondary, fontSize: 13, marginBottom: 6 },
});
