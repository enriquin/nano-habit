import { useCallback, useState } from 'react';

import { useRepository } from '@/data/hooks';
import { dayOfMonth, weekdayNames, weekdayOf, type Day } from '@/domain/day';
import { recoverableOn, type Habit } from '@/domain/habit';
import { markFeedback } from '@/platform/haptics';

import { Sheet } from './Sheet';

const nameOf = (day: Day) => weekdayNames[weekdayOf(day)];

/**
 * Marca o desmarca un hábito un día. Si el día no toca y con él se recupera un fallo, antes pide confirmación
 * en `confirmation`, que tiene que estar en pantalla. `dismiss` la cierra sin marcar nada.
 */
export function useMark(today: Day) {
  const repository = useRepository();
  const [asked, setAsked] = useState<{ habitId: number; day: Day; missed: Day } | null>(null);
  const dismiss = useCallback(() => setAsked(null), []);

  function mark(habitId: number, day: Day, covers: Day | null) {
    markFeedback(repository.toggleMark(habitId, day, covers));
  }
  function toggle(habit: Habit, day: Day) {
    const missed = recoverableOn(habit, repository.marks(), day, repository.settings().firstWeekday);
    if (missed) setAsked({ habitId: habit.id, day, missed });
    else mark(habit.id, day, null);
  }

  const confirmation = asked && (
    <Sheet
      content={{
        title: `¿Recuperar el ${nameOf(asked.missed)} ${dayOfMonth(asked.missed)}?`,
        message:
          `Se marcará ${asked.day === today ? 'hoy, ' : 'el '}${nameOf(asked.day)} ${dayOfMonth(asked.day)}, ` +
          `y el ${nameOf(asked.missed)} contará como cumplido.`,
        options: [{ label: 'Recuperar', onPress: () => mark(asked.habitId, asked.day, asked.missed) }],
      }}
      onClose={dismiss}
    />
  );
  return { toggle, confirmation, dismiss };
}
