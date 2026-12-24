import { addDays, startOfWeek, weekOf, type Day, type Weekday } from './day';
import { activeDays, countInWeek, daysOf, isScheduled, type Habit, type Marks } from './habit';

/**
 * Definición de racha:
 *
 * - Hábito diario o de días concretos: días previstos seguidos con marca. Los días que no tocan
 *   ni suman ni rompen.
 * - Hábito semanal: semanas seguidas que llegan a su número de veces.
 * - Lo que aún se puede cumplir (hoy, o la semana en curso) nunca rompe la racha.
 */
export type Streak = { current: number; best: number };

export const NO_STREAK: Streak = { current: 0, best: 0 };

function longestRun(results: Iterable<boolean>): Streak {
  let current = 0;
  let best = 0;
  for (const done of results) {
    current = done ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return { current, best };
}

const firstMark = (days: ReadonlySet<Day>): Day | undefined =>
  days.size === 0 ? undefined : [...days].reduce((a, b) => (a < b ? a : b));

/**
 * Racha de un hábito. Es la definición de referencia: la app la calcula en SQL
 * (`data/streaksQuery`) y un test comprueba que ambas coinciden.
 */
export function habitStreak(habit: Habit, marks: Marks, today: Day, firstWeekday: Weekday): Streak {
  const days = daysOf(marks, habit.id);
  const start = firstMark(days);
  if (!start || start > today) return NO_STREAK;

  const results: boolean[] = [];
  if (habit.scheduleType === 'weekly') {
    const thisWeek = startOfWeek(today, firstWeekday);
    for (let week = startOfWeek(start, firstWeekday); week <= thisWeek; week = addDays(week, 7)) {
      const done = countInWeek(habit, marks, week, firstWeekday) >= habit.timesPerWeek;
      if (done || week < thisWeek) results.push(done);
    }
  } else {
    for (let day = start; day <= today; day = addDays(day, 1)) {
      const done = days.has(day);
      if (isScheduled(habit, day) && (done || day < today)) results.push(done);
    }
  }
  return longestRun(results);
}

/** Veces que la semana exige a un hábito semanal, contando solo los días en que existía. */
export function weeklyTarget(habit: Habit, week: Day[], isActive: (day: Day) => boolean): number {
  return Math.min(habit.timesPerWeek, week.filter(isActive).length);
}

/**
 * Racha general: días seguidos con al menos una marca de cualquier hábito. Un día sin marcas solo
 * la rompe si incumplió algo: tocaba un hábito, o la semana de uno semanal ya no puede cumplirse.
 */
export function overallStreak(habits: Habit[], marks: Marks, today: Day, firstWeekday: Weekday): Streak {
  const marked = new Set<Day>();
  for (const { id } of habits) for (const day of daysOf(marks, id)) marked.add(day);
  const start = firstMark(marked);
  if (!start || start > today) return NO_STREAK;

  const failsOn = habits.map((habit) => {
    const isActive = activeDays(habit, marks);
    if (habit.scheduleType !== 'weekly') return (day: Day) => isActive(day) && isScheduled(habit, day);
    const days = daysOf(marks, habit.id);
    return (day: Day) => {
      if (!isActive(day)) return false;
      const week = weekOf(day, firstWeekday);
      const reachable = week.filter((d) => days.has(d) || (d >= today && isActive(d))).length;
      return reachable < weeklyTarget(habit, week, isActive);
    };
  });

  const results: boolean[] = [];
  for (let day = start; day <= today; day = addDays(day, 1)) {
    if (marked.has(day)) results.push(true);
    else if (day < today && failsOn.some((fails) => fails(day))) results.push(false);
  }
  return longestRun(results);
}

export function describeStreak({ current }: Streak, scheduleType: Habit['scheduleType']): string {
  const [one, many] = scheduleType === 'weekly' ? ['semana', 'semanas'] : ['día', 'días'];
  return `Racha ${current} ${current === 1 ? one : many}`;
}
