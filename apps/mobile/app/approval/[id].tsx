import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { colors, radii } from '@leadpilot/design-system';
import type { ApprovalRequest } from '@leadpilot/shared-types';
import { useMobileAuth } from '../../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../../src/ui';

export default function MobileApprovalDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, hasPermission } = useMobileAuth();
  const [item, setItem] = useState<ApprovalRequest | null>(null);
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const list = await api.listApprovals();
      const found = list.items.find((a) => a.id === id) ?? null;
      setItem(found);
      if (found) {
        setSubject(found.subject ?? '');
        setContent(found.content);
      } else {
        setError('Approval request not found in active workspace');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setRefreshing(false);
    }
  }, [api, id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveEdits() {
    if (!item) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const updated = await api.editApprovalPayload(item.id, { subject: subject || undefined, content });
      setItem(updated);
      setNotice(`Payload updated (v${updated.payloadVersion}). Previous approvals are invalidated automatically.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save payload edits');
    } finally {
      setBusy(false);
    }
  }

  async function decide(decision: 'APPROVE' | 'REJECT') {
    if (!item) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const updated = await api.decideApproval(item.id, decision, `${decision === 'APPROVE' ? 'Approved' : 'Rejected'} on mobile`);
      setItem(updated);
      setNotice(`Approval status: ${updated.status}`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Approval decision failed');
    } finally {
      setBusy(false);
    }
  }

  async function execute() {
    if (!item) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const updated = await api.executeApproval(item.id, `mobile-${item.id}-${Date.now()}`);
      setItem(updated);
      setNotice(`Executed (${updated.status}) via ${updated.executionMode} provider.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Execution failed');
    } finally {
      setBusy(false);
    }
  }

  if (!item && !error) return <MobileLoading label="Loading approval payload..." />;
  if (error || !item) return <MobileError message={error ?? 'Not found'} onRetry={load} />;

  const editable = hasPermission('APPROVALS_DECIDE') && item.status !== 'COMPLETED' && item.status !== 'EXECUTING';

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
      <MobileBadge label={`${item.status} • ${item.executionMode}`} tone={item.status === 'COMPLETED' ? 'success' : 'warning'} />
      <Text style={styles.title}>{item.channel} → {item.leadName}</Text>

      {notice ? <MobileNotice message={notice} /> : null}
      {actionError ? <MobileNotice message={actionError} tone="error" /> : null}
      {item.suppressionBlocked ? <MobileNotice message="Suppression guard active: recipient marked Do Not Contact." tone="error" /> : null}

      <MobileCard title="Exact Recipient & Verification">
        <Text style={styles.line}>Recipient: {item.recipientAddress}</Text>
        <Text style={styles.line}>Consent Status: {item.consentStatus}</Text>
        <Text style={styles.line}>Payload Hash v{item.payloadVersion}: {item.payloadHash.slice(0, 20)}…</Text>
      </MobileCard>

      <MobileCard title="Exact Message / Script Content">
        {editable ? (
          <View style={{ gap: 8 }}>
            {item.channel === 'EMAIL' ? (
              <TextInput
                value={subject}
                onChangeText={setSubject}
                placeholder="Subject"
                placeholderTextColor={colors.textSubtle}
                style={styles.input}
              />
            ) : null}
            <TextInput
              value={content}
              onChangeText={setContent}
              multiline
              numberOfLines={5}
              placeholder="Outbound content"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
            <MobileButton title="Save Edits (Invalidates Prior Approval)" variant="secondary" disabled={busy} onPress={() => void saveEdits()} />
          </View>
        ) : (
          <>
            {item.subject ? <Text style={styles.subject}>{item.subject}</Text> : null}
            <Text style={styles.payload}>{item.content}</Text>
          </>
        )}
      </MobileCard>

      <View style={styles.gap}>
        {hasPermission('APPROVALS_DECIDE') && (item.status === 'PENDING' || item.status === 'INVALIDATED') ? (
          <>
            <MobileButton
              title={busy ? 'Submitting...' : 'Approve Exact Payload'}
              variant="success"
              disabled={busy || item.suppressionBlocked}
              onPress={() => void decide('APPROVE')}
            />
            <MobileButton title="Reject" variant="danger" disabled={busy} onPress={() => void decide('REJECT')} />
          </>
        ) : null}

        {hasPermission('OUTBOUND_EXECUTE') && item.status === 'APPROVED' ? (
          <MobileButton
            title={busy ? 'Executing...' : `Execute via ${item.executionMode} Adapter`}
            disabled={busy}
            onPress={() => void execute()}
          />
        ) : null}
      </View>

      {item.providerResult ? <Text style={styles.result}>{item.providerResult}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  title: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  line: { color: colors.textSecondary, fontSize: 13, marginBottom: 4 },
  subject: { color: colors.textPrimary, fontWeight: '700', marginBottom: 6 },
  payload: { color: colors.textSecondary, fontSize: 13, lineHeight: 20 },
  input: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    padding: 12,
  },
  gap: { gap: 10 },
  result: { color: '#FFFFFF', backgroundColor: '#111111', borderWidth: 1, borderColor: '#292929', padding: 12, borderRadius: radii.md, fontSize: 12 },
});
