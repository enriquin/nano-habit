import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { dayOfMonth, formatMonth, isWeekend, weekdayLetters, weekdayNames, weekdayOf, type Day } from '@/domain/day';
import type { Habit, Marks } from '@/domain/habit';
import { historyGrid, type GridCell, type GridRow } from '@/domain/stats';

import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { Text } from './Text';
import { inkFor, useTheme } from './theme';

const INITIAL_MONTHS = 2;

type Props = { habits: Habit[]; marks: Marks; today: Day };

/** Tabla de días por hábitos, un bloque por mes. Es de consulta: se marca en Hoy. */
export function HistoryGrid({ habits, marks, today }: Props) {
  const [shown, setShown] = useState(INITIAL_MONTHS);
  const months = historyGrid(habits, marks, today);

  if (months.length === 0) {
    return (
      <Card>
        <Text color="textMuted">Aquí verás tus hábitos activos, día a día.</Text>
      </Card>
    );
  }
  return (
    <>
      <Legend habits={habits} />
      {months.slice(0, shown).map((rows) => (
        <Month key={rows[0].day} habits={habits} rows={rows} today={today} />
      ))}
      {months.length > shown && <Button kind="plain" title="Ver más meses" onPress={() => setShown(shown + 3)} />}
    </>
  );
}

/** Nombres de las columnas: en la tabla solo cabe el icono. */
function Legend({ habits }: { habits: Habit[] }) {
  const { scheme } = useTheme();
  return (
    <View style={styles.legend}>
      {habits.map(({ id, name, icon, color }) => (
        <View key={id} style={styles.legendItem}>
          <Icon name={icon} size={16} color={inkFor(color, scheme)} />
          <Text variant="caption" color="textMuted" numberOfLines={1} style={styles.legendName}>
            {name}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Month({ habits, rows, today }: { habits: Habit[]; rows: GridRow[]; today: Day }) {
  const { colors, scheme } = useTheme();
  // Tonos translúcidos: una celda vacía en fin de semana suma los dos y se sigue distinguiendo.
  const weekend = (day: Day) => isWeekend(day) && { backgroundColor: `${colors.text}24` };
  const fill = (state: GridCell, color: string) =>
    ({ done: color, open: `${colors.text}14`, off: 'transparent' })[state];

  return (
    <Card style={styles.card}>
      <Text variant="strong" accessibilityRole="header">
        {formatMonth(rows[0].day)}
      </Text>
      <View style={styles.table}>
        {/* La columna de los días queda fija; el lector de pantalla lee aquí la fila entera. */}
        <View>
          <View style={styles.head} />
          {rows.map(({ day, cells }) => (
            <View key={day} accessible accessibilityLabel={describeRow(day, cells, habits)} style={[styles.row, styles.day, weekend(day)]}>
              <Text variant="caption" color="textMuted" maxFontSizeMultiplier={1.3} style={styles.letter}>
                {weekdayLetters[weekdayOf(day)]}
              </Text>
              <Text variant="label" maxFontSizeMultiplier={1.3} color={day === today ? 'accentText' : 'text'}>
                {dayOfMonth(day)}
              </Text>
            </View>
          ))}
        </View>
        <ScrollView
          horizontal
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          contentContainerStyle={styles.columns}>
          <View style={styles.fill}>
            <View style={[styles.cells, styles.head]}>
              {habits.map(({ id, icon, color }) => (
                <View key={id} style={styles.cell}>
                  <Icon name={icon} size={16} color={inkFor(color, scheme)} />
                </View>
              ))}
            </View>
            {rows.map(({ day, cells }) => (
              <View key={day} style={[styles.row, styles.cells, weekend(day)]}>
                {habits.map(({ id, color }, i) => (
                  <View key={id} style={[styles.cell, { backgroundColor: fill(cells[i], color) }]} />
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
    </Card>
  );
}

function describeRow(day: Day, cells: GridCell[], habits: Habit[]): string {
  const done = habits.filter((_, i) => cells[i] === 'done').map(({ name }) => name);
  return `${weekdayNames[weekdayOf(day)]} ${dayOfMonth(day)}: ${done.join(', ') || 'nada marcado'}`;
}

const CELL = 24;
const GAP = 2;

const styles = StyleSheet.create({
  fill: { flexGrow: 1 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 8, paddingHorizontal: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%' },
  legendName: { flexShrink: 1 },
  card: { paddingHorizontal: 12 },
  table: { flexDirection: 'row' },
  head: { height: 28 },
  row: { height: CELL + GAP, flexDirection: 'row', alignItems: 'center' },
  day: { width: 52, gap: 6, paddingLeft: 4 },
  letter: { width: 16, textAlign: 'center' },
  columns: { flexGrow: 1 },
  cells: { flexDirection: 'row', alignItems: 'center', gap: GAP },
  cell: { width: CELL, height: CELL, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
});
