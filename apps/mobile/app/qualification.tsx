import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import type { Lead } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading } from '../src/ui';

export default function MobileQualificationScreen() {
  const { api } = useMobileAuth();
  const router = useRouter();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await api.listLeads();
      setLeads(r.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load qualification scores');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && leads.length === 0) return <MobileLoading label="Loading qualification scores..." />;
  if (error && leads.length === 0) return <MobileError message={error} onRetry={load} />;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            void load();
          }}
          tintColor={colors.primary}
        />
      }
    >
      {leads.map((l) => (
        <MobileCard key={l.id} title={l.fullName} subtitle={`Priority: ${l.score.priority} (${l.score.overallScore}/100)`}>
          <MobileBadge label={`Completeness ${l.score.dataCompleteness}%`} tone="primary" />
          <Text style={styles.text}>{l.score.suggestedNextAction}</Text>
          <MobileButton title="Inspect Lead Profile" variant="secondary" onPress={() => router.push(`/lead/${l.id}`)} />
        </MobileCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  text: { color: colors.textMuted, fontSize: 12, marginVertical: 8 },
});
