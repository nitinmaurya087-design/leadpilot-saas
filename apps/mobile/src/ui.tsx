import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '@leadpilot/design-system';

export function MobileBadge({
  label,
  tone = 'primary',
}: {
  label: string;
  tone?: 'primary' | 'warning' | 'success' | 'danger' | 'cyan';
}) {
  const bgMap = {
    primary: 'rgba(255, 255, 255, 0.14)',
    warning: 'rgba(255, 255, 255, 0.08)',
    success: '#FFFFFF',
    danger: '#181818',
    cyan: 'rgba(255, 255, 255, 0.10)',
  };
  const fgMap = {
    primary: '#FFFFFF',
    warning: '#D4D4D4',
    success: '#000000',
    danger: '#E5E5E5',
    cyan: '#E5E5E5',
  };
  const borderMap = {
    primary: 'rgba(255, 255, 255, 0.25)',
    warning: '#292929',
    success: '#FFFFFF',
    danger: '#525252',
    cyan: '#292929',
  };
  return (
    <View style={[styles.badge, { backgroundColor: bgMap[tone], borderColor: borderMap[tone] }]}>
      <Text style={[styles.badgeText, { color: fgMap[tone] }]}>{label}</Text>
    </View>
  );
}

export function MobileCard({ children, title, subtitle }: { children: React.ReactNode; title?: string; subtitle?: string }) {
  return (
    <View style={styles.card}>
      {title ? <Text style={styles.cardTitle}>{title}</Text> : null}
      {subtitle ? <Text style={styles.cardSubtitle}>{subtitle}</Text> : null}
      {children}
    </View>
  );
}

export function MobileButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'success' | 'danger';
  disabled?: boolean;
}) {
  const isLightSurface = variant === 'primary' || variant === 'success';
  const bg = isLightSurface
    ? '#FFFFFF'
    : variant === 'danger'
      ? '#141414'
      : '#111111';
  const borderColor = isLightSurface
    ? '#FFFFFF'
    : variant === 'danger'
      ? '#525252'
      : '#292929';
  const fg = isLightSurface ? '#000000' : '#FFFFFF';

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: 1,
          opacity: disabled ? 0.45 : pressed ? 0.82 : 1,
        },
      ]}
    >
      <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function MobileLoading({ label = 'Loading...' }: { label?: string }) {
  return (
    <View style={styles.centerBox}>
      <ActivityIndicator color={colors.primary} size="large" />
      <Text style={styles.mutedText}>{label}</Text>
    </View>
  );
}

export function MobileError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.errorBox}>
      <Text style={styles.errorText}>{message}</Text>
      <MobileButton title="Retry" variant="secondary" onPress={onRetry} />
    </View>
  );
}

export function MobileNotice({ message, tone = 'info' }: { message: string; tone?: 'info' | 'error' }) {
  return (
    <View style={[styles.noticeBox, tone === 'error' ? styles.noticeError : styles.noticeInfo]}>
      <Text style={[styles.noticeText, tone === 'error' ? styles.errorText : styles.infoText]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: radii.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: colors.bgCard,
    borderColor: colors.borderSubtle,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: 16,
    marginBottom: 12,
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  cardSubtitle: {
    color: colors.textMuted,
    fontSize: 12,
    marginBottom: 10,
  },
  button: {
    minHeight: 46,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  centerBox: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  mutedText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  errorBox: {
    backgroundColor: '#141414',
    borderColor: '#525252',
    borderWidth: 1,
    borderRadius: radii.md,
    padding: 16,
    margin: 16,
    gap: 10,
  },
  errorText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '500',
  },
  noticeBox: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: 12,
    marginBottom: 8,
  },
  noticeInfo: {
    backgroundColor: '#111111',
    borderColor: '#292929',
  },
  noticeError: {
    backgroundColor: '#181818',
    borderColor: '#737373',
  },
  noticeText: {
    fontSize: 12,
    lineHeight: 18,
  },
  infoText: {
    color: '#E5E5E5',
  },
});
