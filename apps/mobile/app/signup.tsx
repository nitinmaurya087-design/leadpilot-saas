import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, radii } from '@leadpilot/design-system';
import { useMobileAuth } from '../src/authContext';
import { MobileButton, MobileCard } from '../src/ui';

export default function SignupScreen() {
  const { signup } = useMobileAuth();
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [industryCode, setIndustryCode] = useState('real-estate');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleSignup() {
    setError(null);
    try {
      await signup({ fullName, email, password, organizationName, industryCode });
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Signup failed');
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.heading}>Create Organization</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <MobileCard>
          <Text style={styles.label}>Full Name</Text>
          <TextInput value={fullName} onChangeText={setFullName} style={styles.input} />
          <Text style={styles.label}>Organization Name</Text>
          <TextInput value={organizationName} onChangeText={setOrganizationName} style={styles.input} />
          <Text style={styles.label}>Industry Code (real-estate / b2b-consulting)</Text>
          <TextInput value={industryCode} onChangeText={setIndustryCode} autoCapitalize="none" style={styles.input} />
          <Text style={styles.label}>Work Email</Text>
          <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" style={styles.input} />
          <Text style={styles.label}>Password (min 8 chars)</Text>
          <TextInput value={password} onChangeText={setPassword} secureTextEntry style={styles.input} />
          <View style={{ marginTop: 14 }}>
            <MobileButton title="Create & Launch" onPress={handleSignup} />
          </View>
        </MobileCard>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bgCanvas },
  container: { padding: 20, gap: 12 },
  heading: { color: colors.textPrimary, fontSize: 22, fontWeight: '800' },
  label: { color: colors.textSecondary, fontSize: 12, marginTop: 10, marginBottom: 4 },
  input: { backgroundColor: colors.bgSurface, borderColor: colors.borderDefault, borderWidth: 1, borderRadius: radii.md, color: colors.textPrimary, padding: 12 },
  error: { color: '#FFFFFF', backgroundColor: '#181818', borderColor: '#525252', borderWidth: 1, padding: 10, borderRadius: radii.md },
});
