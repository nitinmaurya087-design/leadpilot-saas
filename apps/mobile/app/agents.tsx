import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radii } from '@leadpilot/design-system';
import type { AgentRun, Lead } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../src/ui';

const AGENT_TYPES: AgentRun['agentType'][] = [
  'RESEARCH_AGENT',
  'LEAD_DISCOVERY_AGENT',
  'LEAD_ENRICHMENT_AGENT',
  'LEAD_QUALIFICATION_AGENT',
  'OUTREACH_WRITER_AGENT',
  'EMAIL_REPLY_INTELLIGENCE_AGENT',
  'SALES_ASSISTANT_AGENT',
  'CALLING_INTELLIGENCE_AGENT',
  'WORKFLOW_ASSISTANT_AGENT',
  'ANALYTICS_ASSISTANT_AGENT',
];

export default function MobileAgentsScreen() {
  const { api } = useMobileAuth();
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<AgentRun['agentType']>('LEAD_QUALIFICATION_AGENT');
  const [selectedLeadId, setSelectedLeadId] = useState<string>('');
  const [promptInput, setPromptInput] = useState('Evaluate lead readiness and recommend compliant next steps.');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [runsRes, leadsRes] = await Promise.all([api.listAgentRuns(), api.listLeads({ pageSize: 20 })]);
      setRuns(runsRes.items);
      setLeads(leadsRes.items);
      if (!selectedLeadId && leadsRes.items.length > 0) {
        setSelectedLeadId(leadsRes.items[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load AI agent runs');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api, selectedLeadId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function triggerAgent() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const run = await api.runAgent(selectedAgent, selectedLeadId || undefined, promptInput.trim() || undefined);
      setRuns((prev) => [run, ...prev]);
      setNotice(`${run.agentType} completed via ${run.provider} (${run.tokensUsed} tokens).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Agent run failed');
    } finally {
      setBusy(false);
    }
  }

  if (loading && runs.length === 0) return <MobileLoading label="Loading AI specialist agents..." />;
  if (error && runs.length === 0) return <MobileError message={error} onRetry={load} />;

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

      <MobileCard title="Run AI Specialist Agent" subtitle="Draft & insight only — outbound actions require Human Approval">
        <View style={styles.chipWrap}>
          {AGENT_TYPES.map((type) => (
            <View key={type} style={styles.chipBtn}>
              <MobileButton
                title={type.replace('_AGENT', '').replaceAll('_', ' ')}
                variant={selectedAgent === type ? 'primary' : 'secondary'}
                onPress={() => setSelectedAgent(type)}
              />
            </View>
          ))}
        </View>
        {leads.length > 0 ? (
          <View style={styles.chipWrap}>
            {leads.slice(0, 4).map((l) => (
              <View key={l.id} style={styles.chipBtn}>
                <MobileButton
                  title={l.fullName}
                  variant={selectedLeadId === l.id ? 'primary' : 'secondary'}
                  onPress={() => setSelectedLeadId(l.id)}
                />
              </View>
            ))}
          </View>
        ) : null}
        <TextInput
          value={promptInput}
          onChangeText={setPromptInput}
          placeholder="Optional instruction..."
          placeholderTextColor={colors.textSubtle}
          style={styles.input}
        />
        <MobileButton title={busy ? 'Running Agent...' : `Execute ${selectedAgent}`} disabled={busy} onPress={() => void triggerAgent()} />
      </MobileCard>

      {runs.map((run) => (
        <MobileCard key={run.id} title={run.agentType} subtitle={`${run.provider} • ${run.promptVersion}`}>
          <View style={styles.row}>
            <MobileBadge label={run.status} tone={run.status === 'COMPLETED' ? 'success' : 'danger'} />
            <MobileBadge label={run.isSimulated ? 'SIMULATED' : 'LIVE'} tone="warning" />
            <MobileBadge label={`${run.tokensUsed} tok • ${run.durationMs}ms`} tone="cyan" />
          </View>
          <Text style={styles.line}>{run.inputSummary}</Text>
          <Text style={styles.json}>{JSON.stringify(run.outputJson)}</Text>
        </MobileCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  chipWrap: { gap: 6, marginBottom: 10 },
  chipBtn: { marginBottom: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  input: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    padding: 12,
    marginBottom: 10,
  },
  line: { color: colors.textSecondary, fontSize: 12, marginBottom: 4 },
  json: { color: colors.textMuted, fontSize: 11, fontFamily: 'Courier' },
});
