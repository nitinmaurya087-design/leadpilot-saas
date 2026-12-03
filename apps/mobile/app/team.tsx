import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { colors } from '@leadpilot/design-system';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileCard, MobileError, MobileLoading } from '../src/ui';

export default function MobileTeamScreen() {
  const { api } = useMobileAuth();
  const [members, setMembers] = useState<Array<{ id: string; fullName: string; email: string; role: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await api.listTeam();
      setMembers(r.members);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load team');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && members.length === 0) return <MobileLoading label="Loading team..." />;
  if (error && members.length === 0) return <MobileError message={error} onRetry={load} />;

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
      {members.map((m) => (
        <MobileCard key={m.id} title={m.fullName} subtitle={m.email}>
          <MobileBadge label={m.role} tone="primary" />
          <Text style={styles.text}>Workspace member</Text>
        </MobileCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  text: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
});
