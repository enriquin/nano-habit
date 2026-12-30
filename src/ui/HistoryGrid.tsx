import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { dayOfMonth, formatMonth, isWeekend, weekdayLetters, weekdayNames, weekdayOf, type Day } from '@/domain/day';
import { slotsOf, type Group, type Slot } from '@/domain/groups';
import type { Habit, Marks } from '@/domain/habit';
import { historyGrid, type GridCell, type GridRow } from '@/domain/stats';

import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { Text } from './Text';
import { frameFor, inkFor, useTheme } from './theme';

const INITIAL_MONTHS = 2;

type Props = { habits: Habit[]; groups: Group[]; marks: Marks; today: Day };

/** Tabla de días por hábitos, un bloque por mes. Es de consulta: se marca en Hoy. */
export function HistoryGrid({ habits: ungrouped, groups, marks, today }: Props) {
  const [shown, setShown] = useState(INITIAL_MONTHS);
  const slots = slotsOf(ungrouped, groups);
  // Las columnas de un grupo tienen que ir seguidas para poder enmarcarlas.
  const habits = slots.flatMap(membersOf);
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
      <Legend slots={slots} />
      {months.slice(0, shown).map((rows) => (
        <Month key={rows[0].day} slots={slots} habits={habits} rows={rows} today={today} />
      ))}
      {months.length > shown && <Button kind="plain" title="Ver más meses" onPress={() => setShown(shown + 3)} />}
    </>
  );
}

const membersOf = (slot: Slot) => (slot.kind === 'group' ? slot.habits : [slot.habit]);

/** Nombres de las columnas: en la tabla solo cabe el icono. */
function Legend({ slots }: { slots: Slot[] }) {
  const { scheme } = useTheme();
  return (
    <View style={styles.legend}>
      {slots.map((slot) => {
        if (slot.kind === 'habit') return <LegendItem key={slot.habit.id} habit={slot.habit} />;
        const { id, name, icon, color } = slot.group;
        return (
          <View key={`group-${id}`} style={[styles.legendGroup, { borderColor: frameFor(color, scheme) }]}>
            <View accessible accessibilityLabel={`${name}, grupo`} style={styles.legendItem}>
              <Icon name={icon} size={16} color={inkFor(color, scheme)} />
              <Text variant="label" numberOfLines={1} style={styles.legendName}>
                {name}
              </Text>
            </View>
            <View style={styles.legendMembers}>
              {slot.habits.map((habit) => (
                <LegendItem key={habit.id} habit={habit} />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function LegendItem({ habit: { name, icon, color } }: { habit: Habit }) {
  const { scheme } = useTheme();
  return (
    <View style={styles.legendItem}>
      <Icon name={icon} size={16} color={inkFor(color, scheme)} />
      <Text variant="caption" color="textMuted" numberOfLines={1} style={styles.legendName}>
        {name}
      </Text>
    </View>
  );
}

/** Lo que se separa cada columna de la anterior, y el marco de cada grupo. */
function columnsOf(slots: Slot[]) {
  const margins: number[] = [];
  const frames: { group: Group; left: number; width: number }[] = [];
  let x = 0;
  let afterGroup = false;
  for (const slot of slots) {
    const members = membersOf(slot);
    const grouped = slot.kind === 'group';
    // Entre dos marcos seguidos queda también un hueco.
    const margin = (afterGroup ? FRAME : 0) + (grouped ? FRAME : 0);
    if (slot.kind === 'group') {
      frames.push({ group: slot.group, left: x + margin - FRAME + 1, width: members.length * (CELL + GAP) - GAP + 2 * (FRAME - 1) });
    }
    margins.push(margin, ...members.slice(1).map(() => 0));
    x += margin + members.length * (CELL + GAP);
    afterGroup = grouped;
  }
  return { margins, frames };
}

function Month({ slots, habits, rows, today }: { slots: Slot[]; habits: Habit[]; rows: GridRow[]; today: Day }) {
  const { colors, scheme } = useTheme();
  const { margins, frames } = columnsOf(slots);
  // Tonos translúcidos: una celda vacía en fin de semana suma los dos y se sigue distinguiendo.
  const weekend = (day: Day) => isWeekend(day) && { backgroundColor: `${colors.text}24` };
  const fill = (state: GridCell, color: string) =>
    ({ done: color, recovered: `${color}55`, open: `${colors.text}14`, off: 'transparent' })[state];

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
              {habits.map(({ id, icon, color }, i) => (
                <View key={id} style={[styles.cell, { marginLeft: margins[i] }]}>
                  <Icon name={icon} size={16} color={inkFor(color, scheme)} />
                </View>
              ))}
            </View>
            {rows.map(({ day, cells }) => (
              <View key={day} style={[styles.row, styles.cells, weekend(day)]}>
                {habits.map(({ id, color }, i) => (
                  <View
                    key={id}
                    style={[
                      styles.cell,
                      { marginLeft: margins[i], backgroundColor: fill(cells[i], color) },
                      cells[i] === 'recovered' && { borderWidth: 1.5, borderColor: inkFor(color, scheme) },
                    ]}
                  />
                ))}
              </View>
            ))}
            {frames.map(({ group: { id, color }, left, width }) => (
              <View key={id} pointerEvents="none" style={[styles.frame, { left, width, borderColor: frameFor(color, scheme) }]} />
            ))}
          </View>
        </ScrollView>
      </View>
    </Card>
  );
}

function describeRow(day: Day, cells: GridCell[], habits: Habit[]): string {
  const done = habits.flatMap(({ name }, i) => (cells[i] === 'done' ? [name] : cells[i] === 'recovered' ? [`${name}, recuperado otro día`] : []));
  return `${weekdayNames[weekdayOf(day)]} ${dayOfMonth(day)}: ${done.join(', ') || 'nada marcado'}`;
}

const CELL = 24;
const GAP = 2;
/** Del borde de una celda al de su marco. */
const FRAME = 4;

const styles = StyleSheet.create({
  // El hueco de abajo es para que el marco no toque la última celda.
  fill: { flexGrow: 1, paddingBottom: 3 },
  frame: { position: 'absolute', top: 0, bottom: 0, borderWidth: 1.5, borderRadius: 8 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 8, paddingHorizontal: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%' },
  legendGroup: { width: '100%', paddingHorizontal: 10, paddingVertical: 8, gap: 6, borderWidth: 1.5, borderRadius: 12 },
  legendMembers: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 6 },
  legendName: { flexShrink: 1 },
  card: { paddingHorizontal: 12 },
  table: { flexDirection: 'row' },
  head: { height: 28 },
  row: { height: CELL + GAP, flexDirection: 'row', alignItems: 'center' },
  day: { width: 52, gap: 6, paddingLeft: 4 },
  letter: { width: 16, textAlign: 'center' },
  columns: { flexGrow: 1 },
  // El hueco del final deja sitio al marco si el último hábito es de un grupo.
  cells: { flexDirection: 'row', alignItems: 'center', gap: GAP, paddingRight: FRAME },
  cell: { width: CELL, height: CELL, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
});
