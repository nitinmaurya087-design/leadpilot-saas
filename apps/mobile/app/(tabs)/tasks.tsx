import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radii } from '@leadpilot/design-system';
import type { TaskItem } from '@leadpilot/shared-types';
import { useMobileAuth } from '../../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../../src/ui';

type TaskFilter = 'TODAY' | 'UPCOMING' | 'OVERDUE' | 'COMPLETED';
type DueOption = 'TODAY' | 'TOMORROW' | 'NEXT_WEEK';

export function categorizeTask(task: TaskItem, now = new Date()): Exclude<TaskFilter, 'COMPLETED'> | 'COMPLETED' {
  if (task.status === 'COMPLETED') return 'COMPLETED';
  const due = new Date(task.dueAt);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTomorrow = new Date(startOfToday.getTime() + 86400000);
  if (due.getTime() < startOfToday.getTime()) return 'OVERDUE';
  if (due.getTime() < startOfTomorrow.getTime()) return 'TODAY';
  return 'UPCOMING';
}

export default function MobileTasksTab() {
  const { api } = useMobileAuth();
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [filter, setFilter] = useState<TaskFilter>('TODAY');
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueOption, setDueOption] = useState<DueOption>('TODAY');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await api.listTasksAndMeetings();
      setTasks(r.tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your tasks');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<TaskFilter, number> = { TODAY: 0, UPCOMING: 0, OVERDUE: 0, COMPLETED: 0 };
    for (const t of tasks) {
      c[categorizeTask(t)] += 1;
    }
    return c;
  }, [tasks]);

  const visibleTasks = useMemo(
    () => tasks.filter((t) => categorizeTask(t) === filter),
    [tasks, filter]
  );

  function computeDueIso(choice: DueOption): string {
    const now = new Date();
    if (choice === 'TODAY') return new Date(now.getTime() + 2 * 3600000).toISOString();
    if (choice === 'TOMORROW') return new Date(now.getTime() + 24 * 3600000).toISOString();
    return new Date(now.getTime() + 7 * 24 * 3600000).toISOString();
  }

  async function addTask() {
    if (!title.trim()) {
      setError('Please enter what you want to follow up on.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const created = await api.createTask({
        title: title.trim(),
        description: notes.trim() || 'Follow-up scheduled from LeadPilot Mobile.',
        priority: dueOption === 'TODAY' ? 'HIGH' : 'MEDIUM',
        dueAt: computeDueIso(dueOption),
      });
      setTasks((prev) => [created, ...prev]);
      setTitle('');
      setNotes('');
      setShowAdd(false);
      setFilter(categorizeTask(created));
      setNotice('Follow-up added to your schedule.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save follow-up');
    } finally {
      setBusy(false);
    }
  }

  async function toggleComplete(task: TaskItem) {
    setError(null);
    setNotice(null);
    try {
      const nextStatus = task.status === 'COMPLETED' ? 'OPEN' : 'COMPLETED';
      const updated = await api.toggleTask(task.id, nextStatus);
      setTasks((prev) => prev.map((x) => (x.id === task.id ? updated : x)));
      setNotice(nextStatus === 'COMPLETED' ? 'Nice work! Task marked completed.' : 'Task reopened.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update task');
    }
  }

  if (loading && tasks.length === 0) return <MobileLoading label="Loading your follow-ups & tasks..." />;
  if (error && tasks.length === 0) return <MobileError message={error} onRetry={load} />;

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
      <Text style={styles.title}>Tasks &amp; Follow-Ups</Text>
      <Text style={styles.subtitle}>Stay on top of client calls, property tours, and check-ins.</Text>

      <MobileButton
        title={showAdd ? 'Close Follow-Up Form' : '+ Schedule Follow-Up'}
        variant={showAdd ? 'secondary' : 'primary'}
        onPress={() => setShowAdd((v) => !v)}
      />

      {notice ? <MobileNotice message={notice} /> : null}
      {error ? <MobileNotice message={error} tone="error" /> : null}

      {showAdd ? (
        <MobileCard title="New Follow-Up Reminder">
          <Text style={styles.label}>What needs to be done?</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Example: Call Sarah about Austin viewing"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <Text style={styles.label}>Notes (optional)</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Any helpful reminder details..."
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <Text style={styles.label}>When should this happen?</Text>
          <View style={styles.row}>
            {(
              [
                ['TODAY', 'Today'],
                ['TOMORROW', 'Tomorrow'],
                ['NEXT_WEEK', 'Next Week'],
              ] as const
            ).map(([val, lbl]) => (
              <View key={val} style={styles.flexBtn}>
                <MobileButton
                  title={lbl}
                  variant={dueOption === val ? 'primary' : 'secondary'}
                  onPress={() => setDueOption(val)}
                />
              </View>
            ))}
          </View>
          <View style={{ marginTop: 10 }}>
            <MobileButton title={busy ? 'Saving...' : 'Save Follow-Up'} disabled={busy} onPress={() => void addTask()} />
          </View>
        </MobileCard>
      ) : null}

      <View style={styles.tabGrid}>
        {(
          [
            ['TODAY', `Today (${counts.TODAY})`],
            ['UPCOMING', `Upcoming (${counts.UPCOMING})`],
            ['OVERDUE', `Overdue (${counts.OVERDUE})`],
            ['COMPLETED', `Completed (${counts.COMPLETED})`],
          ] as const
        ).map(([key, label]) => (
          <View key={key} style={styles.tabCell}>
            <MobileButton
              title={label}
              variant={filter === key ? 'primary' : 'secondary'}
              onPress={() => setFilter(key)}
            />
          </View>
        ))}
      </View>

      {visibleTasks.length === 0 ? (
        <MobileCard
          title={`No ${filter.toLowerCase()} tasks`}
          subtitle={
            filter === 'OVERDUE'
              ? 'Great job — nothing is overdue right now.'
              : 'Tap "+ Schedule Follow-Up" above to add a reminder.'
          }
        >
          <Text style={styles.muted}>Pull down anytime to refresh your schedule.</Text>
        </MobileCard>
      ) : (
        visibleTasks.map((t) => (
          <MobileCard
            key={t.id}
            title={t.title}
            subtitle={`${t.leadName ? `${t.leadName} • ` : ''}Due ${new Date(t.dueAt).toLocaleDateString()}`}
          >
            <View style={styles.badgeRow}>
              <MobileBadge label={t.status === 'COMPLETED' ? 'DONE' : t.priority} tone={t.status === 'COMPLETED' ? 'success' : 'warning'} />
              <MobileBadge label={t.assignedToName} tone="cyan" />
            </View>
            {t.description ? <Text style={styles.body}>{t.description}</Text> : null}
            <MobileButton
              title={t.status === 'COMPLETED' ? 'Mark Not Done' : 'Mark Complete'}
              variant={t.status === 'COMPLETED' ? 'secondary' : 'primary'}
              onPress={() => void toggleComplete(t)}
            />
          </MobileCard>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 12 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 14, marginBottom: 4 },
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
  row: { flexDirection: 'row', gap: 8 },
  flexBtn: { flex: 1 },
  tabGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tabCell: { width: '48%' },
  badgeRow: { flexDirection: 'row', gap: 8, marginBottom: 8, flexWrap: 'wrap' },
  body: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, marginBottom: 10 },
  muted: { color: colors.textMuted, fontSize: 13 },
});
