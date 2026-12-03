import React, { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { colors, radii } from '@leadpilot/design-system';
import type { DiscoveryCandidate, LeadCategory } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileNotice } from '../src/ui';

export default function MobileDiscoveryScreen() {
  const { api, session } = useMobileAuth();
  const [city, setCity] = useState('Austin');
  const [area, setArea] = useState('Westlake Hills');
  const [category, setCategory] = useState<LeadCategory>('BUYER');
  const [results, setResults] = useState<DiscoveryCandidate[]>([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function search() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.searchDiscovery({
        industryCode: session?.activeWorkspace.industryCode ?? 'real-estate',
        country: 'USA',
        state: 'TX',
        city,
        area,
        category,
        propertyType: 'Single Family',
      });
      setResults(res.candidates);
      if (res.configured === false) {
        setStatus(res.message ?? 'External lead discovery provider is not configured. Use CSV import or manual creation.');
      } else {
        setStatus(`Found ${res.candidates.length} prospect(s) via ${res.provider ?? res.mode} in ${area || city}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Discovery search failed');
    } finally {
      setBusy(false);
    }
  }

  async function importCandidate(candidate: DiscoveryCandidate) {
    setBusy(true);
    setError(null);
    try {
      await api.importDiscoveryCandidate(candidate.id);
      setStatus(`Imported ${candidate.fullName} to CRM.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <MobileBadge label="REAL DISCOVERY / CSV REQUIRED" tone="cyan" />
      {error ? <MobileNotice message={error} tone="error" /> : null}
      {status ? <MobileNotice message={status} /> : null}
      <MobileCard title="External Prospect Search">
        <View style={styles.row}>
          {(['BUYER', 'SELLER'] as const).map((cat) => (
            <View key={cat} style={{ flex: 1 }}>
              <MobileButton
                title={cat}
                variant={category === cat ? 'primary' : 'secondary'}
                onPress={() => setCategory(cat)}
              />
            </View>
          ))}
        </View>
        <TextInput value={city} onChangeText={setCity} placeholder="City" placeholderTextColor={colors.textSubtle} style={styles.input} />
        <TextInput value={area} onChangeText={setArea} placeholder="Area" placeholderTextColor={colors.textSubtle} style={styles.input} />
        <MobileButton title={busy ? 'Searching...' : 'Search External Provider'} disabled={busy} onPress={() => void search()} />
      </MobileCard>
      {results.map((c) => (
        <MobileCard key={c.id} title={c.fullName} subtitle={`${c.area}, ${c.city} • ${c.budgetDisplay}`}>
          <MobileButton title="Import to CRM" variant="secondary" disabled={busy} onPress={() => void importCandidate(c)} />
        </MobileCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  input: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    padding: 12,
    marginBottom: 10,
  },
});
