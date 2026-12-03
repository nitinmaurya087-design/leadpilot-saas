import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '@leadpilot/design-system';
import type { WorkspaceSummary } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../src/ui';

type BillingState = Awaited<ReturnType<ReturnType<typeof useMobileAuth>['api']['getBilling']>>;

export default function MobileBillingScreen() {
  const { api, hasPermission } = useMobileAuth();
  const [data, setData] = useState<BillingState | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await api.getBilling();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load billing entitlements');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  async function selectPlan(planCode: WorkspaceSummary['planCode']) {
    setBusyPlan(planCode);
    setError(null);
    setNotice(null);
    try {
      await api.switchDemoPlan(planCode);
      await load();
      setNotice(`Demo entitlement switched to ${planCode} (no real charge).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch plan');
    } finally {
      setBusyPlan(null);
    }
  }

  if (loading && !data) return <MobileLoading label="Loading plan & usage quotas..." />;
  if (error && !data) return <MobileError message={error} onRetry={load} />;
  if (!data) return null;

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

      <View style={styles.row}>
        <MobileBadge label={data.billingAdapter} tone="cyan" />
        <MobileBadge label={`PLAN: ${data.planName}`} tone="success" />
      </View>

      <MobileCard title="Workspace Usage Quotas" subtitle={data.note}>
        <Text style={styles.line}>Seats: {data.quotas.seatsUsed} / {data.quotas.seatsLimit}</Text>
        <Text style={styles.line}>Leads: {data.quotas.leadsUsed} / {data.quotas.leadsLimit}</Text>
        <Text style={styles.line}>Campaigns: {data.quotas.campaignsUsed} / {data.quotas.campaignsLimit}</Text>
        <Text style={styles.line}>AI Agent Runs: {data.quotas.aiRunsUsed} / {data.quotas.aiRunsLimit}</Text>
      </MobileCard>

      {data.availablePlans.map((p) => (
        <MobileCard key={p.code} title={p.name} subtitle={p.monthlyDisplayPrice}>
          {p.highlights.map((h) => (
            <Text key={h} style={styles.line}>• {h}</Text>
          ))}
          {p.code === data.planCode ? (
            <MobileBadge label="CURRENT PLAN" tone="success" />
          ) : hasPermission('BILLING_MANAGE') ? (
            <MobileButton
              title={busyPlan === p.code ? 'Updating...' : 'Select Demo Plan (No Charge)'}
              variant="secondary"
              disabled={busyPlan === p.code}
              onPress={() => void selectPlan(p.code)}
            />
          ) : null}
        </MobileCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  line: { color: colors.textSecondary, fontSize: 13, marginBottom: 4 },
});
