import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors, radii } from '@leadpilot/design-system';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileNotice } from '../src/ui';

export default function MobileProfileOnboardingScreen() {
  const { session, updateProfile } = useMobileAuth();
  const router = useRouter();
  const user = session?.user;

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [country, setCountry] = useState(user?.country ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [companyName, setCompanyName] = useState(user?.companyName ?? session?.activeWorkspace.organizationName ?? '');
  const [title, setTitle] = useState(user?.title ?? 'Organization Owner');
  const [industry, setIndustry] = useState(user?.industry ?? session?.activeWorkspace.industryName ?? 'Real Estate');
  const [website, setWebsite] = useState(user?.website ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function saveProfile() {
    if (!fullName.trim() || !city.trim() || !country.trim()) {
      setError('Full name, city, and country are required to continue.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateProfile({
        fullName: fullName.trim(),
        city: city.trim(),
        country: country.trim(),
        phone: phone.trim() || undefined,
        companyName: companyName.trim() || undefined,
        title: title.trim() || undefined,
        industry: industry.trim() || undefined,
        website: website.trim() || undefined,
        onboardingCompleted: true,
      });
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile details');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <MobileBadge label="FIRST-TIME PROFILE SETUP" tone="cyan" />
        <Text style={styles.title}>Complete Your Profile</Text>
        <Text style={styles.subtitle}>
          Saved once to your LeadPilot account and synced automatically between web and mobile.
        </Text>

        {error ? <MobileNotice message={error} tone="error" /> : null}

        <MobileCard title="Required Details" subtitle="Used for greetings and regional lead context">
          <View style={styles.fieldGap}>
            <Text style={styles.label}>Full Name *</Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="e.g., Jordan Vance"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
            <Text style={styles.label}>City *</Text>
            <TextInput
              value={city}
              onChangeText={setCity}
              placeholder="e.g., Austin"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
            <Text style={styles.label}>Country *</Text>
            <TextInput
              value={country}
              onChangeText={setCountry}
              placeholder="e.g., United States"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
          </View>
        </MobileCard>

        <MobileCard title="Business Details (Optional)" subtitle="Helps tailor AI drafts and workspace records">
          <View style={styles.fieldGap}>
            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="+1 512 555 0199"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
            <Text style={styles.label}>Company Name</Text>
            <TextInput
              value={companyName}
              onChangeText={setCompanyName}
              placeholder="Company Name"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
            <Text style={styles.label}>Job Title</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Managing Broker / Advisor"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
            <Text style={styles.label}>Industry</Text>
            <TextInput
              value={industry}
              onChangeText={setIndustry}
              placeholder="Real Estate"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
            <Text style={styles.label}>Business Website</Text>
            <TextInput
              value={website}
              onChangeText={setWebsite}
              autoCapitalize="none"
              placeholder="https://example.com"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
          </View>
        </MobileCard>

        <MobileButton title={saving ? 'Saving Profile...' : 'Save & Continue'} disabled={saving} onPress={() => void saveProfile()} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 12 },
  title: { color: colors.textPrimary, fontSize: 26, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  fieldGap: { gap: 8 },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', marginTop: 4 },
  input: {
    backgroundColor: colors.bgCanvas,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    padding: 12,
    fontSize: 14,
  },
});
