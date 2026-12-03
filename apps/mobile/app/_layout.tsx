import React, { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '@leadpilot/design-system';
import { MobileAuthProvider } from '../src/authContext';

export default function RootLayout() {
  const router = useRouter();

  useEffect(() => {
    // Deep link from notification tap: navigates to review screen ONLY — never auto-approves or auto-sends
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const link = response.notification.request.content.data?.deepLink;
      if (typeof link === 'string' && link.startsWith('/')) {
        router.push(link as never);
      }
    });
    return () => sub.remove();
  }, [router]);

  return (
    <SafeAreaProvider>
      <MobileAuthProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.bgSurface },
            headerTintColor: colors.textPrimary,
            contentStyle: { backgroundColor: colors.bgCanvas },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="onboarding" options={{ title: 'Welcome to LeadPilot', headerShown: false }} />
          <Stack.Screen name="profile-onboarding" options={{ title: 'Complete Your Profile', headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="login" options={{ title: 'Sign In' }} />
          <Stack.Screen name="signup" options={{ title: 'Create Organization' }} />
          <Stack.Screen name="forgot-password" options={{ title: 'Reset Password' }} />
          <Stack.Screen name="workspaces" options={{ title: 'Select Workspace' }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="lead/[id]" options={{ title: 'Lead Profile' }} />
          <Stack.Screen name="approval/[id]" options={{ title: 'Approval Review' }} />
          <Stack.Screen name="thread/[id]" options={{ title: 'Conversation' }} />
          <Stack.Screen name="discovery" options={{ title: 'Lead Discovery' }} />
          <Stack.Screen name="qualification" options={{ title: 'Qualification' }} />
          <Stack.Screen name="buyers" options={{ title: 'Buyer Profiles' }} />
          <Stack.Screen name="sellers" options={{ title: 'Seller Profiles' }} />
          <Stack.Screen name="campaigns" options={{ title: 'Campaigns' }} />
          <Stack.Screen name="campaign/[id]" options={{ title: 'Campaign Details' }} />
          <Stack.Screen name="email-draft" options={{ title: 'Email Draft Review' }} />
          <Stack.Screen name="calls" options={{ title: 'Call History' }} />
          <Stack.Screen name="call/[id]" options={{ title: 'Call Details' }} />
          <Stack.Screen name="deal/[id]" options={{ title: 'Deal Details' }} />
          <Stack.Screen name="properties" options={{ title: 'Properties & Matching' }} />
          <Stack.Screen name="workflows" options={{ title: 'Workflows & Retries' }} />
          <Stack.Screen name="agents" options={{ title: 'AI Specialist Agents' }} />
          <Stack.Screen name="analytics" options={{ title: 'Analytics & BI' }} />
          <Stack.Screen name="integrations" options={{ title: 'Integrations' }} />
          <Stack.Screen name="billing" options={{ title: 'Billing & Quotas' }} />
          <Stack.Screen name="admin" options={{ title: 'Admin & Compliance' }} />
          <Stack.Screen name="tasks" options={{ title: 'Tasks' }} />
          <Stack.Screen name="calendar" options={{ title: 'Calendar' }} />
          <Stack.Screen name="meetings" options={{ title: 'Meetings' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="team" options={{ title: 'Team' }} />
          <Stack.Screen name="profile" options={{ title: 'Profile' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        </Stack>
      </MobileAuthProvider>
    </SafeAreaProvider>
  );
}
