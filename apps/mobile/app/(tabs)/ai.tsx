import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, radii } from '@leadpilot/design-system';
import type { AgentRun, Lead } from '@leadpilot/shared-types';
import { useMobileAuth } from '../../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../../src/ui';

type DraftMode = 'WHATSAPP' | 'EMAIL' | 'FOLLOW_UP';
type ToneMode = 'FRIENDLY' | 'PROFESSIONAL' | 'FORMAL';

export default function MobileAiAssistantTab() {
  const { api } = useMobileAuth();
  const router = useRouter();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [mode, setMode] = useState<DraftMode>('WHATSAPP');
  const [tone, setTone] = useState<ToneMode>('FRIENDLY');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [rationale, setRationale] = useState('');
  const [recentRuns, setRecentRuns] = useState<AgentRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [leadsRes, runsRes] = await Promise.all([
        api.listLeads({ pageSize: 15 }),
        api.listAgentRuns().catch(() => ({ items: [] as AgentRun[] })),
      ]);
      setLeads(leadsRes.items);
      setSelectedLead((prev) => prev ?? leadsRes.items[0] ?? null);
      setRecentRuns(runsRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load AI assistant workspace');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  async function generateDraft() {
    if (!selectedLead) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const goal =
        mode === 'WHATSAPP'
          ? 'concise WhatsApp check-in and consultation scheduling'
          : mode === 'FOLLOW_UP'
            ? 'polite follow-up with next-step options'
            : 'personalized consultation email';
      const draft = await api.generateAiEmailDraft({
        leadId: selectedLead.id,
        channel: mode === 'WHATSAPP' ? 'WHATSAPP' : 'EMAIL',
        tone,
        goal,
      });
      if (mode === 'WHATSAPP') {
        setSubject('');
        setMessage(draft.body);
      } else {
        setSubject(draft.subject);
        setMessage(draft.body);
      }
      setRationale(draft.rationale);
      setNotice(`${mode === 'WHATSAPP' ? 'WhatsApp' : mode === 'FOLLOW_UP' ? 'Follow-up' : 'Email'} draft generated via ${draft.provider}. Nothing sends until approved.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate AI draft');
    } finally {
      setBusy(false);
    }
  }

  async function runQualificationInsight() {
    if (!selectedLead) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const insights = await api.generateLeadInsights(selectedLead.id);
      setSelectedLead((prev) => (prev && prev.id === selectedLead.id ? { ...prev, aiSummary: insights.summary } : prev));
      setNotice(`${insights.nextBestAction || insights.summary} (${insights.provider} • ${insights.tokensUsed} tokens)`);
      const refreshedRuns = await api.listAgentRuns().catch(() => null);
      if (refreshedRuns) setRecentRuns(refreshedRuns.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate AI lead insights');
    } finally {
      setBusy(false);
    }
  }

  async function sendToApprovalQueue() {
    if (!selectedLead) return;
    const isWhatsApp = mode === 'WHATSAPP';
    const recipient = isWhatsApp ? selectedLead.phone || selectedLead.email : selectedLead.email;
    if (!recipient) {
      setError(
        isWhatsApp
          ? 'This lead needs a phone number or email before creating a WhatsApp approval draft.'
          : 'This lead needs an email address before creating an email approval draft.'
      );
      return;
    }
    if (!message.trim()) {
      setError('Generate or write a message draft first.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const approval = await api.createApprovalDraft({
        leadId: selectedLead.id,
        channel: isWhatsApp ? 'WHATSAPP' : 'EMAIL',
        actionType: isWhatsApp ? 'WHATSAPP_SEND' : 'EMAIL_SEND',
        recipientAddress: recipient,
        subject: isWhatsApp ? undefined : subject.trim() || `Follow-up for ${selectedLead.fullName}`,
        content: message.trim(),
        aiRationale: rationale || undefined,
      });
      setNotice('Draft queued for Human Approval review.');
      router.push(`/approval/${approval.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to queue approval draft');
    } finally {
      setBusy(false);
    }
  }

  if (loading && leads.length === 0) return <MobileLoading label="Loading AI Sales Assistant..." />;
  if (error && leads.length === 0) return <MobileError message={error} onRetry={load} />;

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
      <Text style={styles.title}>AI Sales Assistant</Text>
      <Text style={styles.subtitle}>
        Draft WhatsApp messages, emails, and follow-ups with next-best-action intelligence. Human approval is always mandatory.
      </Text>

      {notice ? <MobileNotice message={notice} /> : null}
      {error ? <MobileNotice message={error} tone="error" /> : null}

      <MobileCard title="1. Select Lead & View Insights" subtitle={selectedLead ? `${selectedLead.category} • Score ${selectedLead.score.overallScore}/100 (${selectedLead.score.priority})` : 'No leads'}>
        <View style={styles.chipRow}>
          {leads.slice(0, 4).map((lead) => (
            <MobileButton
              key={lead.id}
              title={lead.fullName.split(' ')[0]}
              variant={selectedLead?.id === lead.id ? 'primary' : 'secondary'}
              onPress={() => setSelectedLead(lead)}
            />
          ))}
        </View>
        {selectedLead ? (
          <View style={styles.insightBox}>
            <MobileBadge label={`NEXT ACTION: ${selectedLead.score.suggestedNextAction}`} tone="cyan" />
            <Text style={styles.bodyText}>{selectedLead.aiSummary || 'Lead readiness calculated from verified profile inputs.'}</Text>
            <MobileButton title="Generate Next-Best-Action Insight" variant="secondary" disabled={busy} onPress={() => void runQualificationInsight()} />
          </View>
        ) : null}
      </MobileCard>

      <MobileCard title="2. Draft Channel & Tone" subtitle="WhatsApp, Email, or Follow-Up Draft">
        <View style={styles.chipRow}>
          {(
            [
              ['WHATSAPP', 'WhatsApp Draft'],
              ['EMAIL', 'Email Draft'],
              ['FOLLOW_UP', 'Follow-Up Draft'],
            ] as const
          ).map(([val, lbl]) => (
            <MobileButton
              key={val}
              title={lbl}
              variant={mode === val ? 'primary' : 'secondary'}
              onPress={() => setMode(val)}
            />
          ))}
        </View>
        <View style={styles.chipRow}>
          {(
            [
              ['FRIENDLY', 'Friendly'],
              ['PROFESSIONAL', 'Balanced'],
              ['FORMAL', 'Formal'],
            ] as const
          ).map(([val, lbl]) => (
            <MobileButton
              key={val}
              title={lbl}
              variant={tone === val ? 'primary' : 'secondary'}
              onPress={() => setTone(val)}
            />
          ))}
        </View>
        <MobileButton title={busy ? 'Drafting...' : 'Generate AI Draft'} disabled={busy || !selectedLead} onPress={() => void generateDraft()} />
      </MobileCard>

      <MobileCard title="3. Review & Queue for Human Approval" subtitle="Nothing sends until explicitly approved">
        <View style={{ gap: 8 }}>
          {mode !== 'WHATSAPP' ? (
            <TextInput
              value={subject}
              onChangeText={setSubject}
              placeholder="Subject line"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
          ) : null}
          <TextInput
            value={message}
            onChangeText={setMessage}
            multiline
            numberOfLines={6}
            placeholder="AI draft or custom message..."
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          {rationale ? <Text style={styles.muted}>AI Rationale: {rationale}</Text> : null}
          <MobileButton title="Submit to Approval Queue" disabled={busy || !message.trim()} onPress={() => void sendToApprovalQueue()} />
          <MobileButton title="Open All 10 AI Specialist Agents" variant="secondary" onPress={() => router.push('/agents')} />
        </View>
      </MobileCard>

      {recentRuns.length > 0 ? (
        <MobileCard title="Recent AI Insights" subtitle="Local & auditable execution logs">
          {recentRuns.slice(0, 3).map((r) => (
            <View key={r.id} style={styles.runRow}>
              <Text style={styles.runTitle}>{r.agentType}</Text>
              <Text style={styles.muted}>{String(r.outputJson?.summary ?? r.inputSummary)}</Text>
            </View>
          ))}
        </MobileCard>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 12 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  insightBox: { gap: 8, marginTop: 4 },
  bodyText: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  muted: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  runRow: { borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: 8, marginTop: 6, gap: 2 },
  runTitle: { color: colors.textPrimary, fontSize: 12, fontWeight: '700' },
  input: {
    backgroundColor: colors.bgCanvas,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    padding: 12,
    fontSize: 14,
  },
});
