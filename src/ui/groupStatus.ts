import { dayOfMonth, weekdayNames, weekdayOf, type Day, type Weekday } from '@/domain/day';
import type { Group } from '@/domain/groups';
import { progressOn, type Habit, type Marks } from '@/domain/habit';

import { dayStatus } from './dayStatus';

export type GroupStatus = {
  done: number;
  total: number;
  /** `none`: ese día no toca ninguno de sus hábitos. */
  state: 'none' | 'empty' | 'partial' | 'complete';
  /** No falta nada, pero hay algo que se puede marcar: por ejemplo, antes de crear los hábitos. */
  optional: boolean;
  /** 'Medicamentos, grupo, domingo 27, 2 de 3 hechos' */
  label: string;
};

/** Cómo va un grupo un día concreto. Cuenta igual que el resumen de Hoy. */
export function groupStatus(group: Group, habits: Habit[], marks: Marks, day: Day, today: Day, firstWeekday: Weekday): GroupStatus {
  const { done, total } = progressOn(habits, marks, day, firstWeekday);
  const state = total === 0 ? 'none' : done === 0 ? 'empty' : done < total ? 'partial' : 'complete';
  const optional = state === 'none' && habits.some((habit) => !dayStatus(habit, day, today, marks, firstWeekday).disabled);
  const progress = () => {
    if (day > today) return 'día futuro';
    if (optional) return 'nada previsto, se puede marcar';
    return state === 'none' ? 'no toca' : `${done} de ${total} ${total === 1 ? 'hecho' : 'hechos'}`;
  };
  return { done, total, state, optional, label: `${group.name}, grupo, ${weekdayNames[weekdayOf(day)]} ${dayOfMonth(day)}, ${progress()}` };
}
