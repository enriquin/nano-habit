import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useQuery, useRepository } from '@/data/hooks';
import { describeSchedule } from '@/domain/habit';
import { Card } from '@/ui/Card';
import { Icon } from '@/ui/Icon';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { inkFor, useTheme } from '@/ui/theme';
import { useToday } from '@/ui/useToday';

export default function ArchivedScreen() {
  const router = useRouter();
  const repository = useRepository();
  const today = useToday();
  const { colors, scheme } = useTheme();
  const { habits, firstWeekday } = useQuery((r) => ({ habits: r.archivedHabits(), firstWeekday: r.settings().firstWeekday }));

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton icon="back" label="Volver a Ajustes" onPress={() => router.dismissTo('/settings')} />
        <Text variant="heading" style={styles.fill}>
          Hábitos archivados
        </Text>
      </View>
      {habits.length === 0 && (
        <Text color="textMuted">Aquí verás los hábitos que archives. Su histórico se conserva en las estadísticas.</Text>
      )}
      {habits.map((habit) => (
        <Card key={habit.id} style={styles.habit}>
          <Icon name={habit.icon} color={inkFor(habit.color, scheme)} />
          <View style={styles.fill}>
            <Text variant="strong" numberOfLines={1}>
              {habit.name}
            </Text>
            <Text variant="caption" color="textMuted">
              {describeSchedule(habit, firstWeekday)}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Restaurar ${habit.name}`}
            onPress={() => repository.restoreHabit(habit.id, today)}
            style={[styles.restore, { backgroundColor: colors.surfaceRaised }]}>
            <Text variant="label">Restaurar</Text>
          </Pressable>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -12 },
  habit: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  restore: { minHeight: 44, borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center' },
});
