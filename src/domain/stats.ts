import { addDays, monthOf, shortMonth, startOfMonth, startOfWeek, weekOf, weekdayOf, type Day, type Weekday } from './day';
import { activeDays, daysOf, isMarked, isPeriodic, isScheduled, startOf, type Habit, type Marks } from './habit';
import { periodsBetween, periodTarget } from './streaks';

export type Compliance = { done: number; expected: number };

/** Entre 0 y 1, o `null` si en el periodo no tocaba nada. */
export const rate = ({ done, expected }: Compliance): number | null => (expected === 0 ? null : done / expected);

/** Inicio de cada una de las últimas `count` semanas, la actual incluida. */
function lastWeeks(today: Day, firstWeekday: Weekday, count: number): Day[] {
  const current = startOfWeek(today, firstWeekday);
  return Array.from({ length: count }, (_, i) => addDays(current, (i - count + 1) * 7));
}

/**
 * Cumplimiento en las últimas `weeks` semanas: hecho / previsto. Lo que aún se puede hacer hoy,
 * esta semana o este mes no cuenta como previsto, para no penalizar a medio periodo. Un hábito
 * mensual se mide en meses completos: entran todos los que tocan esas semanas.
 */
export function compliance(habit: Habit, marks: Marks, today: Day, firstWeekday: Weekday, weeks: number): Compliance {
  const days = daysOf(marks, habit.id);
  const isActive = activeDays(habit, marks);
  const from = lastWeeks(today, firstWeekday, weeks)[0];
  const total = { done: 0, expected: 0 };

  if (isPeriodic(habit.scheduleType)) {
    for (const period of periodsBetween(habit.scheduleType, from, today, firstWeekday)) {
      const target = periodTarget(habit, period, isActive);
      const done = Math.min(period.filter((d) => days.has(d)).length, target);
      const stillPossible = period.filter((d) => d >= today && isActive(d) && !days.has(d)).length;
      total.done += done;
      total.expected += Math.max(done, target - stillPossible);
    }
    return total;
  }

  for (let day = from; day <= today; day = addDays(day, 1)) {
    const done = days.has(day);
    if (!isActive(day) || !isScheduled(habit, day) || (day === today && !done)) continue;
    total.expected += 1;
    if (done) total.done += 1;
  }
  return total;
}

export const sumCompliance = (items: Compliance[]): Compliance =>
  items.reduce((sum, item) => ({ done: sum.done + item.done, expected: sum.expected + item.expected }), {
    done: 0,
    expected: 0,
  });

export type HeatLevel = 0 | 1 | 2 | 3;
/** `level` es `null` en los días futuros. */
export type HeatCell = { day: Day; level: HeatLevel | null };

/** Un día por celda, semana a semana. El nivel es la parte de los hábitos del día que se marcó. */
export function heatmap(habits: Habit[], marks: Marks, today: Day, firstWeekday: Weekday, weeks: number): HeatCell[] {
  const tracked = habits.map((habit) => ({ habit, isActive: activeDays(habit, marks) }));
  return lastWeeks(today, firstWeekday, weeks)
    .flatMap((start) => weekOf(start, firstWeekday))
    .map((day) => {
      if (day > today) return { day, level: null };
      let done = 0;
      let missing = 0;
      for (const { habit, isActive } of tracked) {
        if (isMarked(marks, habit.id, day)) done += 1;
        // A un hábito semanal o mensual no se le puede exigir un día suelto.
        else if (!isPeriodic(habit.scheduleType) && isActive(day) && isScheduled(habit, day)) missing += 1;
      }
      const share = done === 0 ? 0 : done / (done + missing);
      return { day, level: share === 0 ? 0 : share < 0.5 ? 1 : share < 1 ? 2 : 3 };
    });
}

/** Día de la semana con más marcas en las últimas `weeks` semanas, o `null` si no hay ninguna. */
export function bestWeekday(habits: Habit[], marks: Marks, today: Day, firstWeekday: Weekday, weeks: number): Weekday | null {
  const from = lastWeeks(today, firstWeekday, weeks)[0];
  const counts = new Array<number>(7).fill(0);
  for (const { id } of habits) {
    for (const day of daysOf(marks, id)) if (day >= from && day <= today) counts[weekdayOf(day)] += 1;
  }
  const top = Math.max(...counts);
  return top === 0 ? null : counts.indexOf(top);
}

/** 'sep – dic' */
export function monthRange(cells: HeatCell[]): string {
  const past = cells.filter(({ level }) => level !== null);
  const [from, to] = [shortMonth(past[0].day), shortMonth(past[past.length - 1].day)];
  return from === to ? from : `${from} – ${to}`;
}

/** `done`: marcado. `open`: admitía una marca y no la tiene. `off`: no tocaba o el hábito no existía. */
export type GridCell = 'done' | 'open' | 'off';
export type GridRow = { day: Day; cells: GridCell[] };

/**
 * Tabla de días (filas) por hábitos (columnas), agrupada por meses. Lo más reciente va primero y
 * llega hasta el primer día de uso.
 */
export function historyGrid(habits: Habit[], marks: Marks, today: Day): GridRow[][] {
  if (habits.length === 0) return [];
  const tracked = habits.map((habit) => ({ habit, isActive: activeDays(habit, marks) }));
  const first = habits.map((habit) => startOf(habit, marks)).reduce((a, b) => (a < b ? a : b));
  const toCell = (day: Day) => ({ habit, isActive }: (typeof tracked)[number]): GridCell => {
    if (isMarked(marks, habit.id, day)) return 'done';
    return isActive(day) && isScheduled(habit, day) ? 'open' : 'off';
  };

  const months: GridRow[][] = [];
  for (let month = startOfMonth(today); month >= startOfMonth(first); month = startOfMonth(addDays(month, -1))) {
    const days = monthOf(month).filter((day) => day >= first && day <= today).reverse();
    if (days.length > 0) months.push(days.map((day) => ({ day, cells: tracked.map(toCell(day)) })));
  }
  return months;
}
