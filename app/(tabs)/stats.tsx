import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useQuery } from '@/data/hooks';
import { weekdayNames } from '@/domain/day';
import { slotsOf } from '@/domain/groups';
import type { Habit } from '@/domain/habit';
import { bestWeekday, compliance, heatmap, monthRange, rate, sumCompliance, type Compliance } from '@/domain/stats';
import { NO_STREAK, overallStreak, streakUnit, type Streak } from '@/domain/streaks';
import { Card } from '@/ui/Card';
import { Heatmap } from '@/ui/Heatmap';
import { HistoryGrid } from '@/ui/HistoryGrid';
import { Icon } from '@/ui/Icon';
import { ProgressBar } from '@/ui/ProgressBar';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { Text } from '@/ui/Text';
import { frameFor, inkFor, useTheme } from '@/ui/theme';
import { useLargeText } from '@/ui/useLargeText';
import { useToday } from '@/ui/useToday';

const HEATMAP_WEEKS = 16;

type StatsView = 'summary' | 'grid';

const views: { value: StatsView; label: string }[] = [
  { value: 'summary', label: 'Resumen' },
  { value: 'grid', label: 'Grid' },
];

/** Semanas en las que se mide el cumplimiento. */
const periods = [
  { value: 1, label: 'Semana' },
  { value: 4, label: '4 semanas' },
  { value: HEATMAP_WEEKS, label: '16 semanas' },
];

const percent = (value: number | null) => (value === null ? '—' : `${Math.round(value * 100)} %`);
const days = (count: number) => `${count} ${count === 1 ? 'día' : 'días'}`;

export default function StatsScreen() {
  const { colors, scheme } = useTheme();
  const today = useToday();
  const [view, setView] = useState<StatsView>('summary');
  const [weeks, setWeeks] = useState(HEATMAP_WEEKS);
  const { habits, groups, marks, streaks, firstWeekday } = useQuery((r) => ({
    habits: r.allHabits(),
    groups: r.groups(),
    marks: r.marks(),
    streaks: r.streaks(today),
    firstWeekday: r.settings().firstWeekday,
  }));

  if (habits.length === 0) {
    return (
      <Screen>
        <Text variant="title">Estadísticas</Text>
        <Card>
          <Text variant="strong">Aún no hay nada que contar</Text>
          <Text color="textMuted">Cuando crees un hábito y marques días, verás aquí tus rachas y tu cumplimiento.</Text>
        </Card>
      </Screen>
    );
  }

  const header = (
    <>
      <Text variant="title">Estadísticas</Text>
      <Segmented label="Vista" options={views} value={view} onChange={setView} />
    </>
  );

  if (view === 'grid') {
    return (
      <Screen>
        {header}
        <HistoryGrid habits={habits.filter(({ archivedAt }) => archivedAt === null)} groups={groups} marks={marks} today={today} />
      </Screen>
    );
  }

  const overall = overallStreak(habits, marks, today, firstWeekday);
  const results = new Map(habits.map((habit) => [habit.id, compliance(habit, marks, today, firstWeekday, weeks)]));
  const resultOf = (...members: Habit[]) => sumCompliance(members.map(({ id }) => results.get(id)!));
  const byRate = (a: Compliance, b: Compliance) => (rate(b) ?? -1) - (rate(a) ?? -1);
  // De mayor a menor: cada grupo ocupa el sitio que le da su conjunto, y dentro van igual.
  const active = habits.filter(({ archivedAt }) => archivedAt === null).sort((a, b) => byRate(resultOf(a), resultOf(b)));
  const slots = slotsOf(active, groups)
    .map((slot) => ({ slot, result: slot.kind === 'group' ? resultOf(...slot.habits) : resultOf(slot.habit) }))
    .sort((a, b) => byRate(a.result, b.result));
  const line = (habit: Habit) => (
    <HabitLine key={habit.id} habit={habit} result={resultOf(habit)} streak={streaks.get(habit.id) ?? NO_STREAK} />
  );
  const cells = heatmap(habits, marks, today, firstWeekday, HEATMAP_WEEKS);
  const activeDayCount = cells.filter(({ level }) => level).length;
  const best = bestWeekday(habits, marks, today, firstWeekday, HEATMAP_WEEKS);

  return (
    <Screen>
      {header}
      <View style={styles.row}>
        <Figure label="Racha actual" value={days(overall.current)} />
        <Figure label="Mejor racha" value={days(overall.best)} />
      </View>

      <Card>
        <View style={styles.between}>
          <Text variant="strong" accessibilityRole="header">
            Actividad semanal
          </Text>
          <Text variant="caption" color="textMuted">
            {monthRange(cells)}
          </Text>
        </View>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Mapa de calor de las últimas ${HEATMAP_WEEKS} semanas: ${days(activeDayCount)} con actividad`}>
          <Heatmap cells={cells} palette={colors.heat} />
        </View>
        <View style={styles.between}>
          <Text variant="caption" color="textMuted">
            {best === null ? 'Sin marcas todavía' : `Tu mejor día: ${weekdayNames[best]}`}
          </Text>
          <View aria-hidden style={styles.legend}>
            <Text variant="caption" color="textMuted">
              Menos
            </Text>
            {colors.heat.map((color) => (
              <View key={color} style={[styles.swatch, { backgroundColor: color }]} />
            ))}
            <Text variant="caption" color="textMuted">
              Más
            </Text>
          </View>
        </View>
      </Card>

      {/* El periodo solo afecta a lo que va debajo: las rachas y el mapa son siempre los mismos. */}
      <Segmented label="Periodo del cumplimiento" options={periods} value={weeks} onChange={setWeeks} />
      <View style={styles.row}>
        <Figure label="Cumplimiento" value={percent(rate(resultOf(...habits)))} />
      </View>

      {slots.length > 0 && (
        <Card style={styles.habits}>
          <Text variant="strong" accessibilityRole="header">
            Por hábito
          </Text>
          {slots.map(({ slot, result }) => {
            if (slot.kind === 'habit') return line(slot.habit);
            const { id, name, icon, color } = slot.group;
            return (
              <View key={`group-${id}`} style={[styles.group, { borderColor: frameFor(color, scheme) }]}>
                <View accessible accessibilityLabel={`${name}, grupo: ${percent(rate(result))}`} style={styles.groupHeader}>
                  <Icon name={icon} size={18} color={inkFor(color, scheme)} />
                  <Text variant="strong" numberOfLines={1} style={styles.groupName}>
                    {name}
                  </Text>
                  <Text variant="strong">{percent(rate(result))}</Text>
                </View>
                {slot.habits.map(line)}
              </View>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}

function HabitLine({ habit, result, streak }: { habit: Habit; result: Compliance; streak: Streak }) {
  return (
    <View accessible style={styles.habit}>
      <View style={styles.between}>
        <Text numberOfLines={1} style={styles.name}>
          {habit.name}
        </Text>
        <Text variant="strong">{percent(rate(result))}</Text>
      </View>
      <ProgressBar value={rate(result) ?? 0} color={habit.color} />
      <Text variant="caption" color="textMuted">
        Racha {streak.current} · mejor {streak.best} {streakUnit(streak.best, habit.scheduleType)}
      </Text>
    </View>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  const [figure, unit] = value.split(' ');
  const large = useLargeText();
  return (
    <Card accessible accessibilityLabel={`${label}: ${value}`} style={[styles.figure, large && styles.largeFigure]}>
      <Text variant="figure" numberOfLines={1} adjustsFontSizeToFit>
        {figure}
        <Text variant="small" color="textMuted">
          {unit ? ` ${unit}` : ''}
        </Text>
      </Text>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  between: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  figure: { flex: 1, paddingHorizontal: 12, paddingVertical: 12, gap: 4 },
  // Con letra grande caben dos por fila.
  largeFigure: { flexBasis: '40%' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  habits: { gap: 14 },
  habit: { gap: 6 },
  name: { flex: 1, fontSize: 14 },
  // Sale un poco del margen de la tarjeta para que las barras no se acorten.
  group: { marginHorizontal: -8, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12, gap: 12, borderWidth: 1.5, borderRadius: 14 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  groupName: { flex: 1 },
});
