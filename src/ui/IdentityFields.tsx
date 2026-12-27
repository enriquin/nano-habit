import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { MAX_NAME_LENGTH } from '@/domain/habit';

import { habitColors } from './habitOptions';
import { Icon } from './Icon';
import { habitIcons } from './icons';
import { Text } from './Text';
import { fonts, inkFor, useTheme } from './theme';

/** Nombre, icono y color: lo que comparten los hábitos y los grupos. */
export function NameInput({ value, placeholder, onChange }: { value: string; placeholder: string; onChange: (name: string) => void }) {
  const { colors } = useTheme();
  return (
    <TextInput
      accessibilityLabel="Nombre"
      value={value}
      onChangeText={onChange}
      maxLength={MAX_NAME_LENGTH}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      returnKeyType="done"
      style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
    />
  );
}

export function IconPicker({ icon, color, onChange }: { icon: string; color: string; onChange: (icon: string) => void }) {
  const { colors, scheme } = useTheme();
  const ink = inkFor(color, scheme);
  return (
    <View style={styles.group}>
      <Text variant="label" color="textMuted">
        Icono
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Icono" style={styles.wrap}>
        {Object.entries(habitIcons).map(([key, { label }]) => {
          const selected = key === icon;
          return (
            <Pressable
              key={key}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(key)}
              style={[styles.icon, { backgroundColor: colors.surface, borderColor: selected ? ink : 'transparent' }]}>
              <Icon name={key} color={selected ? ink : colors.textSoft} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ColorPicker({ color, onChange }: { color: string; onChange: (color: string) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.group}>
      <Text variant="label" color="textMuted">
        Color
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Color" style={styles.colors}>
        {habitColors.map(({ hex, label }) => {
          const selected = hex === color;
          return (
            <Pressable
              key={hex}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(hex)}
              style={[styles.ring, { borderColor: selected ? colors.text : 'transparent' }]}>
              <View style={[styles.color, { backgroundColor: hex }]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 4, fontFamily: fonts.medium, fontSize: 16 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  icon: { flexBasis: '14%', minWidth: 44, flexGrow: 1, height: 52, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  colors: { flexDirection: 'row', justifyContent: 'space-between', gap: 2 },
  ring: { flex: 1, maxWidth: 50, aspectRatio: 1, borderRadius: 25, padding: 3, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  color: { alignSelf: 'stretch', flex: 1, borderRadius: 20 },
});
