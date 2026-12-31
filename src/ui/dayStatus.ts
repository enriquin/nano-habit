import { dayOfMonth, firstEditableDay, weekdayNames, weekdayOf, type Day, type Weekday } from '@/domain/day';
import { hasEnded, isMarked, isPaused, isScheduled, recoverableOn, recoveredOn, type Habit, type Marks } from '@/domain/habit';

export type DayStatus = {
  marked: boolean;
  scheduled: boolean;
  /** Dejarlo vacío no es un fallo, aunque se pueda marcar: aún no había empezado o estaba archivado. */
  excused: boolean;
  /** Día en que se cumplió, si está sin marcar porque se recuperó. */
  recovered: Day | null;
  /** Fallo que se recupera al marcarlo, previa confirmación. Solo en días que no tocan. */
  recovers: Day | null;
  disabled: boolean;
  /** 'Lectura, jueves 24, pendiente' */
  label: string;
};

/** Qué se puede hacer con un hábito un día concreto y cómo se lee en voz alta. */
export function dayStatus(habit: Habit, day: Day, today: Day, marks: Marks, firstWeekday: Weekday): DayStatus {
  const marked = isMarked(marks, habit.id, day);
  const ended = hasEnded(habit, day);
  const scheduled = !ended && isScheduled(habit, day);
  const future = day > today;
  const locked = day < firstEditableDay(today);
  const excuse = day < habit.createdAt ? 'antes de empezar' : isPaused(habit, day) ? 'archivado' : undefined;
  const doneOn = marked || !scheduled ? undefined : recoveredOn(habit, marks, day);
  const recovers = future || locked ? null : recoverableOn(habit, marks, day, firstWeekday);
  // Una marca en un día que ya no toca (se cambió la frecuencia) se tiene que poder quitar.
  const disabled = locked || (!marked && (future || (!scheduled && !recovers)));

  function describe(): string {
    if (marked) return 'hecho';
    if (future) return 'día futuro';
    if (doneOn) return `recuperado el ${weekdayNames[weekdayOf(doneOn)]}`;
    if (recovers) return `no toca, puedes recuperar el ${weekdayNames[weekdayOf(recovers)]}`;
    if (ended) return 'ya terminó';
    if (!scheduled) return 'no toca';
    return locked ? 'sin marcar' : (excuse ?? 'pendiente');
  }
  return {
    marked,
    scheduled,
    excused: excuse !== undefined,
    recovered: doneOn ?? null,
    recovers,
    disabled,
    label: `${habit.name}, ${weekdayNames[weekdayOf(day)]} ${dayOfMonth(day)}, ${describe()}${locked ? ', ya no se puede cambiar' : ''}`,
  };
}
