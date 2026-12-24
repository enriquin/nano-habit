import { Pressable, StyleSheet } from 'react-native';

import { Icon } from './Icon';
import type { UiIconKey } from './icons';
import { useTheme } from './theme';

type Props = { icon: UiIconKey; label: string; onPress: () => void; filled?: boolean };

export function IconButton({ icon, label, onPress, filled = false }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, filled && { backgroundColor: colors.accent }, pressed && styles.pressed]}>
      <Icon name={icon} size={filled ? 24 : 22} color={filled ? colors.onAccent : colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
});
