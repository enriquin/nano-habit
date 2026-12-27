import { Pressable, StyleSheet, View } from 'react-native';

import { dayOfMonth, type Day } from '@/domain/day';
import type { Habit } from '@/domain/habit';

import { dayStatus } from './dayStatus';
import { MarkFill } from './MarkFill';
import { Text } from './Text';
import { inkFor, useTheme } from './theme';

type Props = {
  habit: Habit;
  day: Day;
  today: Day;
  /** Es el día que se está viendo. */
  selected: boolean;
  marked: boolean;
  onToggle: () => void;
};

export function DayCell({ habit, day, today, selected, marked, onToggle }: Props) {
  const { colors, scheme } = useTheme();
  const { scheduled, excused, disabled, label } = dayStatus(habit, day, today, marked);
  const ink = inkFor(habit.color, scheme);

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: marked, disabled }}
      disabled={disabled}
      onPress={onToggle}
      style={[
        styles.cell,
        { backgroundColor: disabled || excused ? 'transparent' : colors.surfaceRaised },
        excused && !marked && !disabled && { borderWidth: 1, borderColor: colors.border },
        disabled && { borderWidth: 1, borderStyle: 'dashed', borderColor: scheduled ? colors.border : 'transparent' },
        // En claro, el relleno apenas contrasta con una celda vacía: el borde lo deja claro sin depender del tono.
        marked && scheme === 'light' && { borderWidth: 2, borderColor: ink },
      ]}>
      <MarkFill color={habit.color} marked={marked} />
      <Text variant="strong" maxFontSizeMultiplier={1.4} color={marked ? 'onAccent' : disabled ? 'textDisabled' : 'text'} style={styles.number}>
        {dayOfMonth(day)}
      </Text>
      {selected && <View style={[styles.selected, { backgroundColor: marked ? colors.onAccent : ink }]} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  number: { fontSize: 14 },
  selected: { position: 'absolute', bottom: 5, width: 16, height: 3, borderRadius: 2 },
});
