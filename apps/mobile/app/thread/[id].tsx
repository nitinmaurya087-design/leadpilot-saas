import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, radii } from '@leadpilot/design-system';
import type { ConversationThread } from '@leadpilot/shared-types';
import { useMobileAuth } from '../../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../../src/ui';

export default function MobileThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useMobileAuth();
  const router = useRouter();
  const [thread, setThread] = useState<ConversationThread | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [simMessage, setSimMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await api.listConversations();
      const found = res.items.find((t) => t.id === id) ?? res.items[0] ?? null;
      setThread(found);
      if (found) {
        setReplyDraft((prev) => prev || found.suggestedReply || '');
      } else {
        setError('Conversation not found');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversation');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api, id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function queueSuggestedReply() {
    if (!thread || !replyDraft.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { lead } = await api.getLead(thread.leadId);
      const recipientAddress = thread.channel === 'EMAIL' ? lead.email : lead.phone || lead.email;
      if (!recipientAddress) {
        setError(
          thread.channel === 'EMAIL'
            ? 'This lead has no saved email address. Add one before queueing a reply.'
            : 'This lead has no saved phone number or email. Add contact details before queueing a reply.'
        );
        return;
      }
      await api.createApprovalDraft({
        leadId: thread.leadId,
        channel: thread.channel,
        actionType: thread.channel === 'EMAIL' ? 'EMAIL_SEND' : 'CALL_OUTBOUND',
        recipientAddress,
        subject: thread.channel === 'EMAIL' ? `Re: ${thread.subject}` : undefined,
        content: replyDraft.trim(),
        aiRationale: 'Queued from mobile unified inbox thread review.',
      });
      setNotice('Reply queued in Approval Center. Review & approve before send.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to queue reply');
    } finally {
      setBusy(false);
    }
  }

  async function simulateReply() {
    if (!thread || !simMessage.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.simulateInboundReply(thread.leadId, simMessage.trim(), thread.channel);
      setThread(updated);
      setSimMessage('');
      setNotice('Simulated inbound reply recorded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to simulate reply');
    } finally {
      setBusy(false);
    }
  }

  if (loading && !thread) return <MobileLoading label="Loading conversation..." />;
  if (error && !thread) return <MobileError message={error} onRetry={load} />;
  if (!thread) return null;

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
      <MobileBadge label={thread.isSimulated ? 'SIMULATED THREAD' : 'LIVE THREAD'} tone="warning" />
      <Text style={styles.title}>{thread.leadName}</Text>

      {error ? <MobileNotice message={error} tone="error" /> : null}
      {notice ? <MobileNotice message={notice} /> : null}

      {thread.messages.map((m) => (
        <MobileCard key={m.id} title={`${m.direction} • ${m.sender}`} subtitle={m.status}>
          <Text style={styles.body}>{m.body}</Text>
        </MobileCard>
      ))}

      <MobileCard title="Draft Reply (Approval Required)">
        <View style={{ gap: 8 }}>
          <TextInput
            value={replyDraft}
            onChangeText={setReplyDraft}
            multiline
            numberOfLines={4}
            placeholder="Write or refine suggested reply..."
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <MobileButton title={busy ? 'Queueing...' : 'Send to Approval Queue'} disabled={busy || !replyDraft.trim()} onPress={() => void queueSuggestedReply()} />
          <MobileButton title="Open Approval Center" variant="secondary" onPress={() => router.push('/(tabs)/approvals')} />
        </View>
      </MobileCard>

      <MobileCard title="Simulate Inbound Client Reply (Demo)">
        <View style={{ gap: 8 }}>
          <TextInput
            value={simMessage}
            onChangeText={setSimMessage}
            placeholder="Simulate what the lead replied..."
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <MobileButton title="Simulate Inbound Reply" variant="secondary" disabled={busy || !simMessage.trim()} onPress={() => void simulateReply()} />
        </View>
      </MobileCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  title: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  body: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  input: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    padding: 12,
  },
});
