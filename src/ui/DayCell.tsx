import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { dayOfMonth, firstEditableDay, weekdayNames, weekdayOf, type Day } from '@/domain/day';

import { Text } from './Text';
import { inkFor, useTheme } from './theme';

type Props = {
  habitName: string;
  color: string;
  day: Day;
  today: Day;
  /** Es el día que se está viendo. */
  selected: boolean;
  marked: boolean;
  scheduled: boolean;
  /** Por qué dejarlo vacío no es un fallo, aunque se pueda marcar: aún no existía o estaba archivado. */
  excuse?: string;
  onToggle: () => void;
};

export function DayCell({ habitName, color, day, today, selected, marked, scheduled, excuse, onToggle }: Props) {
  const { colors, scheme } = useTheme();
  const future = day > today;
  // Una marca en un día que ya no toca (se cambió la frecuencia) se tiene que poder quitar.
  const locked = day < firstEditableDay(today);
  const disabled = locked || (!marked && (future || !scheduled));
  const state = marked ? 'hecho' : future ? 'día futuro' : !scheduled ? 'no toca' : locked ? 'sin marcar' : (excuse ?? 'pendiente');
  const status = locked ? `${state}, ya no se puede cambiar` : state;

  const ink = inkFor(color, scheme);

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
        { backgroundColor: disabled || excuse ? 'transparent' : colors.surfaceRaised },
        excuse && !marked && !disabled && { borderWidth: 1, borderColor: colors.border },
        disabled && { borderWidth: 1, borderStyle: 'dashed', borderColor: scheduled ? colors.border : 'transparent' },
        // En claro, el relleno apenas contrasta con una celda vacía: el borde lo deja claro sin depender del tono.
        marked && scheme === 'light' && { borderWidth: 2, borderColor: ink },
      ]}>
      <Animated.View style={[styles.fill, { backgroundColor: color }, fill]} />
      <Text variant="strong" maxFontSizeMultiplier={1.4} color={marked ? 'onAccent' : disabled ? 'textDisabled' : 'text'} style={styles.number}>
        {dayOfMonth(day)}
      </Text>
      {selected && <View style={[styles.selected, { backgroundColor: marked ? colors.onAccent : ink }]} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  // Sobresale bajo el borde: si no, en las esquinas asoma el fondo.
  fill: { position: 'absolute', inset: -2 },
  number: { fontSize: 14 },
  selected: { position: 'absolute', bottom: 5, width: 16, height: 3, borderRadius: 2 },
});
