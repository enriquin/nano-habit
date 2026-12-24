import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useQuery, useRepository } from '@/data/hooks';
import { formatLongDay, monthOf, weekdayLetters, weekdayOf, weekOf } from '@/domain/day';
import { countIn, daysOf, describeSchedule, progressOn } from '@/domain/habit';
import { describeTonight } from '@/domain/reminders';
import { describeStreak, NO_STREAK, overallStreak } from '@/domain/streaks';
import { tapFeedback } from '@/platform/haptics';
import { answerCrashReports, useCrashReports } from '@/platform/useCrashReports';
import { useExactReminders, useReminderPermission } from '@/platform/useReminders';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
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
  const week = weekOf(today, firstWeekday);
  const { done, total } = progressOn(habits, marks, today, firstWeekday);
  const overall = overallStreak(all, marks, today, firstWeekday);
  // `undefined` es que aún se está leyendo: solo se avisa si está denegado de verdad.
  const tonight = describeTonight({
    settings, habits, marks,
    now,
    allowed: permission !== 'denied',
    exact: exact !== false,
  });

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.fill}>
          <Text variant="small" color="textMuted">
            {formatLongDay(today)}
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
              <Text variant="strong" style={styles.fill}>
                {total === 0 ? 'Hoy no te toca ningún hábito' : `${done} de ${total} ${total === 1 ? 'hábito' : 'hábitos'} hoy`}
              </Text>
              <Text variant="small" color="textMuted">
                {describeStreak(overall)}
              </Text>
            </View>
            <ProgressBar value={total === 0 ? 0 : done / total} />
          </Card>
          <View aria-hidden style={styles.weekdays}>
            {week.map((day) => (
              <Text key={day} variant="caption" color={day === today ? 'text' : 'textMuted'} style={styles.weekday}>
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
              markedDays={daysOf(marks, habit.id)}
              schedule={describeSchedule(habit, firstWeekday)}
              streak={[
                // La tarjeta solo enseña una semana: lo que lleva el mes hay que decirlo.
                ...(habit.scheduleType === 'monthly' ? [`${countIn(monthOf(today), habit, marks)} de ${habit.timesPerPeriod} este mes`] : []),
                describeStreak(streaks.get(habit.id) ?? NO_STREAK, habit.scheduleType),
              ].join(' · ')}
              onToggle={(day) => {
                repository.toggleMark(habit.id, day);
                tapFeedback();
              }}
              onEdit={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
            />
          ))}
          {tonight && (
            <View accessible style={[styles.tonight, { borderColor: colors.border }]}>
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

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  summary: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  tonight: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16 },
  tonightTitle: { fontSize: 14 },
  answers: { gap: 8 },
  weekdays: { flexDirection: 'row', gap: 5, paddingHorizontal: 12 },
  weekday: { flex: 1, textAlign: 'center' },
});
