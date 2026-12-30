import { Pressable, StyleSheet, View } from 'react-native';

import type { Day, Weekday } from '@/domain/day';
import type { Habit, Marks } from '@/domain/habit';

import { Card } from './Card';
import { DayCell } from './DayCell';
import { Icon } from './Icon';
import { Text } from './Text';
import { inkFor, useTheme } from './theme';
import { useLargeText } from './useLargeText';

/** A partir de aquí, el texto de la racha no cabe junto al nombre sin cortarlo: va debajo. */
const LONG_STREAK = 30;

type Props = {
  habit: Habit;
  week: Day[];
  today: Day;
  selected: Day;
  marks: Marks;
  firstWeekday: Weekday;
  schedule: string;
  streak: string;
  onToggle: (day: Day) => void;
  onEdit: () => void;
};

export function HabitCard({ habit, week, today, selected, marks, firstWeekday, schedule, streak, onToggle, onEdit }: Props) {
  const { scheme } = useTheme();
  const large = useLargeText();
  const below = large || streak.length > LONG_STREAK;
  const streakText = (
    <Text variant="caption" color="textMuted" style={below ? undefined : styles.streak}>
      {streak}
    </Text>
  );
  return (
    <Card style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${habit.name}, ${schedule}. ${streak}`}
        accessibilityHint="Abre el hábito para editarlo o archivarlo"
        hitSlop={8}
        onPress={onEdit}
        style={styles.header}>
        <View style={styles.title}>
          <Icon name={habit.icon} size={18} color={inkFor(habit.color, scheme)} />
          <Text variant="strong" numberOfLines={large ? 2 : 1} style={styles.name}>
            {habit.name}
          </Text>
          {!below && streakText}
        </View>
        {below && streakText}
      </Pressable>
      <View style={styles.week}>
        {week.map((day) => (
          <DayCell
            key={day}
            habit={habit}
            day={day}
            today={today}
            selected={day === selected}
            marks={marks}
            firstWeekday={firstWeekday}
            onToggle={() => onToggle(day)}
          />
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 12, paddingVertical: 12, gap: 8 },
  header: { minHeight: 28, justifyContent: 'center', gap: 2 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1 },
  // Si aun así no cabe, baja de línea antes que comerse el nombre.
  streak: { maxWidth: '55%', textAlign: 'right' },
  week: { flexDirection: 'row', gap: 5 },
});
