import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useQuery } from '@/data/hooks';
import { weekdayNames } from '@/domain/day';
import { bestWeekday, compliance, heatmap, monthRange, rate, sumCompliance } from '@/domain/stats';
import { NO_STREAK, overallStreak, streakUnit } from '@/domain/streaks';
import { Card } from '@/ui/Card';
import { Heatmap } from '@/ui/Heatmap';
import { HistoryGrid } from '@/ui/HistoryGrid';
import { ProgressBar } from '@/ui/ProgressBar';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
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
  const { colors } = useTheme();
  const today = useToday();
  const [view, setView] = useState<StatsView>('summary');
  const [weeks, setWeeks] = useState(HEATMAP_WEEKS);
  const { habits, marks, streaks, firstWeekday } = useQuery((r) => ({
    habits: r.allHabits(),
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
        <HistoryGrid habits={habits.filter(({ archivedAt }) => archivedAt === null)} marks={marks} today={today} />
      </Screen>
    );
  }

  const overall = overallStreak(habits, marks, today, firstWeekday);
  const byHabit = habits.map((habit) => ({ habit, result: compliance(habit, marks, today, firstWeekday, weeks) }));
  const active = byHabit
    .filter(({ habit }) => habit.archivedAt === null)
    .sort((a, b) => (rate(b.result) ?? -1) - (rate(a.result) ?? -1));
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
        <Figure label="Cumplimiento" value={percent(rate(sumCompliance(byHabit.map(({ result }) => result))))} />
      </View>

      {active.length > 0 && (
        <Card style={styles.habits}>
          <Text variant="strong" accessibilityRole="header">
            Por hábito
          </Text>
          {active.map(({ habit, result }) => {
            const { current, best: longest } = streaks.get(habit.id) ?? NO_STREAK;
            return (
              <View key={habit.id} accessible style={styles.habit}>
                <View style={styles.between}>
                  <Text numberOfLines={1} style={styles.name}>
                    {habit.name}
                  </Text>
                  <Text variant="strong">{percent(rate(result))}</Text>
                </View>
                <ProgressBar value={rate(result) ?? 0} color={habit.color} />
                <Text variant="caption" color="textMuted">
                  Racha {current} · mejor {longest} {streakUnit(longest, habit.scheduleType)}
                </Text>
              </View>
            );
          })}
        </Card>
      )}
    </Screen>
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
});
