import { Pressable, StyleSheet, View } from 'react-native';

import type { Day } from '@/domain/day';
import { isScheduled, type Habit } from '@/domain/habit';

import { Card } from './Card';
import { DayCell } from './DayCell';
import { Icon } from './Icon';
import { Text } from './Text';
import { inkFor, useTheme } from './theme';

type Props = {
  habit: Habit;
  week: Day[];
  today: Day;
  selected: Day;
  markedDays: ReadonlySet<Day>;
  schedule: string;
  streak: string;
  onToggle: (day: Day) => void;
  onEdit: () => void;
};

export function HabitCard({ habit, week, today, selected, markedDays, schedule, streak, onToggle, onEdit }: Props) {
  const { scheme } = useTheme();
  return (
    <Card style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${habit.name}, ${schedule}. ${streak}`}
        accessibilityHint="Abre el hábito para editarlo o archivarlo"
        hitSlop={8}
        onPress={onEdit}
        style={styles.header}>
        <Icon name={habit.icon} size={18} color={inkFor(habit.color, scheme)} />
        <Text variant="strong" numberOfLines={1} style={styles.name}>
          {habit.name}
        </Text>
        <Text variant="caption" color="textMuted" style={styles.streak}>
          {streak}
        </Text>
      </Pressable>
      <View style={styles.week}>
        {week.map((day) => (
          <DayCell
            key={day}
            habitName={habit.name}
            color={habit.color}
            day={day}
            today={today}
            selected={day === selected}
            marked={markedDays.has(day)}
            scheduled={isScheduled(habit, day)}
            beforeStart={day < habit.createdAt}
            onToggle={() => onToggle(day)}
          />
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 12, paddingVertical: 12, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
  name: { flex: 1 },
  // El texto de los mensuales es largo: baja de línea antes que comerse el nombre.
  streak: { maxWidth: '55%', textAlign: 'right' },
  week: { flexDirection: 'row', gap: 5 },
});
