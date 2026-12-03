import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Bot, Home, Kanban, LayoutGrid, Users } from 'lucide-react-native';
import { colors } from '@leadpilot/design-system';
import { useMobileAuth } from '../../src/authContext';

export default function TabsLayout() {
  const { session, loading } = useMobileAuth();

  if (!loading && session && session.user.onboardingCompleted === false) {
    return <Redirect href="/profile-onboarding" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bgSurface },
        headerTintColor: colors.textPrimary,
        tabBarStyle: {
          backgroundColor: colors.bgSurface,
          borderTopColor: colors.borderSubtle,
          height: 64,
          paddingBottom: 8,
          paddingTop: 4,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Home color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="leads"
        options={{
          title: 'Leads',
          tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="pipeline"
        options={{
          title: 'Pipeline',
          tabBarIcon: ({ color, size }) => <Kanban color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{
          title: 'AI Assistant',
          tabBarIcon: ({ color, size }) => <Bot color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'Menu',
          tabBarIcon: ({ color, size }) => <LayoutGrid color={color} size={size} />,
        }}
      />
      {/* Deep-linked routes retained cleanly inside tabs */}
      <Tabs.Screen name="tasks" options={{ href: null, title: 'Tasks & Follow-Ups' }} />
      <Tabs.Screen name="inbox" options={{ href: null, title: 'Messages' }} />
      <Tabs.Screen name="approvals" options={{ href: null, title: 'Review Approvals' }} />
    </Tabs>
  );
}
