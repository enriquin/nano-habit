import type { ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import type { ThemePreference } from '@/domain/settings';

import { palettes, ThemeContext, type ColorScheme } from './theme';

export function ThemeProvider({ preference = 'system', children }: { preference?: ThemePreference; children: ReactNode }) {
  const system = useColorScheme();
  const scheme: ColorScheme = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
  return <ThemeContext value={{ scheme, colors: palettes[scheme] }}>{children}</ThemeContext>;
}
