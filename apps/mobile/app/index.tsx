import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@leadpilot/design-system';
import { useMobileAuth } from '../src/authContext';

export default function SplashScreen() {
  const { session, loading } = useMobileAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (session) {
      router.replace('/(tabs)');
    } else {
      router.replace('/onboarding');
    }
  }, [loading, session, router]);

  return (
    <View style={styles.container}>
      <Text style={styles.logo}>LeadPilot</Text>
      <Text style={styles.tagline}>Find Better Leads. Build Better Relationships. Close More Deals.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgCanvas, alignItems: 'center', justifyContent: 'center', padding: 24 },
  logo: { color: colors.textPrimary, fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  tagline: { color: colors.textMuted, fontSize: 13, textAlign: 'center', marginTop: 10 },
});
