import { weekdayLetters, weekdayNames, weekdayOf, weekOf, orderedWeekdays, type Day, type Weekday } from './day';

export type ScheduleType = 'daily' | 'days' | 'weekly';

export type HabitDraft = {
  name: string;
  icon: string;
  color: string;
  scheduleType: ScheduleType;
  /** Días concretos; solo se usa con `scheduleType: 'days'`. */
  scheduleDays: Weekday[];
  /** Veces por semana; solo se usa con `scheduleType: 'weekly'`. */
  timesPerWeek: number;
};

export type Habit = HabitDraft & {
  id: number;
  sortOrder: number;
  /** Días locales, no instantes: así no dependen de la zona horaria. */
  createdAt: Day;
  archivedAt: Day | null;
};

export type Mark = { habitId: number; day: Day };

/** Días marcados de cada hábito. */
export type Marks = ReadonlyMap<number, ReadonlySet<Day>>;

export const MAX_NAME_LENGTH = 40;
export const MAX_TIMES_PER_WEEK = 6;

const NO_DAYS: ReadonlySet<Day> = new Set();

export function indexMarks(marks: Iterable<Mark>): Marks {
  const index = new Map<number, Set<Day>>();
  for (const { habitId, day } of marks) {
    const days = index.get(habitId);
    if (days) days.add(day);
    else index.set(habitId, new Set([day]));
  }
  return index;
}

export const daysOf = (marks: Marks, habitId: number): ReadonlySet<Day> => marks.get(habitId) ?? NO_DAYS;

export const isMarked = (marks: Marks, habitId: number, day: Day): boolean => daysOf(marks, habitId).has(day);

/** ¿La frecuencia del hábito admite ese día? Un hábito semanal admite cualquiera. */
export function isScheduled(habit: Pick<Habit, 'scheduleType' | 'scheduleDays'>, day: Day): boolean {
  return habit.scheduleType !== 'days' || habit.scheduleDays.includes(weekdayOf(day));
}

/** El hábito cuenta desde que se creó, o desde antes si el usuario marcó días anteriores. */
export function startOf(habit: Habit, marks: Marks): Day {
  let start = habit.createdAt;
  for (const day of daysOf(marks, habit.id)) if (day < start) start = day;
  return start;
}

/** Devuelve un predicado: ¿el hábito existía ya ese día y seguía sin archivar? */
export function activeDays(habit: Habit, marks: Marks): (day: Day) => boolean {
  const start = startOf(habit, marks);
  return (day) => day >= start && (habit.archivedAt === null || day < habit.archivedAt);
}

export function countInWeek(habit: Habit, marks: Marks, day: Day, firstWeekday: Weekday): number {
  const days = daysOf(marks, habit.id);
  return weekOf(day, firstWeekday).filter((d) => days.has(d)).length;
}

/**
 * ¿Falta marcar el hábito ese día? Los semanales dejan de pedirse en cuanto la semana llega
 * a su número de veces.
 */
export function isPending(habit: Habit, marks: Marks, day: Day, firstWeekday: Weekday): boolean {
  if (isMarked(marks, habit.id, day) || !activeDays(habit, marks)(day)) return false;
  if (habit.scheduleType === 'weekly') return countInWeek(habit, marks, day, firstWeekday) < habit.timesPerWeek;
  return isScheduled(habit, day);
}

export type DayProgress = { done: number; total: number; pending: Habit[] };

export function progressOn(habits: Habit[], marks: Marks, day: Day, firstWeekday: Weekday): DayProgress {
  const done = habits.filter((habit) => isMarked(marks, habit.id, day)).length;
  const pending = habits.filter((habit) => isPending(habit, marks, day, firstWeekday));
  return { done, total: done + pending.length, pending };
}

export const isValidName = (name: string) => name.trim().length > 0 && name.trim().length <= MAX_NAME_LENGTH;

export const isValidSchedule = ({ scheduleType, scheduleDays, timesPerWeek }: Pick<HabitDraft, 'scheduleType' | 'scheduleDays' | 'timesPerWeek'>) =>
  (scheduleType !== 'days' || scheduleDays.length > 0) &&
  (scheduleType !== 'weekly' || (Number.isInteger(timesPerWeek) && timesPerWeek >= 1 && timesPerWeek <= MAX_TIMES_PER_WEEK));

/** 'todos los días', 'L, X, V' o '3 veces por semana'. */
export function describeSchedule(
  { scheduleType, scheduleDays, timesPerWeek }: Pick<HabitDraft, 'scheduleType' | 'scheduleDays' | 'timesPerWeek'>,
  firstWeekday: Weekday,
): string {
  if (scheduleType === 'daily') return 'todos los días';
  if (scheduleType === 'weekly') return `${timesPerWeek} ${timesPerWeek === 1 ? 'vez' : 'veces'} por semana`;
  const picked = orderedWeekdays(firstWeekday).filter((d) => scheduleDays.includes(d));
  if (picked.length === 1) return `los ${plural(weekdayNames[picked[0]])}`;
  return picked.map((d) => weekdayLetters[d]).join(', ') || 'ningún día';
}

const plural = (weekday: string) => (weekday.endsWith('s') ? weekday : `${weekday}s`);
