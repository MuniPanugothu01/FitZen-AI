/**
 * FitZen AI design tokens.
 * Primary lime from gender/onboarding reference — used project-wide.
 */
export const colors = {
  // Reference volt lime — CTAs, selection, accent keywords
  primary: '#E2F163',
  primaryDark: '#C9D84A',
  primaryForeground: '#0A0A0A',

  // Dark surfaces (gender & dark onboarding screens)
  black: '#000000',
  surfaceDark: '#1A1A1A',
  surfaceDarkElevated: 'rgba(255,255,255,0.12)',
  mutedDark: 'rgba(255,255,255,0.35)',
  progressInactiveDark: '#3A3A3A',

  // Supporting brand teal
  brand: '#20A98B',
  brandDark: '#167D69',

  accent: '#E2F163',
  // App shell follows dark onboarding theme
  background: '#000000',
  white: '#FFFFFF',
  foreground: '#F5FAF8',
  muted: '#9AA39E',
  border: 'rgba(255,255,255,0.12)',
  cardBorder: 'rgba(255,255,255,0.16)',
  progressInactive: 'rgba(255,255,255,0.14)',
  mint: '#1A1F12',
  selectedSurface: 'rgba(226,241,99,0.14)',
} as const;

export type ColorToken = keyof typeof colors;
