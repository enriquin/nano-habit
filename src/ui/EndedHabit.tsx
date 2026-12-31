import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useRepository } from '@/data/hooks';
import { spellDay, type Day, type Weekday } from '@/domain/day';
import type { Habit } from '@/domain/habit';

import { Button } from './Button';
import { Card } from './Card';
import { DateSheet } from './DateSheet';
import { Text } from './Text';

type Props = { habit: Habit & { endsOn: Day }; today: Day; firstWeekday: Weekday };

export const describeEnd = (day: Day) => `El ${spellDay(day)} será el último día que cuente.`;

/** Pregunta qué hacer con un hábito que ha terminado. Se queda en Hoy hasta que se contesta. */
export function EndedHabit({ habit: { id, name, endsOn }, today, firstWeekday }: Props) {
  const repository = useRepository();
  const [extending, setExtending] = useState(false);
  return (
    <Card>
      <Text variant="strong">{`«${name}» ha terminado`}</Text>
      <Text variant="small" color="textMuted">
        {`Su último día fue el ${spellDay(endsOn)}. ¿Lo archivas o lo alargas? Si lo archivas, sus marcas se conservan.`}
      </Text>
      <View style={styles.answers}>
        <Button kind="secondary" title="Archivar" onPress={() => repository.archiveHabit(id, today)} />
        <Button kind="secondary" title="Alargar" onPress={() => setExtending(true)} />
      </View>
      {extending && (
        <DateSheet
          title="¿Hasta cuándo?"
          value={null}
          min={today}
          firstWeekday={firstWeekday}
          clearLabel="Sin fecha de fin"
          describe={describeEnd}
          onSave={(day) => repository.extendHabit(id, day, today)}
          onClose={() => setExtending(false)}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({ answers: { gap: 8 } });
