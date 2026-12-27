import { Pressable, StyleSheet, View } from 'react-native';

import { dayOfMonth, firstEditableDay, type Day, type Weekday } from '@/domain/day';
import type { Group } from '@/domain/groups';
import type { Habit, Marks } from '@/domain/habit';

import { Card } from './Card';
import { groupStatus, type GroupStatus } from './groupStatus';
import { Icon } from './Icon';
import { MarkFill } from './MarkFill';
import { Text } from './Text';
import { inkFor, useTheme } from './theme';
import { useLargeText } from './useLargeText';

type Props = {
  group: Group;
  habits: Habit[];
  marks: Marks;
  week: Day[];
  today: Day;
  selected: Day;
  firstWeekday: Weekday;
  /** Abre el panel del grupo en ese día. */
  onOpen: (day: Day) => void;
};

export function GroupCard({ group, habits, marks, week, today, selected, firstWeekday, onOpen }: Props) {
  const { colors, scheme } = useTheme();
  const large = useLargeText();
  const statusOn = (day: Day) => groupStatus(group, habits, marks, day, today, firstWeekday);
  const { state, optional, done, total, label } = statusOn(selected);
  const when = selected === today ? 'hoy' : 'ese día';
  return (
    <Card style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Abre sus hábitos para marcarlos"
        hitSlop={8}
        onPress={() => onOpen(selected)}
        style={styles.header}>
        <Icon name={group.icon} size={18} color={inkFor(group.color, scheme)} />
        <Text variant="strong" numberOfLines={large ? 2 : 1} style={styles.name}>
          {group.name}
        </Text>
        <Text variant="caption" color="textMuted">
          {optional ? 'Opcional' : state === 'none' ? `No toca ${when}` : `${done} de ${total} ${when}`}
        </Text>
        <Icon name="chevron" size={18} color={colors.textMuted} />
      </Pressable>
      <View style={styles.week}>
        {week.map((day) => (
          <GroupDayCell
            key={day}
            color={group.color}
            day={day}
            selected={day === selected}
            disabled={day > today || day < firstEditableDay(today)}
            status={statusOn(day)}
            onPress={() => onOpen(day)}
          />
        ))}
      </View>
    </Card>
  );
}

type CellProps = { color: string; day: Day; selected: boolean; disabled: boolean; status: GroupStatus; onPress: () => void };

/** Lleno si están todos y a medias si falta alguno, sin afinar más: 9 de 10 no debe parecer completo. */
function GroupDayCell({ color, day, selected, disabled, status: { state, optional, label }, onPress }: CellProps) {
  const { colors, scheme } = useTheme();
  const ink = inkFor(color, scheme);
  const complete = state === 'complete';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.cell,
        { backgroundColor: disabled || state === 'none' ? 'transparent' : colors.surfaceRaised },
        disabled && { borderWidth: 1, borderStyle: 'dashed', borderColor: state === 'none' ? 'transparent' : colors.border },
        optional && !disabled && { borderWidth: 1, borderColor: colors.border },
        state === 'partial' && scheme === 'light' && { borderWidth: 1, borderColor: ink },
        complete && scheme === 'light' && { borderWidth: 2, borderColor: ink },
      ]}>
      {state === 'partial' && <View style={[styles.half, scheme === 'light' ? { backgroundColor: ink, opacity: 0.4 } : { backgroundColor: color }]} />}
      <MarkFill color={color} marked={complete} />
      <Text
        variant="strong"
        maxFontSizeMultiplier={1.4}
        color={complete ? 'onAccent' : disabled || (state === 'none' && !optional) ? 'textDisabled' : 'text'}
        style={styles.number}>
        {dayOfMonth(day)}
      </Text>
      {selected && <View style={[styles.selected, { backgroundColor: complete ? colors.onAccent : ink }]} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 12, paddingVertical: 12, gap: 8 },
  header: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1 },
  week: { flexDirection: 'row', gap: 5 },
  cell: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  half: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '50%', opacity: 0.38 },
  number: { fontSize: 14 },
  selected: { position: 'absolute', bottom: 5, width: 16, height: 3, borderRadius: 2 },
});
