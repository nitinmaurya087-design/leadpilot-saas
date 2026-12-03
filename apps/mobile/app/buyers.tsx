import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import type { Lead } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading } from '../src/ui';

export default function MobileBuyersScreen() {
  const { api } = useMobileAuth();
  const router = useRouter();
  const [items, setItems] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await api.listLeads({ category: 'BUYER' });
      setItems(r.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load buyers');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && items.length === 0) return <MobileLoading label="Loading buyer profiles..." />;
  if (error && items.length === 0) return <MobileError message={error} onRetry={load} />;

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
      {items.map((l) => (
        <MobileCard key={l.id} title={l.fullName} subtitle={l.buyerProfile?.preferredLocation ?? 'Location pending'}>
          <MobileBadge label={`Score ${l.score.overallScore}`} tone="primary" />
          <Text style={styles.text}>Budget: ${l.buyerProfile?.maxBudget?.toLocaleString() ?? '—'}</Text>
          <MobileButton title="View Buyer Profile" variant="secondary" onPress={() => router.push(`/lead/${l.id}`)} />
        </MobileCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  text: { color: colors.textMuted, fontSize: 13, marginVertical: 6 },
});
