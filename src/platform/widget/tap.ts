import type { Repository } from '@/data/repository';
import { isValidDay, toDay } from '@/domain/day';
import { isRecovery } from '@/domain/habit';
import { dayStatus } from '@/ui/dayStatus';

import { refreshReminders } from '../reminderSync';

import { refreshWidgets } from './sync';

/** Lo que lleva cada icono: qué hábito, qué día enseñaba y cómo tiene que quedar. */
export type MarkTap = { habitId: number; day: string; marked: boolean };

function parseTap(data: Record<string, unknown> | undefined): MarkTap | null {
  const { habitId, day, marked } = data ?? {};
  return Number.isInteger(habitId) && isValidDay(day) && typeof marked === 'boolean' ? { habitId: habitId as number, day, marked } : null;
}

/**
 * Marca desde el widget. Lleva cómo tiene que quedar y no «cambia»: así, dos toques seguidos antes de que se
 * redibuje no se anulan. Si el widget aún enseñaba ayer, no se marca nada: solo se pone al día.
 */
export async function handleMark(repository: Repository, data: Record<string, unknown> | undefined): Promise<void> {
  const tap = parseTap(data);
  const today = toDay(new Date());
  const habit = tap && repository.activeHabits().find(({ id }) => id === tap.habitId);
  if (habit && tap.day === today) {
    const marks = repository.marks();
    const { marked, disabled, recovers } = dayStatus(habit, today, today, marks, repository.settings().firstWeekday);
    if (marked !== tap.marked && !disabled && !recovers && !isRecovery(habit, marks, today)) {
      repository.toggleMark(habit.id, today);
      // Sin la app abierta nadie más lo hace: la copia del sistema se quedaría sin la marca.
      repository.checkpoint();
    }
  }
  await refreshWidgets(repository);
  // Lo ya marcado no se tiene que recordar esta noche.
  await refreshReminders(repository);
}
