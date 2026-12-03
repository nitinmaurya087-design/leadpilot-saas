import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import type { Deal } from '@leadpilot/shared-types';
import { useMobileAuth } from '../../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading } from '../../src/ui';

export default function MobilePipelineTab() {
  const { api, session, readWithCache } = useMobileAuth();
  const router = useRouter();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await readWithCache(`pipes-${session?.activeWorkspace.id}`, () => api.listPipelines());
      setDeals(res.data.deals);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load pipeline');
    } finally {
      setLoading(false);
    }
  }, [api, session?.activeWorkspace.id, readWithCache]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <MobileLoading label="Loading Sales Pipelines..." />;
  if (error && deals.length === 0) return <MobileError message={error} onRetry={load} />;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
    >
      {deals.map((d) => (
        <MobileCard key={d.id} title={d.title} subtitle={`${d.pipelineName} • ${d.stageName}`}>
          <MobileBadge label={`$${d.value.toLocaleString()} • ${d.probability}%`} tone="success" />
          <Text style={styles.meta}>Lead: {d.leadName} • Owner: {d.ownerName}</Text>
          <MobileButton title="View Deal Details" variant="secondary" onPress={() => router.push(`/deal/${d.id}`)} />
        </MobileCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  meta: { color: colors.textMuted, fontSize: 12, marginVertical: 8 },
});
