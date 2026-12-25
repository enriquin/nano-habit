import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useQuery, useRepository } from '@/data/hooks';
import { formatLongDay, monthName, startOfMonth, weekdayLetters, weekdayOf, weekOf, type Day } from '@/domain/day';
import { countIn, daysOf, describeSchedule, isPeriodic, periodOf, progressOn } from '@/domain/habit';
import { describeTonight } from '@/domain/reminders';
import { describeStreak, NO_STREAK, overallStreak } from '@/domain/streaks';
import { tapFeedback } from '@/platform/haptics';
import { answerCrashReports, useCrashReports } from '@/platform/useCrashReports';
import { useExactReminders, useReminderPermission } from '@/platform/useReminders';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { DayPager } from '@/ui/DayPager';
import { HabitCard } from '@/ui/HabitCard';
import { Icon } from '@/ui/Icon';
import { IconButton } from '@/ui/IconButton';
import { ProgressBar } from '@/ui/ProgressBar';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useNow } from '@/ui/useNow';
import { useToday } from '@/ui/useToday';

export default function TodayScreen() {
  const router = useRouter();
  const repository = useRepository();
  const today = useToday();
  const now = useNow();
  // Lo elegido solo vale para el día en que se eligió: a medianoche se vuelve a hoy.
  const [picked, setPicked] = useState({ day: today, today });
  const selected = picked.today === today ? picked.day : today;
  const isToday = selected === today;
  const { colors } = useTheme();
  const permission = useReminderPermission();
  const exact = useExactReminders();
  const crashReports = useCrashReports();
  const { habits, all, marks, streaks, settings } = useQuery((r) => ({
    habits: r.activeHabits(),
    all: r.allHabits(),
    streaks: r.streaks(today),
    marks: r.marks(),
    settings: r.settings(),
  }));

  const { firstWeekday } = settings;
  const week = weekOf(selected, firstWeekday);
  const { done, total } = progressOn(habits, marks, selected, firstWeekday);
  const overall = overallStreak(all, marks, today, firstWeekday);
  // `undefined` es que aún se está leyendo: solo se avisa si está denegado de verdad.
  const tonight = describeTonight({
    settings, habits, marks,
    now,
    allowed: permission !== 'denied',
    exact: exact !== false,
  });

  return (
    <Screen footer={habits.length > 0 && <DayPager day={selected} today={today} onChange={(day) => setPicked({ day, today })} />}>
      <View style={styles.header}>
        <View style={styles.fill}>
          <Text variant="small" color="textMuted">
            {formatLongDay(selected)}
          </Text>
          {/* El nombre puede tener 20 letras: la frase se encoge para caber en una línea. */}
          <Text variant="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.3}>
            {settings.userName ? `Hola ${settings.userName}` : 'Hoy'}
          </Text>
        </View>
        <IconButton filled icon="plus" label="Nuevo hábito" onPress={() => router.push('/habit/new')} />
      </View>

      {habits.length === 0 ? (
        <Card>
          <Text variant="strong">Todavía no tienes hábitos</Text>
          <Text color="textMuted">Crea el primero y marca cada día que lo cumplas.</Text>
          <Button title="Crear mi primer hábito" onPress={() => router.push('/habit/new')} />
        </Card>
      ) : (
        <>
          <Card>
            <View style={styles.summary}>
              <Text variant="strong" style={styles.progress}>
                {describeProgress(done, total, isToday)}
              </Text>
              <Text variant="small" color="textMuted">
                {describeStreak(overall)}
              </Text>
            </View>
            <ProgressBar value={total === 0 ? 0 : done / total} />
          </Card>
          <View aria-hidden style={styles.weekdays}>
            {week.map((day) => (
              <Text key={day} variant="caption" color={day === selected ? 'onAccent' : 'textMuted'} style={[styles.weekday, day === selected && { backgroundColor: colors.accent }]}>
                {weekdayLetters[weekdayOf(day)]}
              </Text>
            ))}
          </View>
          {habits.map((habit) => (
            <HabitCard
              key={habit.id}
              habit={habit}
              week={week}
              today={today}
              selected={selected}
              markedDays={daysOf(marks, habit.id)}
              schedule={describeSchedule(habit, firstWeekday)}
              streak={[
                ...(isPeriodic(habit.scheduleType)
                  ? [
                      `${countIn(periodOf(habit.scheduleType, selected, firstWeekday), habit, marks)} de ${habit.timesPerPeriod} ` +
                        (habit.scheduleType === 'monthly' ? describeMonth(selected, today) : week.includes(today) ? 'esta semana' : 'esa semana'),
                    ]
                  : []),
                describeStreak(streaks.get(habit.id) ?? NO_STREAK, habit.scheduleType),
              ].join(' · ')}
              onToggle={(day) => {
                repository.toggleMark(habit.id, day);
                tapFeedback();
              }}
              onEdit={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
            />
          ))}
          {/* En otros días se oculta, pero guarda su hueco: si no, la lista saltaría al usar las flechas. */}
          {tonight && (
            <View
              accessible={isToday}
              aria-hidden={!isToday}
              style={[styles.tonight, { borderColor: colors.border }, !isToday && styles.invisible]}>
              <Icon name="bell" color={colors.accentText} />
              <View style={styles.fill}>
                <Text variant="strong" style={styles.tonightTitle}>
                  {tonight.title}
                </Text>
                <Text variant="small" color="textMuted">
                  {tonight.detail}
                </Text>
              </View>
            </View>
          )}
          {crashReports === undefined && (
            <Card>
              <Text variant="strong">¿Nos avisas si algo falla?</Text>
              <Text variant="small" color="textMuted">
                Si aceptas, la app nos enviará un informe técnico cuando haya un error: qué ha fallado, el modelo y el
                sistema de tu móvil, y un identificador aleatorio de esta instalación. No incluye tus hábitos ni cómo usas
                la app. Puedes cambiarlo en Ajustes.
              </Text>
              <View style={styles.answers}>
                <Button kind="secondary" title="No, gracias" onPress={() => answerCrashReports(false)} />
                <Button kind="secondary" title="Sí, enviar" onPress={() => answerCrashReports(true)} />
              </View>
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

function describeProgress(done: number, total: number, isToday: boolean): string {
  if (total === 0) return isToday ? 'Hoy no te toca ningún hábito' : 'Nada previsto ese día';
  return `${done} de ${total} ${total === 1 ? 'hábito' : 'hábitos'} ${isToday ? 'hoy' : 'ese día'}`;
}

const describeMonth = (day: Day, today: Day) =>
  startOfMonth(day) === startOfMonth(today) ? 'este mes' : `en ${monthName(day)}`;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  // Con letra grande, la racha pasa a la línea siguiente.
  summary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
  progress: { flexGrow: 1 },
  tonight: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16 },
  invisible: { opacity: 0 },
  tonightTitle: { fontSize: 14 },
  answers: { gap: 8 },
  weekdays: { flexDirection: 'row', gap: 5, paddingHorizontal: 12 },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: 2, borderRadius: 8, overflow: 'hidden' },
});
