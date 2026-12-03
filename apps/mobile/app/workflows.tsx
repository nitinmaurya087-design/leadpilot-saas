import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '@leadpilot/design-system';
import type { WorkflowDefinition } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../src/ui';

type ExecutionLog = {
  id: string;
  workspaceId: string;
  workflowId: string;
  workflowName: string;
  status: string;
  startedAt: string;
};

export default function MobileWorkflowsScreen() {
  const { api } = useMobileAuth();
  const [items, setItems] = useState<WorkflowDefinition[]>([]);
  const [logsByWf, setLogsByWf] = useState<Record<string, ExecutionLog[]>>({});
  const [expandedWfId, setExpandedWfId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await api.listWorkflows();
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workflows');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  async function loadLogs(workflowId: string) {
    try {
      const res = await api.listWorkflowExecutions(workflowId);
      setLogsByWf((prev) => ({ ...prev, [workflowId]: res.items }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workflow logs');
    }
  }

  async function toggleStatus(wf: WorkflowDefinition) {
    setBusyId(wf.id);
    setError(null);
    setNotice(null);
    try {
      const next = wf.status === 'PUBLISHED' ? 'PAUSED' : 'PUBLISHED';
      const updated = await api.toggleWorkflowStatus(wf.id, next);
      setItems((prev) => prev.map((x) => (x.id === wf.id ? updated : x)));
      setNotice(`Workflow "${updated.name}" set to ${updated.status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setBusyId(null);
    }
  }

  async function runWorkflow(wf: WorkflowDefinition, simulateFailure = false) {
    setBusyId(wf.id);
    setError(null);
    setNotice(null);
    try {
      const exec = await api.executeWorkflow(wf.id, simulateFailure);
      setExpandedWfId(wf.id);
      await loadLogs(wf.id);
      setNotice(
        exec.status === 'FAILED'
          ? `Simulated failure recorded (${exec.id.slice(0, 8)}). Use Retry Failed to recover.`
          : `Workflow executed cleanly (${exec.status}).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Workflow execution failed');
    } finally {
      setBusyId(null);
    }
  }

  async function retryExecution(execId: string, wfId: string) {
    setBusyId(execId);
    setError(null);
    setNotice(null);
    try {
      const retried = await api.retryWorkflowExecution(execId);
      await loadLogs(wfId);
      setNotice(`Retried execution ${retried.id.slice(0, 8)} → ${retried.status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setBusyId(null);
    }
  }

  if (loading && items.length === 0) return <MobileLoading label="Loading workflows..." />;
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

      {items.map((wf) => {
        const isExpanded = expandedWfId === wf.id;
        const logs = logsByWf[wf.id] ?? [];
        return (
          <MobileCard key={wf.id} title={wf.name} subtitle={`${wf.description} (v${wf.version})`}>
            <View style={styles.row}>
              <MobileBadge label={wf.status} tone={wf.status === 'PUBLISHED' ? 'success' : 'warning'} />
              <MobileBadge label={`${wf.nodes.length} Nodes`} tone="cyan" />
            </View>
            <View style={styles.nodes}>
              {wf.nodes.map((node) => (
                <Text key={node.id} style={styles.nodeLine}>
                  [{node.type}] {node.label}
                </Text>
              ))}
            </View>
            <View style={styles.actions}>
              <MobileButton title="Run Now" disabled={busyId === wf.id} onPress={() => void runWorkflow(wf, false)} />
              <MobileButton
                title="Test Failure"
                variant="secondary"
                disabled={busyId === wf.id}
                onPress={() => void runWorkflow(wf, true)}
              />
              <MobileButton
                title={isExpanded ? 'Hide Execution Logs' : 'Execution Logs'}
                variant="secondary"
                onPress={() => {
                  if (isExpanded) {
                    setExpandedWfId(null);
                  } else {
                    setExpandedWfId(wf.id);
                    void loadLogs(wf.id);
                  }
                }}
              />
              <MobileButton
                title={wf.status === 'PUBLISHED' ? 'Pause Workflow' : 'Publish Workflow'}
                variant="secondary"
                disabled={busyId === wf.id}
                onPress={() => void toggleStatus(wf)}
              />
            </View>
            {isExpanded ? (
              <View style={styles.logsBox}>
                <Text style={styles.logsTitle}>Execution Logs ({logs.length})</Text>
                {logs.length === 0 ? (
                  <Text style={styles.muted}>No executions recorded yet.</Text>
                ) : (
                  logs.map((exec) => (
                    <View key={exec.id} style={styles.logItem}>
                      <Text style={styles.logLine}>
                        {exec.id.slice(0, 8)} • {exec.status} • {new Date(exec.startedAt).toLocaleString()}
                      </Text>
                      {exec.status === 'FAILED' ? (
                        <MobileButton
                          title="Retry Failed Job"
                          variant="secondary"
                          disabled={busyId === exec.id}
                          onPress={() => void retryExecution(exec.id, wf.id)}
                        />
                      ) : null}
                    </View>
                  ))
                )}
              </View>
            ) : null}
          </MobileCard>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 8, flexWrap: 'wrap' },
  nodes: { marginBottom: 10, gap: 4 },
  nodeLine: { color: colors.textSecondary, fontSize: 12 },
  actions: { gap: 8 },
  logsBox: { marginTop: 12, borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: 10, gap: 8 },
  logsTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  logItem: { gap: 6, borderWidth: 1, borderColor: colors.borderSubtle, borderRadius: 10, padding: 8 },
  logLine: { color: colors.textSecondary, fontSize: 12 },
  muted: { color: colors.textMuted, fontSize: 12 },
});
