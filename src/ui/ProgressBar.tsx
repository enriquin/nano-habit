import { StyleSheet, View } from 'react-native';

import { useTheme } from './theme';

/** Barra decorativa: el valor se lee en el texto que la acompaña. */
export function ProgressBar({ value, color }: { value: number; color?: string }) {
  const { colors } = useTheme();
  return (
    <View aria-hidden style={[styles.track, { backgroundColor: colors.track }]}>
      <View style={[styles.fill, { width: `${value * 100}%`, backgroundColor: color ?? colors.accent }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
});
