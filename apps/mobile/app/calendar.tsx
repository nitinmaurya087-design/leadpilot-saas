import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import type { MeetingEvent } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading } from '../src/ui';

export default function MobileCalendarScreen() {
  const { api } = useMobileAuth();
  const router = useRouter();
  const [meetings, setMeetings] = useState<MeetingEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await api.listTasksAndMeetings();
      setMeetings(r.meetings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load calendar');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && meetings.length === 0) return <MobileLoading label="Loading calendar..." />;
  if (error && meetings.length === 0) return <MobileError message={error} onRetry={load} />;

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
      <MobileBadge label="WORKSPACE CALENDAR • POSTGRESQL" tone="cyan" />
      <MobileButton title="Open Meetings List" variant="secondary" onPress={() => router.push('/meetings')} />
      {meetings.map((m) => (
        <MobileCard key={m.id} title={m.title} subtitle={new Date(m.startAt).toLocaleString()}>
          <Text style={styles.text}>{m.locationOrLink} • {m.timezone}</Text>
        </MobileCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  text: { color: colors.textMuted, fontSize: 12 },
});
