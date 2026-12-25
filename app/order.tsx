import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useQuery, useRepository } from '@/data/hooks';
import { Card } from '@/ui/Card';
import { Icon } from '@/ui/Icon';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { inkFor, useTheme } from '@/ui/theme';

/** Cambia el orden de los hábitos con botones, que también sirven con un lector de pantalla. */
export default function OrderScreen() {
  const router = useRouter();
  const repository = useRepository();
  const { scheme } = useTheme();
  const habits = useQuery((r) => r.activeHabits());

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton icon="back" label="Volver a Ajustes" onPress={() => router.dismissTo('/settings')} />
        <Text variant="heading" style={styles.fill}>
          Orden de los hábitos
        </Text>
      </View>
      {habits.length < 2 && <Text color="textMuted">Cuando tengas dos hábitos o más, aquí podrás cambiar su orden.</Text>}
      {habits.map(({ id, name, icon, color }, i) => (
        <Card key={id} style={styles.habit}>
          <Icon name={icon} color={inkFor(color, scheme)} />
          <Text variant="strong" numberOfLines={2} style={styles.fill}>
            {name}
          </Text>
          <IconButton icon="up" label={`Subir ${name}`} disabled={i === 0} onPress={() => repository.moveHabit(id, -1)} />
          <IconButton icon="down" label={`Bajar ${name}`} disabled={i === habits.length - 1} onPress={() => repository.moveHabit(id, 1)} />
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -12 },
  habit: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingRight: 8 },
});
