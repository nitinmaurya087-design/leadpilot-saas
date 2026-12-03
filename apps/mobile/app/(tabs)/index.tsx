import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, radii } from '@leadpilot/design-system';
import type { AnalyticsOverview, Lead, TaskItem } from '@leadpilot/shared-types';
import { useMobileAuth } from '../../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading } from '../../src/ui';

type SearchResults = Awaited<ReturnType<ReturnType<typeof useMobileAuth>['api']['globalSearch']>>;

export default function MobileHomeTab() {
  const { api, session, readWithCache } = useMobileAuth();
  const router = useRouter();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [fromCache, setFromCache] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchRes, setSearchRes] = useState<SearchResults | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [anRes, leadsRes, tmRes] = await Promise.all([
        readWithCache(`analytics-${session?.activeWorkspace.id}`, () => api.getAnalytics()),
        api.listLeads({ pageSize: 20 }).catch(() => ({ items: [] as Lead[] })),
        api.listTasksAndMeetings().catch(() => ({ tasks: [] as TaskItem[], meetings: [] })),
      ]);
      setData(anRes.data);
      setFromCache(anRes.fromCache);
      setLeads(leadsRes.items);
      setTasks(tmRes.tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load home screen');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api, session?.activeWorkspace.id, readWithCache]);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void load();
  }, [load]);

  async function runSearch(q: string) {
    setSearchQuery(q);
    if (q.trim().length < 2) {
      setSearchRes(null);
      return;
    }
    try {
      const res = await api.globalSearch(q.trim());
      setSearchRes(res);
    } catch {
      setSearchRes(null);
    }
  }

  const newLeadsCount = leads.filter((l) => l.stage === 'NEW').length;
  const openTasks = tasks.filter((t) => t.status !== 'COMPLETED');
  const overdueTasks = openTasks.filter((t) => new Date(t.dueAt).getTime() < Date.now());
  const pendingApprovals = data?.approvals.pending ?? 0;

  if (loading && !data && !error) return <MobileLoading label="Loading your daily workspace..." />;
  if (error && !data) return <MobileError message={error} onRetry={load} />;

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
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Hi, {session?.user.fullName?.split(' ')[0] ?? 'Advisor'}</Text>
          <Text style={styles.subtitle}>{session?.activeWorkspace.name} • Daily Command View</Text>
        </View>
        {fromCache ? <MobileBadge label="OFFLINE CACHE" tone="cyan" /> : <MobileBadge label="DEMO SAFE" tone="warning" />}
      </View>

      <TextInput
        value={searchQuery}
        onChangeText={(q) => void runSearch(q)}
        placeholder="Search clients, properties, or deals..."
        placeholderTextColor={colors.textSubtle}
        style={styles.searchInput}
      />

      {searchRes ? (
        <MobileCard title="Search Results">
          {searchRes.leads.map((l) => (
            <MobileButton key={l.id} title={`Client: ${l.fullName}`} variant="secondary" onPress={() => router.push(`/lead/${l.id}`)} />
          ))}
          {searchRes.properties.map((p) => (
            <MobileButton key={p.id} title={`Property: ${p.title}`} variant="secondary" onPress={() => router.push('/properties')} />
          ))}
          {searchRes.deals.map((d) => (
            <MobileButton key={d.id} title={`Deal: ${d.title}`} variant="secondary" onPress={() => router.push(`/deal/${d.id}`)} />
          ))}
          {searchRes.leads.length === 0 && searchRes.properties.length === 0 && searchRes.deals.length === 0 ? (
            <Text style={styles.muted}>No matching records found.</Text>
          ) : null}
        </MobileCard>
      ) : null}

      {/* Daily KPIs */}
      <View style={styles.kpiGrid}>
        <Pressable style={styles.kpiCard} onPress={() => router.push('/(tabs)/leads')}>
          <Text style={styles.kpiLabel}>Total Leads</Text>
          <Text style={styles.kpiValue}>{data?.leads.total ?? leads.length}</Text>
          <Text style={styles.kpiHint}>{newLeadsCount} new leads</Text>
        </Pressable>
        <Pressable style={styles.kpiCard} onPress={() => router.push('/(tabs)/leads')}>
          <Text style={styles.kpiLabel}>Qualified Leads</Text>
          <Text style={styles.kpiValue}>{data?.leads.qualified ?? 0}</Text>
          <Text style={styles.kpiHint}>Ready for outreach</Text>
        </Pressable>
        <Pressable style={styles.kpiCard} onPress={() => router.push('/(tabs)/tasks')}>
          <Text style={styles.kpiLabel}>Follow-ups Due</Text>
          <Text style={styles.kpiValue}>{openTasks.length}</Text>
          <Text style={styles.kpiHint}>{overdueTasks.length} overdue</Text>
        </Pressable>
        <Pressable style={styles.kpiCard} onPress={() => router.push('/(tabs)/pipeline')}>
          <Text style={styles.kpiLabel}>Active Deals</Text>
          <Text style={styles.kpiValue}>{data?.sales.openDeals ?? 0}</Text>
          <Text style={styles.kpiHint}>${(data?.sales.totalPipelineValue ?? 0).toLocaleString()}</Text>
        </Pressable>
      </View>

      {/* Primary Quick Actions */}
      <View style={{ gap: 8 }}>
        <MobileButton title="+ Add New Lead" onPress={() => router.push('/(tabs)/leads?add=1')} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <MobileButton title="Messages" variant="secondary" onPress={() => router.push('/(tabs)/inbox')} />
          </View>
          <View style={{ flex: 1 }}>
            <MobileButton title="My Profile" variant="secondary" onPress={() => router.push('/profile')} />
          </View>
        </View>
      </View>

      {/* What should I do today? */}
      <MobileCard
        title="What should I do today?"
        subtitle="Your clear step-by-step priorities for right now"
      >
        <View style={styles.todayStack}>
          {pendingApprovals > 0 ? (
            <View style={styles.actionBox}>
              <Text style={styles.actionTitle}>{pendingApprovals} message(s) waiting for your approval</Text>
              <Text style={styles.muted}>Nothing sends until you review and approve the wording.</Text>
              <MobileButton title="Review Messages Before Sending" onPress={() => router.push('/(tabs)/approvals')} />
            </View>
          ) : null}

          <View style={styles.actionBox}>
            <Text style={styles.actionTitle}>Today&apos;s Follow-Ups ({openTasks.length} open)</Text>
            {openTasks.length === 0 ? (
              <Text style={styles.muted}>You are all caught up on tasks today.</Text>
            ) : (
              openTasks.slice(0, 3).map((t) => (
                <Text key={t.id} style={styles.bullet}>
                  • {t.title} ({new Date(t.dueAt).toLocaleDateString()})
                </Text>
              ))
            )}
            <MobileButton title="Open Tasks &amp; Follow-Ups" variant="secondary" onPress={() => router.push('/(tabs)/tasks')} />
          </View>

          <View style={styles.actionBox}>
            <Text style={styles.actionTitle}>Recent Lead Activity</Text>
            {leads.length === 0 ? (
              <Text style={styles.muted}>Add your first buyer or seller to get started.</Text>
            ) : (
              leads.slice(0, 3).map((l) => (
                <Pressable key={l.id} onPress={() => router.push(`/lead/${l.id}`)} style={styles.leadRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.leadName}>{l.fullName}</Text>
                    <Text style={styles.muted}>{l.category} • {l.score.suggestedNextAction}</Text>
                  </View>
                  <Text style={styles.arrow}>Open →</Text>
                </Pressable>
              ))
            )}
          </View>
        </View>
      </MobileCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 14 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  title: { color: colors.textPrimary, fontSize: 26, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  searchInput: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    padding: 13,
    fontSize: 14,
  },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48%',
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderSubtle,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: 14,
    gap: 4,
  },
  kpiLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  kpiValue: { color: colors.textPrimary, fontSize: 26, fontWeight: '800' },
  kpiHint: { color: colors.textSubtle, fontSize: 11 },
  todayStack: { gap: 12 },
  actionBox: {
    backgroundColor: colors.bgCanvas,
    borderColor: colors.borderSubtle,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: 12,
    gap: 8,
  },
  actionTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  bullet: { color: colors.textSecondary, fontSize: 13 },
  muted: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  leadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: 8,
    gap: 8,
  },
  leadName: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  arrow: { color: colors.primary, fontSize: 12, fontWeight: '700' },
});
