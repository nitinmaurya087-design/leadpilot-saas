import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import { useMobileAuth } from '../../src/authContext';
import { MobileBadge, MobileButton, MobileCard } from '../../src/ui';

export default function MobileMoreTab() {
  const { session, logout } = useMobileAuth();
  const router = useRouter();

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Workspace &amp; Profile</Text>
      <Text style={styles.subtitle}>
        {session?.user.fullName ?? 'Advisor'} • {[session?.user.city, session?.user.country].filter(Boolean).join(', ') || session?.activeWorkspace.name || 'Workspace'}
      </Text>

      <MobileCard title={session?.user.fullName ?? 'My Profile'} subtitle={`${session?.user.title ?? 'Member'} • ${session?.user.email ?? ''}`}>
        <View style={styles.grid}>
          <MobileButton title="Edit Shared Profile (Web & Mobile)" onPress={() => router.push('/profile')} />
          <MobileButton title="Messages & Inbox" variant="secondary" onPress={() => router.push('/(tabs)/inbox')} />
          <MobileButton title="Tasks & Follow-Ups" variant="secondary" onPress={() => router.push('/(tabs)/tasks')} />
        </View>
      </MobileCard>

      <MobileCard title="Deals, Clients &amp; Listings" subtitle="Manage your real estate inventory &amp; pipeline">
        <View style={styles.grid}>
          <MobileButton title="Active Deals &amp; Pipeline" variant="secondary" onPress={() => router.push('/(tabs)/pipeline')} />
          <MobileButton title="Properties &amp; Buyer Matches" variant="secondary" onPress={() => router.push('/properties')} />
          <MobileButton title="Buyers List" variant="secondary" onPress={() => router.push('/buyers')} />
          <MobileButton title="Sellers List" variant="secondary" onPress={() => router.push('/sellers')} />
          <MobileButton title="Find New Leads (Discovery)" variant="secondary" onPress={() => router.push('/discovery')} />
          <MobileButton title="Calendar &amp; Meetings" variant="secondary" onPress={() => router.push('/calendar')} />
        </View>
      </MobileCard>

      <MobileCard title="AI, Outreach &amp; Approvals" subtitle="Draft messages and review before anything sends">
        <View style={styles.grid}>
          <MobileButton title="Messages Ready for Review" onPress={() => router.push('/(tabs)/approvals')} />
          <MobileButton title="Create Email Draft (AI)" variant="secondary" onPress={() => router.push('/email-draft')} />
          <MobileButton title="Calls &amp; Call Scripts" variant="secondary" onPress={() => router.push('/calls')} />
          <MobileButton title="Campaigns" variant="secondary" onPress={() => router.push('/campaigns')} />
          <MobileButton title="AI Assistants (10)" variant="secondary" onPress={() => router.push('/agents')} />
          <MobileButton title="Automations &amp; Workflows" variant="secondary" onPress={() => router.push('/workflows')} />
        </View>
      </MobileCard>

      <MobileCard title="Reports, Team &amp; Settings" subtitle="Account controls, privacy &amp; connected apps">
        <View style={styles.grid}>
          <MobileButton title="Performance &amp; Analytics" variant="secondary" onPress={() => router.push('/analytics')} />
          <MobileButton title="Notifications &amp; Preferences" variant="secondary" onPress={() => router.push('/notifications')} />
          <MobileButton title="Team &amp; Permissions" variant="secondary" onPress={() => router.push('/team')} />
          <MobileButton title="Connected Apps (Integrations)" variant="secondary" onPress={() => router.push('/integrations')} />
          <MobileButton title="Plans &amp; Usage" variant="secondary" onPress={() => router.push('/billing')} />
          <MobileButton title="Safety &amp; Privacy Controls" variant="secondary" onPress={() => router.push('/admin')} />
          <MobileButton title="Switch Workspace" variant="secondary" onPress={() => router.push('/workspaces')} />
          <MobileButton title="Account &amp; Server Settings" variant="secondary" onPress={() => router.push('/settings')} />
        </View>
      </MobileCard>

      <MobileBadge label="SAFE DEMO MODE — NO AUTO-SEND" tone="warning" />
      <MobileButton
        title="Sign Out"
        variant="danger"
        onPress={async () => {
          await logout();
          router.replace('/login');
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 12 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 13, marginBottom: 4 },
  grid: { gap: 8 },
});
