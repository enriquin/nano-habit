import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useQuery, useRepository } from '@/data/hooks';
import { formatDate, formatLongDay, monthName, startOfMonth, toDay, weekdayLetters, weekdayOf, weekOf, type Day } from '@/domain/day';
import { commonGroup, slotsOf } from '@/domain/groups';
import { countIn, describeSchedule, hasEnded, isPeriodic, isUpcoming, periodOf, progressOn, type Habit } from '@/domain/habit';
import { describeTonight } from '@/domain/reminders';
import { describeHabitStreak } from '@/domain/stats';
import { describeStreak, NO_STREAK, overallStreak } from '@/domain/streaks';
import { answerCrashReports, useCrashReports } from '@/platform/useCrashReports';
import { useExactReminders, useOpenedReminder, useReminderPermission } from '@/platform/useReminders';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { DayPager } from '@/ui/DayPager';
import { EndedHabit } from '@/ui/EndedHabit';
import { GroupCard } from '@/ui/GroupCard';
import { HabitCard } from '@/ui/HabitCard';
import { HabitGrid } from '@/ui/HabitGrid';
import { Icon } from '@/ui/Icon';
import { IconButton } from '@/ui/IconButton';
import { ProgressBar } from '@/ui/ProgressBar';
import { Screen } from '@/ui/Screen';
import { Row, Section } from '@/ui/SettingsList';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useMark } from '@/ui/useMark';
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
  const { active, groups, all, marks, streaks, settings } = useQuery((r) => ({
    active: r.activeHabits(),
    groups: r.groups(),
    all: r.allHabits(),
    streaks: r.streaks(today),
    marks: r.marks(),
    settings: r.settings(),
  }));

  const { firstWeekday, todayView } = settings;
  // Los que aún no han empezado van aparte. Los terminados siguen en la lista hasta que se decide qué hacer con ellos.
  const habits = active.filter((habit) => !isUpcoming(habit, marks, today));
  const upcoming = active.filter((habit) => isUpcoming(habit, marks, today)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const ended = active.filter((habit): habit is Habit & { endsOn: Day } => hasEnded(habit, today));
  const slots = slotsOf(habits, groups);
  const icons = todayView === 'icons';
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

  const { toggle, confirmation, dismiss } = useMark(today);
  // Si se abre otra pantalla, por ejemplo desde un enlace, la confirmación se quedaría encima.
  useFocusEffect(useCallback(() => dismiss, [dismiss]));
  const edit = (id: number) => router.push({ pathname: '/habit/[id]', params: { id } });
  const openGroup = (id: number, day: Day) => router.push({ pathname: '/group/[id]', params: { id, day } });
  const editGroup = (id: number) => router.push({ pathname: '/group/[id]/edit', params: { id } });

  // Se vuelve a Hoy, a la vista elegida, y se abre el grupo si el aviso era solo de hábitos suyos.
  useOpenedReminder((habitIds) => {
    const day = toDay(new Date());
    setPicked({ day, today: day });
    dismiss();
    router.dismissTo('/');
    const group = commonGroup(habits, habitIds);
    if (group !== null) openGroup(group, day);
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
        {habits.length > 0 && (
          <IconButton
            raised
            icon={icons ? 'rows' : 'grid'}
            label={icons ? 'Ver la semana' : 'Ver solo los iconos'}
            onPress={() => repository.updateSettings({ todayView: icons ? 'week' : 'icons' })}
          />
        )}
        <IconButton filled icon="plus" label="Nuevo hábito" onPress={() => router.push('/habit/new')} />
      </View>

      {ended.map((habit) => (
        <EndedHabit key={habit.id} habit={habit} today={today} firstWeekday={firstWeekday} />
      ))}
      {active.length === 0 ? (
        <Card>
          <Text variant="strong">Todavía no tienes hábitos</Text>
          <Text color="textMuted">Crea el primero y marca cada día que lo cumplas.</Text>
          <Button title="Crear mi primer hábito" onPress={() => router.push('/habit/new')} />
        </Card>
      ) : habits.length > 0 ? (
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
          {icons ? (
            <HabitGrid
              slots={slots}
              marks={marks}
              day={selected}
              today={today}
              firstWeekday={firstWeekday}
              onOpenGroup={({ id }) => openGroup(id, selected)}
              onEditGroup={({ id }) => editGroup(id)}
              onToggle={(habit) => toggle(habit, selected)}
              onEdit={(habit) => edit(habit.id)}
            />
          ) : (
            <>
              <View aria-hidden style={styles.weekdays}>
                {week.map((day) => (
                  <Text key={day} variant="caption" color={day === selected ? 'onAccent' : 'textMuted'} style={[styles.weekday, day === selected && { backgroundColor: colors.accent }]}>
                    {weekdayLetters[weekdayOf(day)]}
                  </Text>
                ))}
              </View>
              {slots.map((slot) => {
                if (slot.kind === 'group') {
                  const { group } = slot;
                  return (
                    <GroupCard
                      key={`group-${group.id}`}
                      group={group}
                      habits={slot.habits}
                      marks={marks}
                      week={week}
                      today={today}
                      selected={selected}
                      firstWeekday={firstWeekday}
                      onOpen={(day) => openGroup(group.id, day)}
                    />
                  );
                }
                const { habit } = slot;
                return (
                  <HabitCard
                    key={habit.id}
                    habit={habit}
                    week={week}
                    today={today}
                    selected={selected}
                    marks={marks}
                    firstWeekday={firstWeekday}
                    schedule={describeSchedule(habit, firstWeekday)}
                    streak={[
                      ...(isPeriodic(habit.scheduleType)
                        ? [
                            `${describeCount(countIn(periodOf(habit.scheduleType, selected, firstWeekday), habit, marks), habit.timesPerPeriod)} ` +
                              (habit.scheduleType === 'monthly' ? describeMonth(selected, today) : week.includes(today) ? 'esta semana' : 'esa semana'),
                          ]
                        : []),
                      describeHabitStreak(habit, marks, streaks.get(habit.id) ?? NO_STREAK, today, firstWeekday),
                    ].join(' · ')}
                    onToggle={(day) => toggle(habit, day)}
                    onEdit={() => edit(habit.id)}
                  />
                );
              })}
            </>
          )}
          {(active.length > 1 || groups.length > 0) && (
            <Pressable accessibilityRole="button" onPress={() => router.push('/order')} style={styles.arrange}>
              <Text variant="strong" color="accentText">
                Ordenar y agrupar
              </Text>
            </Pressable>
          )}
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
          {confirmation}
        </>
      ) : null}
      {upcoming.length > 0 && (
        <Section title="Próximos">
          {upcoming.map(({ id, name, createdAt }) => (
            <Row key={id} label={name} value={`Empieza el ${formatDate(createdAt)}`} onPress={() => edit(id)} />
          ))}
        </Section>
      )}
    </Screen>
  );
}

function describeProgress(done: number, total: number, isToday: boolean): string {
  if (total === 0) return isToday ? 'Hoy no te toca ningún hábito' : 'Nada previsto ese día';
  return `${done} de ${total} ${total === 1 ? 'hábito' : 'hábitos'} ${isToday ? 'hoy' : 'ese día'}`;
}

/** 'Nada' anima más que '0 de 3'; el mínimo sale desde la primera marca. */
const describeCount = (done: number, times: number) => (done === 0 ? 'Nada' : `${done} de ${times}`);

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
  arrange: { alignSelf: 'center', minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 },
  weekdays: { flexDirection: 'row', gap: 5, paddingHorizontal: 12 },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: 2, borderRadius: 8, overflow: 'hidden' },
});
