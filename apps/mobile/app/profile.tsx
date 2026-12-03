import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, radii } from '@leadpilot/design-system';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileNotice } from '../src/ui';

export default function MobileProfileScreen() {
  const { session, updateProfile, refreshSession, logout } = useMobileAuth();
  const router = useRouter();
  const user = session?.user;

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [country, setCountry] = useState(user?.country ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [companyName, setCompanyName] = useState(user?.companyName ?? '');
  const [title, setTitle] = useState(user?.title ?? '');
  const [industry, setIndustry] = useState(user?.industry ?? '');
  const [website, setWebsite] = useState(user?.website ?? '');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName ?? '');
    setCity(user.city ?? '');
    setCountry(user.country ?? '');
    setPhone(user.phone ?? '');
    setCompanyName(user.companyName ?? '');
    setTitle(user.title ?? '');
    setIndustry(user.industry ?? '');
    setWebsite(user.website ?? '');
  }, [user]);

  async function saveProfile() {
    if (!fullName.trim()) {
      setError('Full Name is required.');
      return;
    }
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const updated = await updateProfile({
        fullName: fullName.trim(),
        city: city.trim() || undefined,
        country: country.trim() || undefined,
        phone: phone.trim() || undefined,
        companyName: companyName.trim() || undefined,
        title: title.trim() || undefined,
        industry: industry.trim() || undefined,
        website: website.trim() || undefined,
        onboardingCompleted: true,
      });
      setNotice(`Saved "${updated.fullName}" to PostgreSQL. Web and Mobile stay synchronized.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  }

  async function syncFromServer() {
    setNotice(null);
    setError(null);
    try {
      await refreshSession();
      setNotice('Synced latest profile from server.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh profile');
    }
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <MobileCard title={user?.fullName ?? 'User'} subtitle={user?.email}>
        <View style={{ gap: 6 }}>
          <MobileBadge label={session?.activeWorkspace.role ?? 'MEMBER'} tone="cyan" />
          <Text style={styles.text}>Workspace: {session?.activeWorkspace.name}</Text>
          {user?.city || user?.country ? (
            <Text style={styles.text}>Location: {[user.city, user.country].filter(Boolean).join(', ')}</Text>
          ) : null}
        </View>
      </MobileCard>

      {notice ? <MobileNotice message={notice} /> : null}
      {error ? <MobileNotice message={error} tone="error" /> : null}

      <MobileCard title="Edit Shared Profile" subtitle="Changes update PostgreSQL, Web, and Mobile">
        <View style={styles.formGap}>
          <Text style={styles.label}>Full Name *</Text>
          <TextInput value={fullName} onChangeText={setFullName} placeholder="Full Name" placeholderTextColor={colors.textSubtle} style={styles.input} />
          <Text style={styles.label}>City</Text>
          <TextInput value={city} onChangeText={setCity} placeholder="City" placeholderTextColor={colors.textSubtle} style={styles.input} />
          <Text style={styles.label}>Country</Text>
          <TextInput value={country} onChangeText={setCountry} placeholder="Country" placeholderTextColor={colors.textSubtle} style={styles.input} />
          <Text style={styles.label}>Phone Number</Text>
          <TextInput value={phone} onChangeText={setPhone} placeholder="+1 555 0100" placeholderTextColor={colors.textSubtle} style={styles.input} />
          <Text style={styles.label}>Company Name</Text>
          <TextInput value={companyName} onChangeText={setCompanyName} placeholder="Company Name" placeholderTextColor={colors.textSubtle} style={styles.input} />
          <Text style={styles.label}>Job Title</Text>
          <TextInput value={title} onChangeText={setTitle} placeholder="Job Title" placeholderTextColor={colors.textSubtle} style={styles.input} />
          <Text style={styles.label}>Industry</Text>
          <TextInput value={industry} onChangeText={setIndustry} placeholder="Real Estate" placeholderTextColor={colors.textSubtle} style={styles.input} />
          <Text style={styles.label}>Business Website</Text>
          <TextInput value={website} onChangeText={setWebsite} autoCapitalize="none" placeholder="https://example.com" placeholderTextColor={colors.textSubtle} style={styles.input} />

          <MobileButton title={saving ? 'Saving...' : 'Save & Sync Profile'} disabled={saving} onPress={() => void saveProfile()} />
          <MobileButton title="Refresh Profile from Server" variant="secondary" onPress={() => void syncFromServer()} />
        </View>
      </MobileCard>

      <MobileButton title="Switch Workspace" variant="secondary" onPress={() => router.push('/workspaces')} />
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
  content: { padding: 16, gap: 10 },
  text: { color: colors.textSecondary, fontSize: 13 },
  formGap: { gap: 8 },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', marginTop: 4 },
  input: {
    backgroundColor: colors.bgCanvas,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    padding: 11,
    fontSize: 14,
  },
});
