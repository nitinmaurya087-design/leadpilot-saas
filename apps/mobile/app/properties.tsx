import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radii } from '@leadpilot/design-system';
import type { PropertyListing } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../src/ui';

type MatchItem = {
  leadId: string;
  leadName: string;
  propertyId: string;
  propertyTitle: string;
  propertyPrice: number;
  fitScore: number;
  reasons: string[];
};

export default function MobilePropertiesScreen() {
  const { api, hasPermission } = useMobileAuth();
  const [properties, setProperties] = useState<PropertyListing[]>([]);
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('Austin, TX');
  const [neighborhood, setNeighborhood] = useState('Westlake Hills');
  const [price, setPrice] = useState('950000');
  const [areaSqFt, setAreaSqFt] = useState('3200');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [propsRes, matchesRes] = await Promise.all([api.listProperties(), api.listMatches()]);
      setProperties(propsRes.items);
      setMatches(matchesRes.matches);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load properties');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addProperty() {
    if (!title.trim()) {
      setError('Property title is required.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await api.createProperty({
        title: title.trim(),
        location: location.trim(),
        neighborhood: neighborhood.trim(),
        price: Number(price) || 900000,
        areaSqFt: Number(areaSqFt) || 2800,
      });
      setTitle('');
      setShowAdd(false);
      await load();
      setNotice('Property listing saved to workspace inventory.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create property');
    } finally {
      setBusy(false);
    }
  }

  if (loading && properties.length === 0) return <MobileLoading label="Loading properties & buyer matches..." />;
  if (error && properties.length === 0) return <MobileError message={error} onRetry={load} />;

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
      {notice ? <MobileNotice message={notice} /> : null}
      {error ? <MobileNotice message={error} tone="error" /> : null}

      {hasPermission('LEADS_WRITE') ? (
        <MobileButton
          title={showAdd ? 'Cancel New Property' : '+ Add Property Listing'}
          variant={showAdd ? 'secondary' : 'primary'}
          onPress={() => setShowAdd((v) => !v)}
        />
      ) : null}

      {showAdd ? (
        <MobileCard title="New Property Record">
          <TextInput value={title} onChangeText={setTitle} placeholder="Property Title" placeholderTextColor={colors.textSubtle} style={styles.input} />
          <TextInput value={neighborhood} onChangeText={setNeighborhood} placeholder="Neighborhood" placeholderTextColor={colors.textSubtle} style={styles.input} />
          <TextInput value={location} onChangeText={setLocation} placeholder="City, State" placeholderTextColor={colors.textSubtle} style={styles.input} />
          <TextInput value={price} onChangeText={setPrice} keyboardType="numeric" placeholder="Price ($)" placeholderTextColor={colors.textSubtle} style={styles.input} />
          <TextInput value={areaSqFt} onChangeText={setAreaSqFt} keyboardType="numeric" placeholder="Area (sq ft)" placeholderTextColor={colors.textSubtle} style={styles.input} />
          <MobileButton title={busy ? 'Saving...' : 'Save Property'} disabled={busy} onPress={() => void addProperty()} />
        </MobileCard>
      ) : null}

      <MobileCard title={`Buyer–Property Matches (${matches.length})`}>
        {matches.length === 0 ? (
          <Text style={styles.line}>No buyer–property matches computed yet.</Text>
        ) : (
          matches.slice(0, 8).map((m, idx) => (
            <View key={`${m.leadId}-${m.propertyId}-${idx}`} style={styles.matchBox}>
              <Text style={styles.matchTitle}>{m.leadName} → {m.propertyTitle}</Text>
              <Text style={styles.line}>Fit Score: {m.fitScore}% • ${m.propertyPrice.toLocaleString()}</Text>
              <Text style={styles.muted}>{m.reasons.join(' • ')}</Text>
            </View>
          ))
        )}
      </MobileCard>

      {properties.map((p) => (
        <MobileCard key={p.id} title={p.title} subtitle={`${p.neighborhood}, ${p.location}`}>
          <View style={styles.row}>
            <MobileBadge label={`$${p.price.toLocaleString()}`} tone="success" />
            <MobileBadge label={p.status} tone="cyan" />
          </View>
          <Text style={styles.line}>{p.areaSqFt.toLocaleString()} sq ft • {p.bedrooms ?? '—'} bd • {p.bathrooms ?? '—'} ba</Text>
        </MobileCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  line: { color: colors.textSecondary, fontSize: 13 },
  muted: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  matchBox: { borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: 8, marginTop: 8 },
  matchTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  input: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    padding: 12,
    marginBottom: 8,
  },
});
