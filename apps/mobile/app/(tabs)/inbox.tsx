import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, radii } from '@leadpilot/design-system';
import type { ApprovalRequest, ConversationThread } from '@leadpilot/shared-types';
import { useMobileAuth } from '../../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading } from '../../src/ui';

export default function MobileMessagesTab() {
  const { api, session, readWithCache } = useMobileAuth();
  const router = useRouter();
  const [tab, setTab] = useState<'APPROVALS' | 'CONVERSATIONS'>('APPROVALS');
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [threads, setThreads] = useState<ConversationThread[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [appRes, convRes] = await Promise.all([
        readWithCache(`approvals-${session?.activeWorkspace.id}`, () => api.listApprovals()),
        readWithCache(`inbox-${session?.activeWorkspace.id}`, () => api.listConversations()),
      ]);
      setApprovals(appRes.data.items);
      setThreads(convRes.data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load messages');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api, session?.activeWorkspace.id, readWithCache]);

  useEffect(() => {
    void load();
  }, [load]);

  const pendingApprovals = approvals.filter((a) => a.status === 'PENDING');
  const filteredThreads = threads.filter((t) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      t.leadName.toLowerCase().includes(q) ||
      (t.aiSummary ?? '').toLowerCase().includes(q) ||
      t.messages.some((m) => m.body.toLowerCase().includes(q))
    );
  });

  if (loading && approvals.length === 0 && threads.length === 0) return <MobileLoading label="Loading Messages..." />;
  if (error && approvals.length === 0 && threads.length === 0) return <MobileError message={error} onRetry={load} />;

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
      <Text style={styles.title}>Messages &amp; Drafts</Text>
      <Text style={styles.subtitle}>Write client messages with AI help and review everything before it sends.</Text>

      <MobileButton title="+ Generate Message / Create Email Draft" onPress={() => router.push('/email-draft')} />

      <View style={styles.switchRow}>
        <View style={{ flex: 1 }}>
          <MobileButton
            title={`Review Before Sending (${pendingApprovals.length})`}
            variant={tab === 'APPROVALS' ? 'primary' : 'secondary'}
            onPress={() => setTab('APPROVALS')}
          />
        </View>
        <View style={{ flex: 1 }}>
          <MobileButton
            title={`Conversations (${threads.length})`}
            variant={tab === 'CONVERSATIONS' ? 'primary' : 'secondary'}
            onPress={() => setTab('CONVERSATIONS')}
          />
        </View>
      </View>

      {tab === 'APPROVALS' ? (
        <>
          <MobileCard
            title="Human Approval Keeps Clients Safe"
            subtitle="Nothing is sent automatically until you approve it"
          >
            <Text style={styles.summary}>
              Tap any draft below to read the exact message, edit the wording if needed, and approve or reject it.
            </Text>
          </MobileCard>

          {approvals.length === 0 ? (
            <MobileCard title="No messages waiting" subtitle="Tap '+ Generate Message / Create Email Draft' above to compose one.">
              <Text style={styles.summary}>AI drafts always appear here for your approval before anything sends.</Text>
            </MobileCard>
          ) : (
            approvals.map((a) => (
              <MobileCard key={a.id} title={a.leadName} subtitle={`${a.channel} • To ${a.recipientAddress}`}>
                <View style={styles.row}>
                  <MobileBadge
                    label={a.status === 'PENDING' ? 'Needs Your Review' : a.status}
                    tone={a.status === 'COMPLETED' ? 'success' : a.status === 'PENDING' ? 'warning' : 'danger'}
                  />
                </View>
                <Text style={styles.summary} numberOfLines={3}>
                  {a.subject ? `${a.subject}\n` : ''}
                  {a.content}
                </Text>
                <MobileButton
                  title={a.status === 'PENDING' ? 'Review Before Sending' : 'View Message Details'}
                  variant={a.status === 'PENDING' ? 'primary' : 'secondary'}
                  onPress={() => router.push(`/approval/${a.id}`)}
                />
              </MobileCard>
            ))
          )}
        </>
      ) : (
        <>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search conversations by client or message..."
            placeholderTextColor={colors.textSubtle}
            style={styles.search}
          />
          {filteredThreads.length === 0 ? (
            <MobileCard title="No conversations match" subtitle="Try another search keyword or generate a new draft.">
              <Text style={styles.summary}>Pull down to refresh recent client replies.</Text>
            </MobileCard>
          ) : (
            filteredThreads.map((t) => (
              <MobileCard key={t.id} title={t.leadName} subtitle={t.subject}>
                <MobileBadge label={t.intentClassification ? `Topic: ${t.intentClassification}` : 'Client Thread'} tone="cyan" />
                <Text style={styles.summary}>{t.aiSummary}</Text>
                <MobileButton title="Open Conversation" variant="secondary" onPress={() => router.push(`/thread/${t.id}`)} />
              </MobileCard>
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 13, marginBottom: 4 },
  switchRow: { flexDirection: 'row', gap: 8 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  search: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    padding: 12,
    fontSize: 14,
  },
  summary: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, marginVertical: 6 },
});
