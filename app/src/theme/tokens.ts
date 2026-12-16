export type ThemeMode = 'light' | 'dark';

export type ThemeColors = {
  background: string;
  surface: string;
  surfaceElevated: string;
  card: string;
  chip: string;
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  primaryForeground: string;
  danger: string;
  inverse: string;
  tabBar: string;
  tabIdle: string;
  tabActive: string;
  tabActiveText: string;
  tabIconActive: string;
  iconMuted: string;
  track: string;
  statusBar: 'light' | 'dark';
};

export const lightColors: ThemeColors = {
  background: '#F5F5F5',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  card: '#FFFFFF',
  chip: '#EFEFEF',
  text: '#111111',
  textMuted: '#8E8E93',
  border: 'rgba(0,0,0,0.08)',
  primary: '#E2F163',
  primaryForeground: '#0A0A0A',
  danger: '#FF3B30',
  inverse: '#111111',
  tabBar: '#111111',
  tabIdle: '#2A2A2A',
  tabActive: '#FFFFFF',
  tabActiveText: '#111111',
  tabIconActive: '#FFFFFF',
  iconMuted: '#A0A0A0',
  track: '#E8E8E8',
  statusBar: 'dark',
};

export const darkColors: ThemeColors = {
  background: '#000000',
  surface: '#121212',
  surfaceElevated: '#1C1C1E',
  card: '#1C1C1E',
  chip: '#2C2C2E',
  text: '#FFFFFF',
  textMuted: '#8E8E93',
  border: 'rgba(255,255,255,0.08)',
  primary: '#E2F163',
  primaryForeground: '#0A0A0A',
  danger: '#FF3B30',
  inverse: '#FFFFFF',
  tabBar: '#111111',
  tabIdle: '#2A2A2A',
  tabActive: '#FFFFFF',
  tabActiveText: '#111111',
  tabIconActive: '#FFFFFF',
  iconMuted: '#A0A0A0',
  track: '#3A3A3C',
  statusBar: 'light',
};
