import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, radii } from '@leadpilot/design-system';
import type { Lead, LeadActivity, LeadStage } from '@leadpilot/shared-types';
import { useMobileAuth } from '../../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../../src/ui';

const STATUS_CHOICES: Array<{ value: LeadStage; label: string }> = [
  { value: 'NEW', label: 'New' },
  { value: 'QUALIFIED', label: 'Ready' },
  { value: 'MEETING_BOOKED', label: 'Meeting' },
  { value: 'PROPOSAL', label: 'Offer' },
  { value: 'WON', label: 'Won' },
  { value: 'LOST', label: 'Lost' },
];

export default function MobileLeadDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, hasPermission } = useMobileAuth();
  const router = useRouter();
  const [lead, setLead] = useState<Lead | null>(null);
  const [activities, setActivities] = useState<LeadActivity[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showNoteBox, setShowNoteBox] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [showFollowUp, setShowFollowUp] = useState(false);
  const [followUpTitle, setFollowUpTitle] = useState('');
  const [showStatusPicker, setShowStatusPicker] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [editOwner, setEditOwner] = useState('');
  const [editTags, setEditTags] = useState('');
  const [customVal, setCustomVal] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const res = await api.getLead(id);
      setLead(res.lead);
      setActivities(res.activities ?? []);
      setFollowUpTitle((prev) => prev || `Follow up with ${res.lead.fullName}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load lead details');
    } finally {
      setRefreshing(false);
    }
  }, [id, api]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addNote() {
    if (!lead || !noteInput.trim()) {
      setActionError('Please write a short note before saving.');
      return;
    }
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await api.addLeadNote(lead.id, noteInput.trim());
      setNoteInput('');
      setShowNoteBox(false);
      await load();
      setNotice('Note added to timeline.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save note');
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(nextStage: LeadStage) {
    if (!lead) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const updated = await api.updateLead(lead.id, { stage: nextStage });
      setLead(updated);
      setShowStatusPicker(false);
      setNotice(`Lead status changed to ${nextStage}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to change status');
    } finally {
      setBusy(false);
    }
  }

  async function scheduleFollowUp(daysFromNow: number) {
    if (!lead) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const due = new Date(Date.now() + daysFromNow * 86400000).toISOString();
      await api.createTask({
        leadId: lead.id,
        title: followUpTitle.trim() || `Follow up with ${lead.fullName}`,
        description: `Scheduled from ${lead.fullName}'s profile.`,
        priority: daysFromNow <= 1 ? 'HIGH' : 'MEDIUM',
        dueAt: due,
      });
      setShowFollowUp(false);
      setNotice('Follow-up added to Tasks.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to schedule follow-up');
    } finally {
      setBusy(false);
    }
  }

  async function saveAdvancedMetadata() {
    if (!lead) return;
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      const nextTags = editTags.trim()
        ? editTags.split(',').map((t) => t.trim()).filter(Boolean)
        : lead.tags;
      const nextCustom = { ...lead.customFields };
      if (customVal.trim()) {
        nextCustom.preApprovalAmount = customVal.trim();
      }
      const updated = await api.updateLead(lead.id, {
        assignedAgentName: editOwner.trim() || lead.assignedAgentName || undefined,
        tags: nextTags,
        customFields: nextCustom,
      });
      setLead(updated);
      setCustomVal('');
      setNotice('Advisor, tags, and custom fields updated.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update details');
    } finally {
      setBusy(false);
    }
  }

  function confirmDeleteLead() {
    if (!lead) return;
    Alert.alert(
      'Remove Lead?',
      `Are you sure you want to remove ${lead.fullName}? This moves the record to the privacy deletion log.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Remove Lead',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await api.requestLeadDeletion(lead.id, 'User confirmed lead deletion from mobile');
              router.replace('/(tabs)/leads');
            } catch (err) {
              setActionError(err instanceof Error ? err.message : 'Unable to remove lead');
              setBusy(false);
            }
          },
        },
      ]
    );
  }

  if (!lead && !error) return <MobileLoading label="Loading client profile..." />;
  if (error || !lead) return <MobileError message={error ?? 'Lead not found'} onRetry={load} />;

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
      <Text style={styles.title}>{lead.fullName}</Text>
      <Text style={styles.contactLine}>{lead.phone || 'No phone'} • {lead.email || 'No email'}</Text>
      <View style={styles.row}>
        <MobileBadge label={lead.category} tone="primary" />
        <MobileBadge label={lead.stage} tone="success" />
        {lead.doNotContact ? <MobileBadge label="Do Not Contact" tone="danger" /> : null}
      </View>

      {notice ? <MobileNotice message={notice} /> : null}
      {actionError ? <MobileNotice message={actionError} tone="error" /> : null}

      {/* Next Recommended Action */}
      <MobileCard title="Next Recommended Action" subtitle="Based on client details & consent status">
        <Text style={styles.recommended}>{lead.score.suggestedNextAction}</Text>
        {lead.aiSummary ? <Text style={[styles.contactLine, { marginTop: 6 }]}>{lead.aiSummary}</Text> : null}
        <View style={{ marginTop: 10 }}>
          <MobileButton
            title={busy ? 'Analyzing...' : 'Generate Real AI Insights'}
            variant="secondary"
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              setActionError(null);
              try {
                const ins = await api.generateLeadInsights(lead.id);
                await load();
                setNotice(`${ins.nextBestAction || ins.summary} (${ins.provider})`);
              } catch (err) {
                setActionError(err instanceof Error ? err.message : 'Unable to generate AI insights');
              } finally {
                setBusy(false);
              }
            }}
          />
        </View>
      </MobileCard>

      {/* 5 Primary Clear Actions */}
      <MobileCard title="Quick Actions" subtitle="Calls and messages always wait for your approval">
        <View style={styles.actionsGrid}>
          <View style={styles.actionHalf}>
            <MobileButton title="Call" onPress={() => router.push(`/calls?leadId=${lead.id}`)} />
          </View>
          <View style={styles.actionHalf}>
            <MobileButton title="Send Message" onPress={() => router.push(`/email-draft?leadId=${lead.id}`)} />
          </View>
          {hasPermission('LEADS_WRITE') ? (
            <>
              <View style={styles.actionHalf}>
                <MobileButton title="Add Note" variant="secondary" onPress={() => setShowNoteBox((v) => !v)} />
              </View>
              <View style={styles.actionHalf}>
                <MobileButton title="Schedule Follow-up" variant="secondary" onPress={() => setShowFollowUp((v) => !v)} />
              </View>
            </>
          ) : null}
        </View>
        {hasPermission('LEADS_WRITE') ? (
          <View style={{ marginTop: 8 }}>
            <MobileButton title="Change Status" variant="secondary" onPress={() => setShowStatusPicker((v) => !v)} />
          </View>
        ) : null}
      </MobileCard>

      {showStatusPicker ? (
        <MobileCard title="Update Lead Status">
          <View style={styles.row}>
            {STATUS_CHOICES.map((st) => (
              <View key={st.value} style={{ width: '48%' }}>
                <MobileButton
                  title={st.label}
                  variant={lead.stage === st.value ? 'primary' : 'secondary'}
                  disabled={busy}
                  onPress={() => void changeStatus(st.value)}
                />
              </View>
            ))}
          </View>
        </MobileCard>
      ) : null}

      {showFollowUp ? (
        <MobileCard title="Schedule Follow-Up Reminder">
          <TextInput
            value={followUpTitle}
            onChangeText={setFollowUpTitle}
            placeholder="Reminder title..."
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <MobileButton title="Tomorrow" disabled={busy} onPress={() => void scheduleFollowUp(1)} />
            </View>
            <View style={{ flex: 1 }}>
              <MobileButton title="In 3 Days" variant="secondary" disabled={busy} onPress={() => void scheduleFollowUp(3)} />
            </View>
            <View style={{ flex: 1 }}>
              <MobileButton title="Next Week" variant="secondary" disabled={busy} onPress={() => void scheduleFollowUp(7)} />
            </View>
          </View>
        </MobileCard>
      ) : null}

      {showNoteBox ? (
        <MobileCard title="Add Client Note">
          <TextInput
            value={noteInput}
            onChangeText={setNoteInput}
            placeholder="Write what happened or what the client asked for..."
            multiline
            numberOfLines={3}
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <MobileButton title={busy ? 'Saving...' : 'Save Note'} disabled={busy} onPress={() => void addNote()} />
        </MobileCard>
      ) : null}

      <MobileCard title="Client Preferences &amp; Details">
        {lead.buyerProfile ? (
          <>
            <Text style={styles.line}>Interested In: {lead.buyerProfile.propertyType ?? '—'}</Text>
            <Text style={styles.line}>Preferred Area: {lead.buyerProfile.preferredLocation ?? '—'}</Text>
            <Text style={styles.line}>Budget: ${lead.buyerProfile.maxBudget?.toLocaleString() ?? '—'}</Text>
            <Text style={styles.line}>Financing: {lead.buyerProfile.financingStatus ?? '—'}</Text>
          </>
        ) : null}
        {lead.sellerProfile ? (
          <>
            <Text style={styles.line}>Property Area: {lead.sellerProfile.propertyLocation ?? '—'}</Text>
            <Text style={styles.line}>Expected Price: ${lead.sellerProfile.expectedSalePrice?.toLocaleString() ?? '—'}</Text>
          </>
        ) : null}
        <Text style={styles.line}>Lead Quality Score: {lead.score.overallScore} / 100 ({lead.score.priority})</Text>
        <Text style={styles.line}>Source: {lead.sourceAttribution}</Text>
        <Text style={styles.line}>Assigned Advisor: {lead.assignedAgentName ?? 'Unassigned'}</Text>
      </MobileCard>

      <MobileCard title={`Timeline & Notes (${activities.length})`}>
        {activities.length === 0 ? (
          <Text style={styles.line}>No notes recorded yet. Tap "Add Note" above to add your first update.</Text>
        ) : (
          activities.map((n) => (
            <Text key={n.id} style={styles.line}>• {n.title}: {n.description}</Text>
          ))
        )}
      </MobileCard>

      <MobileButton
        title={showAdvanced ? 'Hide Advisor &amp; Advanced Options' : 'Advisor, Tags &amp; More Options'}
        variant="secondary"
        onPress={() => setShowAdvanced((v) => !v)}
      />

      {showAdvanced ? (
        <MobileCard title="Advisor Assignment, Tags &amp; Safety">
          <View style={{ gap: 8 }}>
            <TextInput
              value={editOwner}
              onChangeText={setEditOwner}
              placeholder={`Advisor Name (current: ${lead.assignedAgentName ?? 'Unassigned'})`}
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
            <TextInput
              value={editTags}
              onChangeText={setEditTags}
              placeholder={`Tags (current: ${lead.tags.join(', ') || 'vip, hot'})`}
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
            <TextInput
              value={customVal}
              onChangeText={setCustomVal}
              placeholder="Pre-Approval Amount (optional)"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
            {hasPermission('LEADS_WRITE') ? (
              <>
                <MobileButton title="Save Advisor &amp; Tags" variant="secondary" disabled={busy} onPress={() => void saveAdvancedMetadata()} />
                <MobileButton title="Remove Lead" variant="danger" disabled={busy} onPress={confirmDeleteLead} />
              </>
            ) : null}
          </View>
        </MobileCard>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  contactLine: { color: colors.textSecondary, fontSize: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  recommended: { color: colors.textPrimary, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionHalf: { width: '48%' },
  line: { color: colors.textSecondary, fontSize: 13, marginBottom: 4, lineHeight: 19 },
  input: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    padding: 12,
    marginBottom: 8,
    fontSize: 14,
  },
});
