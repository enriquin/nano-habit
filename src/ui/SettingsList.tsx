import { Children, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { Icon } from './Icon';
import { Text } from './Text';
import { useTheme } from './theme';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <Text variant="label" color="textMuted" accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <View style={[styles.group, { backgroundColor: colors.surface }]}>
        {Children.toArray(children).map((child, i) => (
          <View key={i} style={i > 0 && { borderTopWidth: 1, borderTopColor: colors.divider }}>
            {child}
          </View>
        ))}
      </View>
    </View>
  );
}

export function Row({ label, value, onPress }: { label: string; value?: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Text style={styles.fill}>{label}</Text>
      {value && (
        <Text color="textMuted" style={styles.value}>
          {value}
        </Text>
      )}
      <Icon name="chevron" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

type SwitchRowProps = {
  label: string;
  time: string;
  detail: string;
  value: boolean;
  onChange: (value: boolean) => void;
  onPressTime: () => void;
};

export function ReminderRow({ label, time, detail, value, onChange, onPressTime }: SwitchRowProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} a las ${time}. ${detail}`}
        accessibilityHint="Cambia la hora"
        onPress={onPressTime}
        style={({ pressed }) => [styles.fill, styles.reminder, pressed && styles.pressed]}>
        <Text>
          {label} · {time}
        </Text>
        <Text variant="caption" color="textMuted">
          {detail}
        </Text>
      </Pressable>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.accent, false: colors.border }}
        thumbColor={colors.text}
        ios_backgroundColor={colors.border}
        // En web, `thumbColor` no se aplica al interruptor encendido.
        {...Platform.select({ web: { activeThumbColor: colors.text } })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  section: { gap: 8 },
  title: { marginLeft: 4 },
  group: { borderRadius: 16, overflow: 'hidden' },
  row: { minHeight: 52, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  value: { fontSize: 14 },
  reminder: { minHeight: 60, justifyContent: 'center', gap: 2 },
  pressed: { opacity: 0.6 },
});
