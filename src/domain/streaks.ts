import { addDays, type Day, type Weekday } from './day';
import { activeDays, countIn, daysOf, isFulfilled, isPaused, isPeriodic, isScheduled, periodOf, startOf, type Habit, type Marks, type PeriodType } from './habit';

/**
 * Definición de racha:
 *
 * - Hábito diario o de días concretos: días previstos seguidos con marca. Los días que no tocan
 *   ni suman ni rompen, y un fallo recuperado otro día cuenta como marcado.
 * - Hábito semanal o mensual: semanas o meses seguidos que llegan a su mínimo de veces.
 * - Lo que aún se puede cumplir (hoy, o la semana o el mes en curso) nunca rompe la racha.
 * - El tiempo que pasó archivado, o desde que terminó, tampoco: ni esos días, ni las semanas o meses que los contienen.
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

const earliest = (days: Iterable<Day>): Day | undefined => [...days].sort()[0];

/**
 * Racha de un hábito. Es la definición de referencia: la app la calcula en SQL
 * (`data/streaksQuery`) y un test comprueba que ambas coinciden.
 */
export function habitStreak(habit: Habit, marks: Marks, today: Day, firstWeekday: Weekday): Streak {
  // Lo recuperado puede ser anterior a la primera marca.
  const start = earliest([...daysOf(marks, habit.id), ...(marks.covered.get(habit.id)?.keys() ?? [])]);
  if (!start || start > today) return NO_STREAK;

  const results: boolean[] = [];
  if (isPeriodic(habit.scheduleType)) {
    for (const period of periodsBetween(habit.scheduleType, start, today, firstWeekday)) {
      const done = countIn(period, habit, marks) >= habit.timesPerPeriod;
      if (done || !(period.includes(today) || period.some((day) => isPaused(habit, day)))) results.push(done);
    }
  } else {
    for (let day = start; day <= today; day = addDays(day, 1)) {
      const done = isFulfilled(habit, marks, day);
      if (isScheduled(habit, day) && (done || (day < today && !isPaused(habit, day)))) results.push(done);
    }
  }
  return longestRun(results);
}

/** Semanas o meses que contienen algún día entre `from` y `to`, en orden. */
export function* periodsBetween(type: PeriodType, from: Day, to: Day, firstWeekday: Weekday): Generator<Day[]> {
  let period = periodOf(type, from, firstWeekday);
  while (period[0] <= to) {
    yield period;
    period = periodOf(type, addDays(period[period.length - 1], 1), firstWeekday);
  }
}

/** Veces que el periodo exige al hábito, contando solo los días en que existía. */
export function periodTarget(habit: Habit, period: Day[], isActive: (day: Day) => boolean): number {
  return Math.min(habit.timesPerPeriod, period.filter(isActive).length);
}

/**
 * Racha general: días seguidos con al menos una marca de cualquier hábito. Un día sin marcas solo
 * la rompe si incumplió algo: tocaba un hábito, o la semana o el mes de uno periódico ya no puede cumplirse.
 *
 * Antes de crear el primer hábito no se exigía nada, pero los huecos entre marcas añadidas a posteriori
 * la rompen igual: si no, una marca antigua suelta alargaría la racha.
 */
export function overallStreak(habits: Habit[], marks: Marks, today: Day, firstWeekday: Weekday): Streak {
  const marked = new Set<Day>();
  for (const { id } of habits) for (const day of daysOf(marks, id)) marked.add(day);
  const start = earliest(marked);
  if (!start || start > today) return NO_STREAK;

  const firstCreated = habits.map(({ createdAt }) => createdAt).reduce((a, b) => (a < b ? a : b));
  const failsOn = habits.map((habit) => {
    const counts = activeDays(habit, marks);
    const from = startOf(habit, marks);
    const isActive = (day: Day) => counts(day) || (day >= from && day < firstCreated);
    const type = habit.scheduleType;
    if (!isPeriodic(type)) return (day: Day) => isActive(day) && isScheduled(habit, day) && !isFulfilled(habit, marks, day);
    const days = daysOf(marks, habit.id);
    return (day: Day) => {
      if (!isActive(day)) return false;
      const period = periodOf(type, day, firstWeekday);
      const reachable = period.filter((d) => days.has(d) || (d >= today && isActive(d))).length;
      return reachable < periodTarget(habit, period, isActive);
    };
  });

  const results: boolean[] = [];
  for (let day = start; day <= today; day = addDays(day, 1)) {
    if (marked.has(day)) results.push(true);
    else if (day < today && failsOn.some((fails) => fails(day))) results.push(false);
  }
  return longestRun(results);
}

/** 'Llevas 3 días en racha'. Sin ninguna en curso, distingue si nunca la hubo o si se rompió. */
export function describeStreak({ current, best }: Streak, scheduleType: Habit['scheduleType'] = 'daily'): string {
  if (current === 0) return best === 0 ? 'Aún sin racha' : 'Sin racha ahora';
  return `Llevas ${current} ${streakUnit(current, scheduleType)} en racha`;
}

export function streakUnit(count: number, scheduleType: Habit['scheduleType']): string {
  const units = { daily: ['día', 'días'], days: ['día', 'días'], weekly: ['semana', 'semanas'], monthly: ['mes', 'meses'] };
  return units[scheduleType][count === 1 ? 0 : 1];
}
