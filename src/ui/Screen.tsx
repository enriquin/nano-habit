import type { ComponentProps, ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from './theme';

type Props = { children: ReactNode; footer?: ReactNode; scroll?: ComponentProps<typeof ScrollView> };

/** Contenedor de las pantallas con pestañas: área segura superior, scroll y, si hay, un pie fijo. */
export function Screen({ children, footer, scroll }: Props) {
  const { colors } = useTheme();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScrollView {...scroll} contentContainerStyle={styles.content}>{children}</ScrollView>
      {footer}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 24, paddingBottom: 24, gap: 14 },
});
