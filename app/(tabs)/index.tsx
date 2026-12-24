import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useQuery, useRepository } from '@/data/hooks';
import { formatLongDay, weekdayLetters, weekdayOf, weekOf } from '@/domain/day';
import { daysOf, describeSchedule, progressOn } from '@/domain/habit';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { HabitCard } from '@/ui/HabitCard';
import { IconButton } from '@/ui/IconButton';
import { ProgressBar } from '@/ui/ProgressBar';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useToday } from '@/ui/useToday';

export default function TodayScreen() {
  const router = useRouter();
  const repository = useRepository();
  const today = useToday();
  const { habits, marks, firstWeekday } = useQuery((r) => ({
    habits: r.activeHabits(),
    marks: r.marks(),
    firstWeekday: r.settings().firstWeekday,
  }));

  const week = weekOf(today, firstWeekday);
  const { done, total } = progressOn(habits, marks, today, firstWeekday);

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.fill}>
          <Text variant="small" color="textMuted">
            {formatLongDay(today)}
          </Text>
          <Text variant="title">Hoy</Text>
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
            <Text variant="strong">{total === 0 ? 'Hoy no te toca ningún hábito' : `${done} de ${total} ${total === 1 ? 'hábito' : 'hábitos'} hoy`}</Text>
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
              caption={describeSchedule(habit, firstWeekday)}
              onToggle={(day) => repository.toggleMark(habit.id, day)}
              onEdit={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
            />
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  weekdays: { flexDirection: 'row', gap: 5, paddingHorizontal: 12 },
  weekday: { flex: 1, textAlign: 'center' },
});
