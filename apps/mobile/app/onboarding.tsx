import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import { MobileBadge, MobileButton, MobileCard } from '../src/ui';

export default function OnboardingScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <MobileBadge label="SIMPLE 3-STEP WORKSPACE" tone="cyan" />
        <Text style={styles.title}>Welcome to LeadPilot</Text>
        <Text style={styles.subtitle}>
          Keep every real estate buyer, seller, follow-up task, and client message organized in one calm place.
        </Text>

        <MobileCard title="1. Add or Find Leads" subtitle="No spreadsheets needed">
          <Text style={styles.body}>
            Tap "+ Add Lead" anytime to save a client's name, phone number, budget, and location.
          </Text>
        </MobileCard>

        <MobileCard title="2. Know What to Do Next" subtitle="Daily checklist on your Home screen">
          <Text style={styles.body}>
            Check "What should I do today?" for overdue follow-ups, today's tasks, and recommended client actions.
          </Text>
        </MobileCard>

        <MobileCard title="3. Always Stay in Control" subtitle="Nothing sends without your approval">
          <Text style={styles.body}>
            AI can help write messages and emails, but LeadPilot never sends a single text, email, or call until you review and approve it.
          </Text>
        </MobileCard>

        <View style={styles.actions}>
          <MobileButton title="Get Started — Sign In" onPress={() => router.push('/login')} />
          <MobileButton title="Create New Account" variant="secondary" onPress={() => router.push('/signup')} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgCanvas },
  container: { flexGrow: 1, padding: 24, justifyContent: 'center', gap: 14 },
  title: { color: colors.textPrimary, fontSize: 30, fontWeight: '800' },
  subtitle: { color: colors.textSecondary, fontSize: 15, lineHeight: 22, marginBottom: 4 },
  body: { color: colors.textMuted, fontSize: 13, lineHeight: 20 },
  actions: { gap: 10, marginTop: 8 },
});
