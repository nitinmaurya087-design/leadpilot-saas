import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '@leadpilot/design-system';
import type { IntegrationStatus } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../src/ui';

type OAuthPreview = {
  provider: string;
  configured: boolean;
  protocol: string;
  requiredEnvVars: string[];
  scopes: string[];
  redirectPath: string;
};

export default function MobileIntegrationsScreen() {
  const { api, hasPermission } = useMobileAuth();
  const [items, setItems] = useState<IntegrationStatus[]>([]);
  const [oauthPreview, setOauthPreview] = useState<OAuthPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await api.listIntegrations();
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load integrations');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  async function inspectOAuth(providerCode: string) {
    setError(null);
    try {
      const cfg = await api.getIntegrationOAuthConfig(providerCode);
      setOauthPreview(cfg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to inspect OAuth config');
    }
  }

  async function toggle(providerCode: string) {
    setBusyCode(providerCode);
    setError(null);
    setNotice(null);
    try {
      const res = await api.testIntegrationConnection(providerCode);
      await load();
      if (res.ok) {
        setNotice(res.message);
      } else {
        setError(res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection test failed');
    } finally {
      setBusyCode(null);
    }
  }

  if (loading && items.length === 0) return <MobileLoading label="Checking integration adapters..." />;
  if (error && items.length === 0) return <MobileError message={error} onRetry={load} />;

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

      {oauthPreview ? (
        <MobileCard title={`OAuth Spec — ${oauthPreview.provider}`} subtitle={`Protocol: ${oauthPreview.protocol}`}>
          <MobileBadge label={oauthPreview.configured ? 'CONFIGURED' : 'CREDENTIALS NOT CONFIGURED'} tone={oauthPreview.configured ? 'success' : 'warning'} />
          <Text style={styles.line}>Redirect Path: {oauthPreview.redirectPath}</Text>
          <Text style={styles.line}>Required Env: {(oauthPreview.requiredEnvVars ?? []).join(', ') || 'None'}</Text>
          <Text style={styles.line}>Scopes: {(oauthPreview.scopes ?? []).join(', ') || 'N/A'}</Text>
          <MobileButton title="Close Spec" variant="secondary" onPress={() => setOauthPreview(null)} />
        </MobileCard>
      ) : null}

      {items.map((item) => (
        <MobileCard key={item.id} title={item.displayName} subtitle={item.category}>
          <View style={styles.row}>
            <MobileBadge label={item.status} tone={item.status === 'CONNECTED' ? 'success' : item.status === 'UNAVAILABLE' || item.status === 'FAILED' ? 'danger' : 'warning'} />
            <MobileBadge label={item.isExternalLive ? 'CONFIGURED' : 'NOT CONFIGURED'} tone="cyan" />
          </View>
          <Text style={styles.line}>{item.healthMessage}</Text>
          <Text style={styles.mono}>Adapter: {item.adapterClass ?? 'ConfiguredAdapter'}</Text>
          <View style={styles.actions}>
            <MobileButton title="OAuth Config" variant="secondary" onPress={() => void inspectOAuth(item.providerCode)} />
            {hasPermission('INTEGRATIONS_MANAGE') ? (
              <MobileButton
                title={busyCode === item.providerCode ? 'Testing...' : 'Test Connection'}
                variant="secondary"
                disabled={busyCode === item.providerCode}
                onPress={() => void toggle(item.providerCode)}
              />
            ) : null}
          </View>
        </MobileCard>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  line: { color: colors.textSecondary, fontSize: 12, marginBottom: 4 },
  mono: { color: colors.textMuted, fontSize: 11, fontFamily: 'Courier', marginBottom: 8 },
  actions: { gap: 8 },
});
