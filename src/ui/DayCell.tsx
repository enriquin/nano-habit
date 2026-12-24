import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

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

  // Reanimated se salta la animación si el sistema pide reducir el movimiento.
  const filled = useSharedValue(marked ? 1 : 0);
  useEffect(() => {
    filled.set(withTiming(marked ? 1 : 0, { duration: 160 }));
  }, [filled, marked]);
  const fill = useAnimatedStyle(() => ({
    opacity: filled.get(),
    transform: [{ scale: 0.6 + 0.4 * filled.get() }],
  }));

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={`${habitName}, ${weekdayNames[weekdayOf(day)]} ${dayOfMonth(day)}, ${status}`}
      accessibilityState={{ checked: marked, disabled }}
      disabled={disabled}
      onPress={onToggle}
      style={[
        styles.cell,
        { backgroundColor: disabled ? 'transparent' : colors.surfaceRaised },
        disabled && { borderWidth: 1, borderStyle: 'dashed', borderColor: scheduled ? colors.border : 'transparent' },
        !marked && !disabled && day === today && { borderWidth: 2, borderColor: inkFor(color, scheme) },
      ]}>
      <Animated.View style={[styles.fill, { backgroundColor: color }, fill]} />
      <Text variant="strong" color={marked ? 'onAccent' : disabled ? 'textDisabled' : 'text'} style={styles.number}>
        {dayOfMonth(day)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fill: { position: 'absolute', inset: 0, borderRadius: 12 },
  number: { fontSize: 14 },
});
