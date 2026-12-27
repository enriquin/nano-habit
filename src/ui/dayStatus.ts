import { dayOfMonth, firstEditableDay, weekdayNames, weekdayOf, type Day } from '@/domain/day';
import { isPaused, isScheduled, type Habit } from '@/domain/habit';

export type DayStatus = {
  scheduled: boolean;
  /** Dejarlo vacío no es un fallo, aunque se pueda marcar: aún no existía o estaba archivado. */
  excused: boolean;
  disabled: boolean;
  /** 'Lectura, jueves 24, pendiente' */
  label: string;
};

/** Qué se puede hacer con un hábito un día concreto y cómo se lee en voz alta. */
export function dayStatus(habit: Habit, day: Day, today: Day, marked: boolean): DayStatus {
  const scheduled = isScheduled(habit, day);
  const future = day > today;
  const excuse = day < habit.createdAt ? 'antes de empezar' : isPaused(habit, day) ? 'archivado' : undefined;
  // Una marca en un día que ya no toca (se cambió la frecuencia) se tiene que poder quitar.
  const locked = day < firstEditableDay(today);
  const disabled = locked || (!marked && (future || !scheduled));
  const state = marked ? 'hecho' : future ? 'día futuro' : !scheduled ? 'no toca' : locked ? 'sin marcar' : (excuse ?? 'pendiente');
  return {
    scheduled,
    excused: excuse !== undefined,
    disabled,
    label: `${habit.name}, ${weekdayNames[weekdayOf(day)]} ${dayOfMonth(day)}, ${state}${locked ? ', ya no se puede cambiar' : ''}`,
  };
}
