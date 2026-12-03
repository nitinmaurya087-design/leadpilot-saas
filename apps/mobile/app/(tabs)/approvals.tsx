import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import type { ApprovalRequest } from '@leadpilot/shared-types';
import { useMobileAuth } from '../../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading } from '../../src/ui';

export default function MobileApprovalsTab() {
  const { api, session, readWithCache } = useMobileAuth();
  const router = useRouter();
  const [items, setItems] = useState<ApprovalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await readWithCache(`approvals-${session?.activeWorkspace.id}`, () => api.listApprovals());
      setItems(res.data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load approvals');
    } finally {
      setLoading(false);
    }
  }, [api, session?.activeWorkspace.id, readWithCache]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <MobileLoading label="Loading Human Approval Queue..." />;
  if (error && items.length === 0) return <MobileError message={error} onRetry={load} />;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
    >
      <MobileBadge label="EXPLICIT APPROVAL REQUIRED BEFORE DISPATCH" tone="warning" />
      {items.map((a) => (
        <MobileCard key={a.id} title={`${a.channel}: ${a.leadName}`} subtitle={`To: ${a.recipientAddress}`}>
          <View style={styles.row}>
            <MobileBadge
              label={a.status}
              tone={a.status === 'COMPLETED' ? 'success' : a.status === 'PENDING' ? 'warning' : 'danger'}
            />
            <MobileBadge label={a.executionMode} tone="cyan" />
          </View>
          <Text style={styles.preview} numberOfLines={3}>{a.subject ? `${a.subject}\n` : ''}{a.content}</Text>
          <MobileButton title="Inspect Exact Payload & Decide" onPress={() => router.push(`/approval/${a.id}`)} />
        </MobileCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  preview: { color: colors.textSecondary, fontSize: 12, marginBottom: 10 },
});
