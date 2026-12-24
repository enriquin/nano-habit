import { Pressable, StyleSheet } from 'react-native';

import { Text } from './Text';
import { useTheme } from './theme';

type Props = { label: string; symbol: '−' | '+'; disabled?: boolean; onPress: () => void };

/** Botón cuadrado para subir o bajar un número. */
export function StepButton({ label, symbol, disabled = false, onPress }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, { borderColor: colors.border }]}>
      <Text color={disabled ? 'textDisabled' : 'text'} style={styles.symbol}>
        {symbol}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  symbol: { fontSize: 20 },
});
