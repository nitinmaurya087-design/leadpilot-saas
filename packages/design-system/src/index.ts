export const colors = {
  // Strict monochrome enterprise surfaces
  bgCanvas: '#000000',
  bgSurface: '#111111',
  bgCard: '#181818',
  bgCardElevated: '#202020',
  bgHover: '#242424',

  // Borders
  borderSubtle: '#292929',
  borderDefault: '#292929',
  borderStrong: '#444444',

  // Brand accents (Monochrome contrast)
  primary: '#FFFFFF',
  primaryHover: '#E5E5E5',
  primarySoft: 'rgba(255, 255, 255, 0.10)',
  violet: '#D4D4D4',
  violetSoft: 'rgba(255, 255, 255, 0.08)',
  cyan: '#E5E5E5',
  cyanSoft: 'rgba(255, 255, 255, 0.08)',

  // Text hierarchy
  textPrimary: '#FFFFFF',
  textSecondary: '#A1A1A1',
  textMuted: '#A1A1A1',
  textSubtle: '#737373',

  // Monochrome-aligned semantic statuses (high contrast grayscale + restrained indicators)
  success: '#FFFFFF',
  successSoft: 'rgba(255, 255, 255, 0.12)',
  warning: '#D4D4D4',
  warningSoft: 'rgba(255, 255, 255, 0.09)',
  danger: '#A1A1A1',
  dangerSoft: 'rgba(255, 255, 255, 0.07)',
  info: '#E5E5E5',
  infoSoft: 'rgba(255, 255, 255, 0.08)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 18,
  full: 9999,
} as const;

export const typography = {
  fontFamilySans: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  fontFamilyMono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
} as const;

export type SemanticTone = 'neutral' | 'primary' | 'violet' | 'cyan' | 'success' | 'warning' | 'danger';

export function getApprovalTone(status: string): SemanticTone {
  switch (status) {
    case 'PENDING':
      return 'warning';
    case 'APPROVED':
    case 'EXECUTING':
      return 'primary';
    case 'COMPLETED':
      return 'success';
    case 'REJECTED':
    case 'FAILED':
    case 'INVALIDATED':
    case 'EXPIRED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function getPriorityTone(priority: string): SemanticTone {
  switch (priority) {
    case 'HOT':
    case 'HIGH':
      return 'primary';
    case 'WARM':
    case 'MEDIUM':
      return 'warning';
    case 'NURTURE':
      return 'cyan';
    default:
      return 'neutral';
  }
}
