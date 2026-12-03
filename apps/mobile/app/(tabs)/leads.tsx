import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, radii } from '@leadpilot/design-system';
import type { Lead, LeadCategory, LeadStage, TaskItem } from '@leadpilot/shared-types';
import { useMobileAuth } from '../../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../../src/ui';

type StatusFilter = 'ALL' | 'NEW' | 'QUALIFIED' | 'FOLLOW_UP' | 'WON';

function friendlyStageLabel(stage: LeadStage): string {
  switch (stage) {
    case 'NEW':
      return 'New Lead';
    case 'ENRICHED':
      return 'Details Added';
    case 'QUALIFIED':
      return 'Ready / Qualified';
    case 'NURTURING':
      return 'Following Up';
    case 'MEETING_BOOKED':
      return 'Meeting Scheduled';
    case 'PROPOSAL':
    case 'NEGOTIATION':
      return 'Offer Stage';
    case 'WON':
      return 'Closed Won';
    case 'LOST':
      return 'Closed Lost';
    default:
      return stage;
  }
}

export default function MobileLeadsTab() {
  const { api, session, hasPermission, readWithCache } = useMobileAuth();
  const { add } = useLocalSearchParams<{ add?: string }>();
  const router = useRouter();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Beginner-friendly Add Lead form state
  const [showCreate, setShowCreate] = useState(add === '1');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [leadType, setLeadType] = useState<LeadCategory>('BUYER');
  const [interestedIn, setInterestedIn] = useState('Single Family Home');
  const [budget, setBudget] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [creating, setCreating] = useState(false);

  const [dupClusters, setDupClusters] = useState<Array<{ matchKey: string; leadIds: string[]; fullNames: string[] }> | null>(null);
  const [merging, setMerging] = useState(false);

  useEffect(() => {
    if (add === '1') setShowCreate(true);
  }, [add]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [res, tm] = await Promise.all([
        readWithCache(`leads-${session?.activeWorkspace.id}-${search}`, () =>
          api.listLeads({ search: search || undefined })
        ),
        api.listTasksAndMeetings().catch(() => ({ tasks: [] as TaskItem[], meetings: [] })),
      ]);
      setLeads(res.data.items);
      setTasks(tm.tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load leads');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api, session?.activeWorkspace.id, search, readWithCache]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredLeads = leads.filter((l) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'NEW') return l.stage === 'NEW' || l.stage === 'ENRICHED';
    if (statusFilter === 'QUALIFIED') return l.stage === 'QUALIFIED';
    if (statusFilter === 'FOLLOW_UP') return l.stage === 'NURTURING' || l.stage === 'MEETING_BOOKED' || l.stage === 'PROPOSAL' || l.stage === 'NEGOTIATION';
    if (statusFilter === 'WON') return l.stage === 'WON';
    return true;
  });

  async function handleCreateLead() {
    if (!fullName.trim()) {
      setError('Please enter the client’s full name first.');
      return;
    }
    if (!phone.trim() && !email.trim()) {
      setError('Please enter at least a phone number or email address.');
      return;
    }
    setCreating(true);
    setError(null);
    setNotice(null);
    try {
      const numericBudget = Number(budget.replace(/[^0-9.]/g, '')) || undefined;
      const created = await api.createLead({
        fullName: fullName.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        category: leadType,
        sourceAttribution: 'Mobile App Entry',
        buyerProfile:
          leadType === 'SELLER' || leadType === 'LANDLORD'
            ? null
            : {
                preferredLocation: location.trim() || undefined,
                propertyType: interestedIn.trim() || undefined,
                maxBudget: numericBudget,
              },
        sellerProfile:
          leadType === 'SELLER' || leadType === 'LANDLORD'
            ? {
                propertyLocation: location.trim() || undefined,
                propertyType: interestedIn.trim() || undefined,
                expectedSalePrice: numericBudget,
              }
            : null,
      });

      if (notes.trim()) {
        await api.addLeadNote(created.id, notes.trim()).catch(() => undefined);
      }

      setLeads((prev) => [created, ...prev]);
      setFullName('');
      setPhone('');
      setEmail('');
      setBudget('');
      setLocation('');
      setNotes('');
      setShowCreate(false);
      setNotice(`Added ${created.fullName} cleanly.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save this lead right now.');
    } finally {
      setCreating(false);
    }
  }

  async function scanDuplicates() {
    setError(null);
    setNotice(null);
    try {
      const res = await api.listDuplicates();
      setDupClusters(res.clusters);
      setNotice(
        res.clusters.length === 0
          ? 'No duplicate contacts found.'
          : `Found ${res.clusters.length} possible duplicate contact(s).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check duplicates');
    }
  }

  async function mergeCluster(primaryId: string, dupId: string, primaryName: string) {
    setMerging(true);
    setError(null);
    try {
      await api.mergeLeads(primaryId, dupId);
      await load();
      await scanDuplicates();
      setNotice(`Merged duplicate entry into ${primaryName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to merge leads');
    } finally {
      setMerging(false);
    }
  }

  if (loading && leads.length === 0) return <MobileLoading label="Loading your clients..." />;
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
      <Text style={styles.title}>Clients &amp; Leads</Text>
      <Text style={styles.subtitle}>Tap any client to call, draft a message, or schedule a follow-up.</Text>

      {hasPermission('LEADS_WRITE') ? (
        <MobileButton
          title={showCreate ? 'Close Add Lead Form' : '+ Add New Lead'}
          variant={showCreate ? 'secondary' : 'primary'}
          onPress={() => setShowCreate((v) => !v)}
        />
      ) : null}

      {notice ? <MobileNotice message={notice} /> : null}
      {error ? <MobileNotice message={error} tone="error" /> : null}

      {showCreate ? (
        <MobileCard title="Add a New Client Lead" subtitle="Fill out what you know — you can update details later">
          <Text style={styles.label}>Full Name *</Text>
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            placeholder="e.g., Jordan Taylor"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <Text style={styles.label}>Phone Number</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="e.g., +1-512-555-0144"
            keyboardType="phone-pad"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <Text style={styles.label}>Email (optional)</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="e.g., jordan@example.com"
            autoCapitalize="none"
            keyboardType="email-address"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <Text style={styles.label}>Lead Type</Text>
          <View style={styles.rowWrap}>
            {(
              [
                ['BUYER', 'Buyer'],
                ['SELLER', 'Seller'],
                ['INVESTOR', 'Investor'],
                ['TENANT', 'Renter'],
              ] as const
            ).map(([cat, lbl]) => (
              <View key={cat} style={styles.chipBtn}>
                <MobileButton title={lbl} variant={leadType === cat ? 'primary' : 'secondary'} onPress={() => setLeadType(cat)} />
              </View>
            ))}
          </View>
          <Text style={styles.label}>Interested In</Text>
          <TextInput
            value={interestedIn}
            onChangeText={setInterestedIn}
            placeholder="e.g., 3 Bed Home, Downtown Condo"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <Text style={styles.label}>Budget</Text>
          <TextInput
            value={budget}
            onChangeText={setBudget}
            placeholder="e.g., 750000"
            keyboardType="numeric"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <Text style={styles.label}>Location</Text>
          <TextInput
            value={location}
            onChangeText={setLocation}
            placeholder="e.g., Westlake Hills, Austin"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <Text style={styles.label}>Notes</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Looking to move before fall..."
            multiline
            numberOfLines={3}
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <View style={{ marginTop: 8 }}>
            <MobileButton title={creating ? 'Saving Lead...' : 'Save Lead'} disabled={creating} onPress={() => void handleCreateLead()} />
          </View>
        </MobileCard>
      ) : null}

      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search by client name, phone, or email..."
        placeholderTextColor={colors.textSubtle}
        style={styles.input}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
        {(
          [
            ['ALL', 'All Statuses'],
            ['NEW', 'New'],
            ['QUALIFIED', 'Ready'],
            ['FOLLOW_UP', 'Follow-Up'],
            ['WON', 'Won'],
          ] as const
        ).map(([key, label]) => (
          <View key={key} style={{ minWidth: 96 }}>
            <MobileButton
              title={label}
              variant={statusFilter === key ? 'primary' : 'secondary'}
              onPress={() => setStatusFilter(key)}
            />
          </View>
        ))}
      </ScrollView>

      {filteredLeads.length === 0 ? (
        <MobileCard title="No leads found" subtitle="Try clearing your search or add a new lead above.">
          <Text style={styles.summary}>All leads created here stay synced with your web dashboard.</Text>
        </MobileCard>
      ) : (
        filteredLeads.map((l) => {
          const openTask = tasks.find((t) => t.leadId === l.id && t.status !== 'COMPLETED');
          const nextFollowUp = openTask
            ? `${openTask.title} (${new Date(openTask.dueAt).toLocaleDateString()})`
            : l.score.suggestedNextAction;
          return (
            <MobileCard
              key={l.id}
              title={l.fullName}
              subtitle={`${l.phone || l.email || 'No phone or email saved'} • ${l.category}`}
            >
              <View style={styles.rowWrap}>
                <MobileBadge label={friendlyStageLabel(l.stage)} tone={l.stage === 'WON' ? 'success' : 'primary'} />
                {l.doNotContact ? <MobileBadge label="Do Not Contact" tone="danger" /> : null}
              </View>
              <Text style={styles.summary}>Next step: {nextFollowUp}</Text>
              <MobileButton title="Open Lead Details" variant="secondary" onPress={() => router.push(`/lead/${l.id}`)} />
            </MobileCard>
          );
        })
      )}

      {hasPermission('LEADS_WRITE') ? (
        <MobileButton title="Find Duplicate Contacts" variant="secondary" onPress={() => void scanDuplicates()} />
      ) : null}

      {dupClusters ? (
        <MobileCard title="Duplicate Check" subtitle={`${dupClusters.length} match group(s)`}>
          {dupClusters.length === 0 ? (
            <Text style={styles.summary}>No duplicate clients detected.</Text>
          ) : (
            dupClusters.map((c) => (
              <View key={c.matchKey} style={{ marginBottom: 10, gap: 6 }}>
                <Text style={styles.summary}>{c.fullNames.join('  •  ')} ({c.matchKey})</Text>
                {c.leadIds.length >= 2 ? (
                  <MobileButton
                    title={merging ? 'Merging...' : `Combine into ${c.fullNames[0]}`}
                    variant="secondary"
                    disabled={merging}
                    onPress={() => void mergeCluster(c.leadIds[0], c.leadIds[1], c.fullNames[0])}
                  />
                ) : null}
              </View>
            ))
          )}
          <MobileButton title="Hide Duplicate Check" variant="secondary" onPress={() => setDupClusters(null)} />
        </MobileCard>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 13, marginBottom: 4 },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: 6, marginTop: 4 },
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
  rowWrap: { flexDirection: 'row', gap: 8, marginBottom: 8, flexWrap: 'wrap' },
  chipBtn: { width: '48%' },
  filterScroll: { gap: 8, paddingVertical: 4 },
  summary: { color: colors.textMuted, fontSize: 13, lineHeight: 19, marginBottom: 10 },
});
