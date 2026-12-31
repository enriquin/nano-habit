import { Children, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { Icon } from './Icon';
import { Text } from './Text';
import { useTheme } from './theme';

export function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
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
      {note && (
        <Text variant="caption" color="textMuted" style={styles.note}>
          {note}
        </Text>
      )}
    </View>
  );
}

/** Sin `onPress` solo informa. */
export function Row({ label, value, onPress }: { label: string; value?: string; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={value ? `${label}: ${value}` : label}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Text style={styles.fill}>{label}</Text>
      {value && (
        <Text color="textMuted" style={styles.value}>
          {value}
        </Text>
      )}
      {onPress && <Icon name="chevron" size={18} color={colors.textMuted} />}
    </Pressable>
  );
}

type SwitchRowProps = { label: string; detail: string; value: boolean; onChange: (value: boolean) => void };

/** Interruptor con su explicación. Con `time`, la hora y el texto son un botón que la cambia. */
export function SwitchRow({
  label, detail, value, onChange, time, onPressTime,
}: SwitchRowProps & { time?: string; onPressTime?: () => void }) {
  const { colors } = useTheme();
  const texts = (
    <View style={[styles.fill, styles.texts]}>
      <Text>{label}</Text>
      <Text variant="caption" color="textMuted">
        {detail}
      </Text>
    </View>
  );
  return (
    <View style={styles.row}>
      {time ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label} a las ${time}. ${detail}`}
          accessibilityHint="Cambia la hora"
          onPress={onPressTime}
          style={({ pressed }) => [styles.fill, styles.timed, pressed && styles.pressed]}>
          {texts}
          <View style={[styles.time, { backgroundColor: colors.surfaceRaised }]}>
            <Text variant="strong">{time}</Text>
          </View>
        </Pressable>
      ) : (
        texts
      )}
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
  note: { marginHorizontal: 4 },
  group: { borderRadius: 16, overflow: 'hidden' },
  row: { minHeight: 52, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  value: { fontSize: 14 },
  timed: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  time: { minHeight: 36, borderRadius: 10, paddingHorizontal: 10, justifyContent: 'center' },
  texts: { minHeight: 60, paddingVertical: 8, justifyContent: 'center', gap: 2 },
  pressed: { opacity: 0.6 },
});
