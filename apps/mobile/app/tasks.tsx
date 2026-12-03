import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radii } from '@leadpilot/design-system';
import type { TaskItem } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../src/ui';

export default function MobileTasksScreen() {
  const { api } = useMobileAuth();
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await api.listTasksAndMeetings();
      setTasks(r.tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tasks');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addTask() {
    if (!title.trim()) return;
    setBusy(true);
    setActionError(null);
    try {
      const created = await api.createTask({
        title: title.trim(),
        description: description.trim() || 'Follow-up scheduled from mobile.',
        priority: 'HIGH',
        dueAt: new Date(Date.now() + 86400000).toISOString(),
      });
      setTasks((prev) => [created, ...prev]);
      setTitle('');
      setDescription('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to create task');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(task: TaskItem) {
    setActionError(null);
    try {
      const updated = await api.toggleTask(task.id, task.status === 'COMPLETED' ? 'OPEN' : 'COMPLETED');
      setTasks((prev) => prev.map((x) => (x.id === task.id ? updated : x)));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update task');
    }
  }

  if (loading && tasks.length === 0) return <MobileLoading label="Loading tasks..." />;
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
      {actionError ? <MobileNotice message={actionError} tone="error" /> : null}

      <MobileCard title="New Follow-Up Task">
        <View style={{ gap: 8 }}>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Task title"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Optional description"
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <MobileButton title={busy ? 'Saving...' : 'Create Task'} disabled={busy || !title.trim()} onPress={() => void addTask()} />
        </View>
      </MobileCard>

      {tasks.map((t) => (
        <MobileCard key={t.id} title={t.title} subtitle={`${t.priority} • ${t.assignedToName}`}>
          <MobileBadge label={t.status} tone={t.status === 'COMPLETED' ? 'success' : 'warning'} />
          <Text style={styles.text}>{t.description}</Text>
          <MobileButton
            title={t.status === 'COMPLETED' ? 'Reopen Task' : 'Mark Completed'}
            variant="secondary"
            onPress={() => void toggle(t)}
          />
        </MobileCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  input: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    padding: 12,
  },
  text: { color: colors.textMuted, fontSize: 12, marginVertical: 8 },
});
