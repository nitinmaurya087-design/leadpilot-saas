import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import type { NotificationItem } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../src/ui';

export default function MobileNotificationsScreen() {
  const { api } = useMobileAuth();
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [prefs, setPrefs] = useState<Record<string, unknown>>({
    approvalAlerts: true,
    taskReminders: true,
    meetingReminders: true,
    workflowFailures: true,
    digestFrequency: 'IMMEDIATE',
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [r, p] = await Promise.all([
        api.listNotifications(),
        api.getNotificationPreferences().catch(() => null),
      ]);
      setItems(r.items);
      if (p) setPrefs(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  async function togglePref(key: string) {
    setError(null);
    try {
      const next = { ...prefs, [key]: !Boolean(prefs[key]) };
      const saved = await api.updateNotificationPreferences(next);
      setPrefs(saved);
      setNotice('Notification preferences updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save preferences');
    }
  }

  useEffect(() => {
    void load();
  }, [load]);

  async function markAndReview(item: NotificationItem) {
    try {
      if (!item.read) {
        const updated = await api.markNotificationRead(item.id);
        setItems((prev) => prev.map((x) => (x.id === item.id ? updated : x)));
      }
      router.push('/(tabs)/approvals');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update notification');
    }
  }

  if (loading && items.length === 0) return <MobileLoading label="Loading notifications..." />;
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
      {notice ? <MobileNotice message={notice} /> : null}
      {error ? <MobileNotice message={error} tone="error" /> : null}
      <MobileCard title="In-App vs Push Status">
        <View style={{ gap: 6 }}>
          <MobileBadge label="IN-APP NOTIFICATIONS ACTIVE" tone="cyan" />
          <Text style={styles.text}>
            Notification items below are synced from PostgreSQL. Remote device push notifications (APNs / FCM) require native build push credentials and are disabled in Local Demo Mode.
          </Text>
        </View>
      </MobileCard>
      <MobileCard title="Delivery Preferences">
        <View style={{ gap: 8 }}>
          {(
            [
              ['approvalAlerts', 'Approval Alerts'],
              ['taskReminders', 'Task Reminders'],
              ['meetingReminders', 'Meeting Reminders'],
              ['workflowFailures', 'Workflow Failures'],
            ] as const
          ).map(([k, label]) => (
            <MobileButton
              key={k}
              title={`${label}: ${prefs[k] ? 'ON' : 'OFF'}`}
              variant={prefs[k] ? 'primary' : 'secondary'}
              onPress={() => void togglePref(k)}
            />
          ))}
        </View>
      </MobileCard>
      {items.map((n) => (
        <MobileCard key={n.id} title={n.title} subtitle={n.type}>
          <MobileBadge label={n.read ? 'READ' : 'UNREAD'} tone={n.read ? 'cyan' : 'warning'} />
          <Text style={styles.text}>{n.body}</Text>
          <MobileButton
            title="Review (Never Auto-Approves)"
            variant="secondary"
            onPress={() => void markAndReview(n)}
          />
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
