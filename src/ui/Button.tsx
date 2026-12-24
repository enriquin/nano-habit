import { Pressable, StyleSheet } from 'react-native';

import { Text } from './Text';
import { useTheme } from './theme';

type Props = { title: string; onPress: () => void; disabled?: boolean; kind?: 'primary' | 'secondary' | 'plain' };

export function Button({ title, onPress, disabled = false, kind = 'primary' }: Props) {
  const { colors } = useTheme();
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary && { backgroundColor: disabled ? colors.surfaceRaised : colors.accent },
        kind === 'secondary' && { backgroundColor: colors.surfaceRaised },
        pressed && styles.pressed,
      ]}>
      <Text variant="strong" color={disabled ? 'textDisabled' : primary ? 'onAccent' : kind === 'secondary' ? 'text' : 'danger'} style={styles.label}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  label: { fontSize: 16 },
  pressed: { opacity: 0.8 },
});
