import { Pressable, StyleSheet } from 'react-native';

import { dayOfMonth, weekdayNames, weekdayOf, type Day } from '@/domain/day';

import { Text } from './Text';
import { inkFor, useTheme } from './theme';

type Props = {
  habitName: string;
  color: string;
  day: Day;
  today: Day;
  marked: boolean;
  scheduled: boolean;
  onToggle: () => void;
};

export function DayCell({ habitName, color, day, today, marked, scheduled, onToggle }: Props) {
  const { colors, scheme } = useTheme();
  const future = day > today;
  // Una marca en un día que ya no toca (se cambió la frecuencia) se tiene que poder quitar.
  const disabled = !marked && (future || !scheduled);
  const status = marked ? 'hecho' : future ? 'día futuro' : scheduled ? 'pendiente' : 'no toca';

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={`${habitName}, ${weekdayNames[weekdayOf(day)]} ${dayOfMonth(day)}, ${status}`}
      accessibilityState={{ checked: marked, disabled }}
      disabled={disabled}
      onPress={onToggle}
      style={[
        styles.cell,
        { backgroundColor: marked ? color : disabled ? 'transparent' : colors.surfaceRaised },
        disabled && { borderWidth: 1, borderStyle: 'dashed', borderColor: scheduled ? colors.border : 'transparent' },
        !disabled && day === today && { borderWidth: 2, borderColor: inkFor(color, scheme) },
      ]}>
      <Text variant="strong" color={marked ? 'onAccent' : disabled ? 'textDisabled' : 'text'} style={styles.number}>
        {dayOfMonth(day)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  number: { fontSize: 14 },
});
