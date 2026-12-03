import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import type { CallRecord } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../src/ui';

export default function MobileCallsScreen() {
  const { api } = useMobileAuth();
  const { leadId } = useLocalSearchParams<{ leadId?: string }>();
  const router = useRouter();
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await api.listCalls();
      setCalls(r.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load calls');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  async function prepareNextCall() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const leads = await api.listLeads();
      const target = (leadId ? leads.items.find((l) => l.id === leadId) : null) ?? leads.items.find((l) => !l.doNotContact && l.phone) ?? leads.items[0];
      if (!target) {
        setError('Add a client with a phone number first before preparing a call.');
        return;
      }
      const res = await api.prepareCall({ leadId: target.id });
      setCalls((prev) => [res.call, ...prev]);
      setNotice(`Call script prepared for ${target.fullName}. Review and approve before calling.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to prepare call');
    } finally {
      setBusy(false);
    }
  }

  if (loading && calls.length === 0) return <MobileLoading label="Loading calls..." />;
  if (error && calls.length === 0) return <MobileError message={error} onRetry={load} />;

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
      <MobileBadge label="TWILIO NOT CONFIGURED • SCRIPT PREP ONLY" tone="warning" />
      {error ? <MobileNotice message={error} tone="error" /> : null}
      {notice ? <MobileNotice message={notice} /> : null}

      <MobileButton
        title={busy ? 'Preparing Script...' : '+ Prepare Call Script (Approval Gate)'}
        disabled={busy}
        onPress={() => void prepareNextCall()}
      />

      {calls.map((c) => (
        <MobileCard key={c.id} title={`${c.direction}: ${c.leadName}`} subtitle={`${c.phoneNumber} • ${c.status}`}>
          <Text style={styles.text}>{c.aiSummary ?? c.script}</Text>
          <MobileButton title="Call Details & Transcript" variant="secondary" onPress={() => router.push(`/call/${c.id}`)} />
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
