import { StyleSheet, View, type ViewProps } from 'react-native';

import { useTheme } from './theme';

export function Card({ style, ...rest }: ViewProps) {
  const { colors } = useTheme();
  return <View {...rest} style={[styles.card, { backgroundColor: colors.surface }, style]} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16, gap: 10 },
});
