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
  /** Relleno de botones. Siempre lleva `onAccent` encima. */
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

/**
 * Color de un hábito usado como trazo, borde o barra de progreso. Los tonos son claros: sobre fondo claro hay que
 * oscurecerlos para que se distingan. Como relleno se usan tal cual, con `onAccent` encima.
 */
export function inkFor(color: string, scheme: ColorScheme): string {
  if (scheme === 'dark') return color;
  const channels = [1, 3, 5].map((i) => Math.round(parseInt(color.slice(i, i + 2), 16) * 0.5));
  return `#${channels.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Borde que enmarca los hábitos de un grupo: su color, más suave que el de los hábitos. */
export const frameFor = (color: string, scheme: ColorScheme) => `${inkFor(color, scheme)}99`;

export const useTheme = () => useContext(ThemeContext);
