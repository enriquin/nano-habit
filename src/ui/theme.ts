import { createContext, useContext } from 'react';

export type ColorScheme = 'light' | 'dark';

const dark = {
  background: '#101214',
  surface: '#1A1D21',
  surfaceRaised: '#262A30',
  tabBar: '#14171A',
  track: '#2A2F35',
  divider: '#2A2F35',
  border: '#3A4047',
  text: '#F2F4F5',
  textMuted: '#9AA3AB',
  textSoft: '#C3CAD0',
  textDisabled: '#8A939B',
  /** Relleno de botones y progreso. Siempre lleva `onAccent` encima. */
  accent: '#C6F24E',
  /** Acento legible como texto o icono sobre el fondo. */
  accentText: '#C6F24E',
  onAccent: '#101214',
  danger: '#FF8FA3',
  heat: ['#30363D', '#4A5A26', '#7E9C36', '#C6F24E'],
};

export type Colors = typeof dark;

const light: Colors = {
  background: '#F5F6F4',
  surface: '#FFFFFF',
  surfaceRaised: '#E9ECE8',
  tabBar: '#FFFFFF',
  track: '#E1E5E0',
  divider: '#E6E9E5',
  border: '#C2C8C1',
  text: '#101214',
  textMuted: '#59626A',
  textSoft: '#3C444B',
  textDisabled: '#69727A',
  accent: '#C6F24E',
  accentText: '#4C6600',
  onAccent: '#101214',
  danger: '#B3263E',
  heat: ['#E1E5E0', '#DDEFA6', '#A9CF3F', '#5F8000'],
};

export const palettes: Record<ColorScheme, Colors> = { light, dark };

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  display: 'SpaceGrotesk_700Bold',
};

export type Theme = { scheme: ColorScheme; colors: Colors };

export const ThemeContext = createContext<Theme>({ scheme: 'dark', colors: dark });

export const useTheme = () => useContext(ThemeContext);
