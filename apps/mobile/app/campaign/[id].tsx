import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import type { Campaign } from '@leadpilot/shared-types';
import { useMobileAuth } from '../../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../../src/ui';

export default function MobileCampaignDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useMobileAuth();
  const router = useRouter();
  const [camp, setCamp] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await api.listCampaigns();
      const found = r.items.find((c) => c.id === id) ?? r.items[0] ?? null;
      setCamp(found);
      if (!found) setError('Campaign not found');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load campaign');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api, id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function generateApprovals() {
    if (!camp) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.generateCampaignApprovals(camp.id);
      setCamp(res.campaign);
      setNotice(`Generated ${res.createdApprovals} approval request(s). Review before sending.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate approvals');
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(status: Campaign['status']) {
    if (!camp) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.updateCampaignStatus(camp.id, status);
      setCamp(updated);
      setNotice(`Campaign status updated to ${updated.status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update campaign status');
    } finally {
      setBusy(false);
    }
  }

  if (loading && !camp) return <MobileLoading label="Loading campaign..." />;
  if (error && !camp) return <MobileError message={error} onRetry={load} />;
  if (!camp) return null;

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
      <MobileBadge label={camp.status} tone="warning" />
      <Text style={styles.title}>{camp.name}</Text>

      {error ? <MobileNotice message={error} tone="error" /> : null}
      {notice ? <MobileNotice message={notice} /> : null}

      <MobileCard title="Settings & Guardrails">
        <Text style={styles.line}>Goal: {camp.goal}</Text>
        <Text style={styles.line}>Quiet Hours: {camp.quietHoursStart} – {camp.quietHoursEnd}</Text>
        <Text style={styles.line}>Daily Limit: {camp.dailyLimit} • Test Mode: {String(camp.testMode)}</Text>
        <Text style={styles.line}>Pending Approvals: {camp.pendingApprovalCount}</Text>
      </MobileCard>

      <MobileButton
        title={busy ? 'Generating Drafts...' : 'Generate Campaign Approval Drafts'}
        disabled={busy}
        onPress={() => void generateApprovals()}
      />
      {camp.status === 'PAUSED' ? (
        <MobileButton title="Resume Campaign" variant="secondary" disabled={busy} onPress={() => void setStatus('ACTIVE')} />
      ) : camp.status !== 'ARCHIVED' ? (
        <MobileButton title="Pause Campaign" variant="secondary" disabled={busy} onPress={() => void setStatus('PAUSED')} />
      ) : null}
      {camp.status !== 'ARCHIVED' ? (
        <MobileButton title="Archive Campaign" variant="danger" disabled={busy} onPress={() => void setStatus('ARCHIVED')} />
      ) : null}
      <MobileButton title="Open Approval Center" variant="secondary" onPress={() => router.push('/(tabs)/approvals')} />

      {camp.steps.map((s) => (
        <MobileCard key={s.id} title={`Step ${s.stepOrder} (${s.channel})`} subtitle={`Delay: ${s.delayHours}h • Approval Required`}>
          <Text style={styles.line}>{s.subjectTemplate}</Text>
          <Text style={styles.line}>{s.bodyTemplate}</Text>
        </MobileCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  title: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  line: { color: colors.textSecondary, fontSize: 13, marginBottom: 4 },
});
