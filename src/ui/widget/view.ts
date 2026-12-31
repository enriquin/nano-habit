import type { Repository } from '@/data/repository';
import type { Day } from '@/domain/day';
import { slotsOf, type Slot } from '@/domain/groups';
import { hasEnded, isRecovery, isUpcoming, progressOn, type Marks } from '@/domain/habit';
import type { ThemePreference } from '@/domain/settings';
import { overallStreak, streakUnit } from '@/domain/streaks';

import { dayStatus } from '../dayStatus';
import { groupStatus } from '../groupStatus';

/** Acción de las filas que marcan. Llega a `handleMark` con sus datos. */
export const MARK_ACTION = 'MARK';

export type WidgetCell = {
  name: string;
  icon: string;
  color: string;
  /** Lo que lee el lector de pantalla. */
  label: string;
  /** `optional`: se puede marcar, pero dejarlo vacío no es un fallo. `off`: hoy no toca. */
  look: 'done' | 'pending' | 'optional' | 'off';
  /** Solo en los grupos: '2 de 3'. */
  count?: string;
  /** Falta si hoy no se puede marcar. */
  tap?: { action: string; data: Record<string, unknown> };
};

/** Todo lo que enseña el widget, sin saber aún en qué tamaño ni con qué colores. */
export type WidgetView = { theme: ThemePreference; done: number; total: number; streak: string; cells: WidgetCell[]; /** Hay hábitos, pero han terminado o aún no han empezado. */ idle?: boolean };

/** Los que ya han empezado y no han terminado: lo demás se atiende en la app. */
export const currentHabits = (repository: Repository, day: Day) =>
  repository.activeHabits().filter((habit) => !isUpcoming(habit, repository.marks(), day) && !hasEnded(habit, day));

export function widgetView(repository: Repository, today: Day): WidgetView {
  const habits = currentHabits(repository, today);
  const marks = repository.marks();
  const { firstWeekday, theme } = repository.settings();
  const { done, total } = progressOn(habits, marks, today, firstWeekday);
  const { current } = overallStreak(repository.allHabits(), marks, today, firstWeekday);
  return {
    theme,
    done,
    total,
    streak: current === 0 ? '' : `${current} ${streakUnit(current, 'daily')} en racha`,
    ...(habits.length === 0 && repository.activeHabits().length > 0 && { idle: true }),
    cells: slotsOf(habits, repository.groups()).map((slot) => cellOf(slot, marks, today, firstWeekday)),
  };
}

function cellOf(slot: Slot, marks: Marks, today: Day, firstWeekday: number): WidgetCell {
  if (slot.kind === 'habit') {
    const { id, name, icon, color } = slot.habit;
    const { marked, excused, recovers, disabled, label } = dayStatus(slot.habit, today, today, marks, firstWeekday);
    // Recuperar un día pide confirmación, y aquí un toque marca sin preguntar: se hace en la app, y también quitarlo.
    const off = disabled || recovers !== null;
    return {
      name, icon, color, label,
      look: marked ? 'done' : off ? 'off' : excused ? 'optional' : 'pending',
      tap: off || isRecovery(slot.habit, marks, today) ? undefined : { action: MARK_ACTION, data: { habitId: id, day: today, marked: !marked } },
    };
  }
  const { id, name, icon, color } = slot.group;
  const { state, optional, done, total, label } = groupStatus(slot.group, slot.habits, marks, today, today, firstWeekday);
  return {
    name, icon, color, label,
    look: state === 'complete' ? 'done' : optional ? 'optional' : state === 'none' ? 'off' : 'pending',
    count: optional ? 'Opcional' : state === 'none' ? 'No toca' : `${done} de ${total}`,
    // El sistema abre la ventana al momento, sin esperar a que arranque el código de la app.
    tap: { action: 'OPEN_URI', data: { uri: `nanohabit-grupo://${id}` } },
  };
}
