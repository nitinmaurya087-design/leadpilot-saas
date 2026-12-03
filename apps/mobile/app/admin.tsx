import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '@leadpilot/design-system';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../src/ui';

type AdminOverview = Awaited<ReturnType<ReturnType<typeof useMobileAuth>['api']['getAdminOverview']>>;

export default function MobileAdminScreen() {
  const { api, session, hasPermission } = useMobileAuth();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [exportSummary, setExportSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await api.getAdminOverview();
      setOverview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleKillSwitch(enabled: boolean) {
    if (!session?.activeWorkspace.id) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api.toggleKillSwitch(session.activeWorkspace.id, enabled);
      await load();
      setNotice(`Emergency kill switch ${enabled ? 'ACTIVATED' : 'CLEARED'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kill switch action failed');
    } finally {
      setBusy(false);
    }
  }

  async function exportPrivacyBundle() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const bundle = await api.exportComplianceBundle();
      setExportSummary(
        `Export Job ${bundle.exportJobId.slice(0, 8)} • ${bundle.leadCount} lead records • ${bundle.auditEventCount} audit entries (${new Date(bundle.generatedAt).toLocaleTimeString()})`,
      );
      setNotice('GDPR/DPDP compliance export recorded in audit log.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Privacy export failed');
    } finally {
      setBusy(false);
    }
  }

  if (loading && !overview) return <MobileLoading label="Loading Admin & Compliance..." />;
  if (error && !overview) return <MobileError message={error} onRetry={load} />;
  if (!overview) return null;

  const activeTenant = overview.tenants.find((t) => t.id === session?.activeWorkspace.id) ?? overview.tenants[0];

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

      <MobileCard title="System Safety & Emergency Kill Switch">
        <View style={styles.row}>
          <MobileBadge label={`Health: ${overview.systemHealth.status}`} tone="success" />
          <MobileBadge label={`AI: ${overview.systemHealth.aiProvider}`} tone="cyan" />
          <MobileBadge label={overview.systemHealth.externalOutboundEnabled ? 'EXTERNAL ON' : 'EXTERNAL OFF'} tone="warning" />
        </View>
        {activeTenant ? (
          <View style={styles.gap}>
            <Text style={styles.line}>
              Active Workspace: {activeTenant.workspaceName} ({activeTenant.leadCount} leads)
            </Text>
            <MobileBadge
              label={activeTenant.emergencyKillSwitch ? 'KILL SWITCH ACTIVE' : 'KILL SWITCH OFF'}
              tone={activeTenant.emergencyKillSwitch ? 'danger' : 'success'}
            />
            {hasPermission('TEAM_ADMIN') || hasPermission('PLATFORM_ADMIN') ? (
              <MobileButton
                title={activeTenant.emergencyKillSwitch ? 'Deactivate Kill Switch' : 'Activate Emergency Kill Switch'}
                variant="danger"
                disabled={busy}
                onPress={() => void toggleKillSwitch(!activeTenant.emergencyKillSwitch)}
              />
            ) : null}
          </View>
        ) : null}
      </MobileCard>

      <MobileCard title="Privacy & Compliance Export (DPDP / GDPR)">
        <MobileButton title={busy ? 'Preparing Bundle...' : 'Run Workspace Privacy Export'} variant="secondary" disabled={busy} onPress={() => void exportPrivacyBundle()} />
        {exportSummary ? <Text style={styles.summary}>{exportSummary}</Text> : null}
      </MobileCard>

      <MobileCard title={`Immutable Audit Log (${overview.auditLogs.length})`}>
        {overview.auditLogs.slice(0, 12).map((log) => (
          <View key={log.id} style={styles.logItem}>
            <Text style={styles.logTitle}>{log.action} ({log.resourceType})</Text>
            <Text style={styles.muted}>{log.actorEmail} • {new Date(log.createdAt).toLocaleString()}</Text>
          </View>
        ))}
      </MobileCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  gap: { gap: 8 },
  line: { color: colors.textSecondary, fontSize: 13 },
  summary: { color: colors.textPrimary, fontSize: 12, marginTop: 8 },
  logItem: { borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: 6, marginTop: 6 },
  logTitle: { color: colors.textPrimary, fontSize: 12, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: 11 },
});
