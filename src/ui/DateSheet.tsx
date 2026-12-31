import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import {
  addDays, dayOfMonth, formatLongDay, formatMonth, monthOf, orderedWeekdays, startOfMonth, weekdayLetters, weekdayOf, type Day, type Weekday,
} from '@/domain/day';

import { Button } from './Button';
import { IconButton } from './IconButton';
import { SheetPanel } from './Sheet';
import { Text } from './Text';
import { useTheme } from './theme';

type Props = {
  title: string;
  /** Día elegido, o `null` si aún no hay ninguno. */
  value: Day | null;
  /** Primer y último día que se pueden elegir. */
  min: Day;
  max?: Day | null;
  firstWeekday: Weekday;
  /** Botón para quedarse sin fecha. */
  clearLabel: string;
  /** Qué pasará con el día elegido. */
  describe: (day: Day) => string;
  onSave: (day: Day | null) => void;
  onClose: () => void;
};

/** Panel con un calendario, mes a mes, para elegir un día. */
export function DateSheet({ title, value, min, max = null, firstWeekday, clearLabel, describe, onSave, onClose }: Props) {
  const { colors } = useTheme();
  const [picked, setPicked] = useState(value);
  const [month, setMonth] = useState(startOfMonth(value && value > min ? value : min));
  const days = monthOf(month);
  const next = addDays(days[days.length - 1], 1);
  const offset = (weekdayOf(month) - firstWeekday + 7) % 7;
  // Siempre seis semanas: si cambiara el alto, las flechas se moverían al pasar de mes.
  const cells: (Day | null)[] = Array.from({ length: 42 }, (_, i) => days[i - offset] ?? null);
  const finish = (day: Day | null) => {
    onClose();
    onSave(day);
  };

  return (
    <SheetPanel title={title} action={{ label: clearLabel, onPress: () => finish(null) }} onClose={onClose}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <IconButton raised icon="back" label="Mes anterior" disabled={month <= min} onPress={() => setMonth(startOfMonth(addDays(month, -1)))} />
          <Text variant="strong" accessibilityLiveRegion="polite">
            {formatMonth(month)}
          </Text>
          <IconButton raised icon="chevron" label="Mes siguiente" disabled={max !== null && next > max} onPress={() => setMonth(next)} />
        </View>
        <View aria-hidden style={styles.week}>
          {orderedWeekdays(firstWeekday).map((day) => (
            <Text key={day} variant="label" color="textMuted" style={styles.weekday}>
              {weekdayLetters[day]}
            </Text>
          ))}
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel={formatMonth(month)} style={styles.weeks}>
          {Array.from({ length: 6 }, (_, row) => (
            <View key={row} style={styles.week}>
              {cells.slice(row * 7, row * 7 + 7).map((day, i) => {
                if (!day) return <View key={i} style={styles.day} />;
                const selected = day === picked;
                const disabled = day < min || (max !== null && day > max);
                return (
                  <Pressable
                    key={i}
                    accessibilityRole="radio"
                    accessibilityLabel={formatLongDay(day)}
                    accessibilityState={{ checked: selected, disabled }}
                    disabled={disabled}
                    onPress={() => setPicked(day)}
                    style={[styles.day, selected && { backgroundColor: colors.accent }]}>
                    <Text
                      variant={selected ? 'strong' : 'body'}
                      maxFontSizeMultiplier={1.4}
                      color={selected ? 'onAccent' : disabled ? 'textDisabled' : 'text'}
                      style={disabled && styles.disabled}>
                      {dayOfMonth(day)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
        <Text variant="caption" color="textMuted" accessibilityLiveRegion="polite">
          {picked ? describe(picked) : 'Elige un día.'}
        </Text>
      </ScrollView>
      <Button title="Guardar" disabled={!picked} onPress={() => finish(picked)} />
    </SheetPanel>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  content: { gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  weeks: { gap: 2 },
  week: { flexDirection: 'row', gap: 4 },
  weekday: { flex: 1, textAlign: 'center' },
  day: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.5 },
});
