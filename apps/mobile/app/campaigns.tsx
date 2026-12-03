import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import type { Campaign } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading } from '../src/ui';

export default function MobileCampaignsScreen() {
  const { api } = useMobileAuth();
  const router = useRouter();
  const [items, setItems] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await api.listCampaigns();
      setItems(r.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load campaigns');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && items.length === 0) return <MobileLoading label="Loading campaigns..." />;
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
      {items.map((c) => (
        <MobileCard key={c.id} title={c.name} subtitle={`${c.channel} • ${c.status}`}>
          <MobileBadge label={`Pending Approvals: ${c.pendingApprovalCount}`} tone="warning" />
          <Text style={styles.text}>{c.goal}</Text>
          <MobileButton title="Campaign Details" variant="secondary" onPress={() => router.push(`/campaign/${c.id}`)} />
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
