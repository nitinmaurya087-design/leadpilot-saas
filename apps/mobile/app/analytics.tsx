import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '@leadpilot/design-system';
import type { AnalyticsOverview } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileCard, MobileError, MobileLoading } from '../src/ui';

export default function MobileAnalyticsScreen() {
  const { api, session } = useMobileAuth();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await api.getAnalytics();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) return <MobileLoading label="Computing analytics..." />;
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
      <View style={styles.row}>
        <MobileBadge label={`Workspace: ${session?.activeWorkspace.name ?? 'Demo'}`} tone="cyan" />
        <MobileBadge label="DEMO vs LIVE SEPARATED" tone="warning" />
      </View>

      <MobileCard title="Lead &amp; Conversion Overview">
        <Text style={styles.metric}>Total Leads: {data.leads.total} (Qualified: {data.leads.qualified})</Text>
        <Text style={styles.metric}>Buyers: {data.leads.buyers} • Sellers: {data.leads.sellers} • Other: {data.leads.investorsAndOthers}</Text>
        <Text style={styles.metric}>Avg Score: {data.leads.avgScore} • Avg Completeness: {data.leads.avgCompleteness}%</Text>
        <Text style={styles.metric}>Open Deals: {data.sales.openDeals} • Won Deals: {data.sales.wonDeals} • Meetings: {data.sales.meetingsScheduled}</Text>
        <Text style={styles.metric}>Pipeline Value: ${data.sales.totalPipelineValue.toLocaleString()} (Weighted: ${data.sales.weightedForecastValue.toLocaleString()})</Text>
      </MobileCard>

      <MobileCard title="Execution Mode Breakdown (Simulated vs Live)">
        <Text style={styles.metric}>Demo Leads: {data.executionModeBreakdown.demoLeads} • Live Leads: {data.executionModeBreakdown.liveLeads}</Text>
        <Text style={styles.metric}>Simulated Emails: {data.executionModeBreakdown.demoSimulatedEmails} • Live Sent: {data.executionModeBreakdown.liveSentEmails}</Text>
        <Text style={styles.metric}>Simulated Calls: {data.executionModeBreakdown.demoSimulatedCalls} • Live Calls: {data.executionModeBreakdown.liveCompletedCalls}</Text>
      </MobileCard>

      <MobileCard title="Approvals &amp; AI Runs">
        <Text style={styles.metric}>Pending Approvals: {data.approvals.pending}</Text>
        <Text style={styles.metric}>Approved / Completed: {data.approvals.approved} / {data.approvals.completed}</Text>
        <Text style={styles.metric}>Rejected / Invalidated / Failed: {data.approvals.rejected} / {data.approvals.invalidated} / {data.approvals.failed}</Text>
        <Text style={styles.metric}>AI Agent Runs: {data.ai.totalAgentRuns} ({data.ai.activeProvider})</Text>
      </MobileCard>

      <MobileCard title="Lead Source Attribution">
        {data.bySource.map((src) => (
          <Text key={src.source} style={styles.metric}>
            • {src.source}: {src.count}
          </Text>
        ))}
      </MobileCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { color: colors.textSecondary, fontSize: 13, marginBottom: 6 },
});
