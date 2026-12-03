import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import type { Deal, Pipeline } from '@leadpilot/shared-types';
import { useMobileAuth } from '../../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../../src/ui';

export default function MobileDealDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useMobileAuth();
  const [deal, setDeal] = useState<Deal | null>(null);
  const [pipeline, setPipeline] = useState<Pipeline | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await api.listPipelines();
      const foundDeal = r.deals.find((d) => d.id === id) ?? r.deals[0] ?? null;
      setDeal(foundDeal);
      if (foundDeal) {
        setPipeline(r.pipelines.find((p) => p.id === foundDeal.pipelineId) ?? null);
      } else {
        setError('Deal not found');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load deal');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api, id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function moveStage(stageId: string, stageName: string) {
    if (!deal) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.moveDealStage(deal.id, stageId);
      setDeal(updated);
      setNotice(`Deal moved to ${stageName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update deal stage');
    } finally {
      setBusy(false);
    }
  }

  if (loading && !deal) return <MobileLoading label="Loading deal..." />;
  if (error && !deal) return <MobileError message={error} onRetry={load} />;
  if (!deal) return null;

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
      <MobileBadge label={`${deal.stageName} • ${deal.probability}%`} tone="success" />
      <Text style={styles.title}>{deal.title}</Text>

      {error ? <MobileNotice message={error} tone="error" /> : null}
      {notice ? <MobileNotice message={notice} /> : null}

      <MobileCard title="Deal Summary">
        <Text style={styles.line}>Value: ${deal.value.toLocaleString()}</Text>
        <Text style={styles.line}>Pipeline: {deal.pipelineName}</Text>
        <Text style={styles.line}>Lead: {deal.leadName}</Text>
        <Text style={styles.line}>Property: {deal.propertyTitle ?? 'N/A'}</Text>
        <Text style={styles.line}>Owner: {deal.ownerName}</Text>
      </MobileCard>

      {pipeline ? (
        <MobileCard title="Move Stage">
          <View style={{ gap: 8 }}>
            {pipeline.stages.map((s) => (
              <MobileButton
                key={s.id}
                title={s.id === deal.stageId ? `${s.name} (Current)` : `Move to ${s.name}`}
                variant={s.id === deal.stageId ? 'primary' : 'secondary'}
                disabled={busy || s.id === deal.stageId}
                onPress={() => void moveStage(s.id, s.name)}
              />
            ))}
          </View>
        </MobileCard>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  title: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  line: { color: colors.textSecondary, fontSize: 13, marginBottom: 4 },
});
