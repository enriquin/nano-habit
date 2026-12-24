import { Pressable, StyleSheet, View } from 'react-native';

import { addDays, describeDay, firstEditableDay, formatLongDay, formatShortDay, type Day } from '@/domain/day';

import { IconButton } from './IconButton';
import { Text } from './Text';
import { useTheme } from './theme';

type Props = { day: Day; today: Day; onChange: (day: Day) => void };

/** Barra inferior con flechas para pasar de un día a otro dentro de los que se pueden editar. */
export function DayPager({ day, today, onChange }: Props) {
  const { colors } = useTheme();
  const isToday = day === today;
  const spoken = `${describeDay(day, today)}, ${formatLongDay(day).toLowerCase()}`;
  return (
    <View style={[styles.bar, { backgroundColor: colors.background, borderTopColor: colors.divider }]}>
      <View style={styles.content}>
        <IconButton icon="back" label="Día anterior" disabled={day <= firstEditableDay(today)} onPress={() => onChange(addDays(day, -1))} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isToday ? spoken : `${spoken}. Volver a hoy`}
          accessibilityState={{ disabled: isToday }}
          disabled={isToday}
          onPress={() => onChange(today)}
          style={styles.label}>
          <Text variant="strong">{`${describeDay(day, today)} · ${formatShortDay(day)}`}</Text>
          {!isToday && (
            <Text variant="caption" color="accentText">
              Volver a hoy
            </Text>
          )}
        </Pressable>
        <IconButton icon="chevron" label="Día siguiente" disabled={isToday} onPress={() => onChange(addDays(day, 1))} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: 1, paddingHorizontal: 20, paddingVertical: 4 },
  content: { width: '100%', maxWidth: 520, alignSelf: 'center', flexDirection: 'row', alignItems: 'center' },
  label: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
