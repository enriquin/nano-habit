import { addDays, monthOf, shortMonth, startOfMonth, startOfWeek, weekOf, weekdayNames, weekdayOf, type Day, type Weekday } from './day';
import { activeDays, countIn, daysOf, hasEnded, isFulfilled, isMarked, isPeriodic, isScheduled, periodOf, recoverableOn, startOf, type Habit, type Marks, type PeriodType } from './habit';
import { describeStreak, periodsBetween, periodTarget, streakUnit, type Streak } from './streaks';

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
    const done = isFulfilled(habit, marks, day);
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

/** Cuánto se mira atrás para decir lo cumplido cuando la racha se rompe: días, o semanas o meses. */
export const RECENT_DAYS = 21;
export const RECENT_PERIODS = 12;

/** Lo cumplido de los últimos días previstos, sin hoy. */
function recentDays(habit: Habit, marks: Marks, today: Day): Compliance {
  const isActive = activeDays(habit, marks);
  const expected = Array.from({ length: RECENT_DAYS }, (_, i) => addDays(today, -i - 1)).filter(
    (day) => isActive(day) && isScheduled(habit, day),
  );
  return { done: expected.filter((day) => isFulfilled(habit, marks, day)).length, expected: expected.length };
}

/**
 * Semanas o meses que llegaron al mínimo, sin el que está en curso. Los que el hábito no vivió enteros,
 * porque se creó o estuvo archivado a medias, solo cuentan si se cumplieron.
 */
function recentPeriods(habit: Habit, type: PeriodType, marks: Marks, today: Day, firstWeekday: Weekday): Compliance {
  const isActive = activeDays(habit, marks);
  const total = { done: 0, expected: 0 };
  let period = periodOf(type, today, firstWeekday);
  for (let i = 0; i < RECENT_PERIODS; i++) {
    period = periodOf(type, addDays(period[0], -1), firstWeekday);
    const done = countIn(period, habit, marks) >= habit.timesPerPeriod;
    if (done) total.done += 1;
    if (done || period.every(isActive)) total.expected += 1;
  }
  return total;
}

/** 'hoy', o 'el viernes' si hoy no toca; `null` si termina antes de que vuelva a tocar. */
function nextTurn(habit: Habit, today: Day): string | null {
  const next = Array.from({ length: 7 }, (_, i) => addDays(today, i)).find((day) => isScheduled(habit, day));
  if (next !== undefined && hasEnded(habit, next)) return null;
  return next === undefined || next === today ? 'hoy' : `el ${weekdayNames[weekdayOf(next)]}`;
}

/**
 * La racha del hábito. Si se rompió, dice cuánto se ha cumplido últimamente: un fallo suelto no borra lo
 * conseguido. A los semanales y mensuales no se les pide retomarlo, porque Hoy ya dice cuánto les falta.
 * Si hoy se puede recuperar un fallo, lo ofrece.
 */
export function describeHabitStreak(habit: Habit, marks: Marks, streak: Streak, today: Day, firstWeekday: Weekday): string {
  const type = habit.scheduleType;
  const text = describeStreak(streak, type);
  const missed = recoverableOn(habit, marks, today, firstWeekday);
  const recovery = missed && `Puedes recuperar el ${weekdayNames[weekdayOf(missed)]} hoy`;
  if (streak.current > 0 || streak.best === 0) return recovery ? `${text}. ${recovery}` : text;
  const { done, expected } = isPeriodic(type) ? recentPeriods(habit, type, marks, today, firstWeekday) : recentDays(habit, marks, today);
  // Un cero desanima, y un pleno contradice que la racha esté rota.
  const recent = done === 0 || done === expected ? text : `Has cumplido ${done} de ${expected} ${streakUnit(expected, type)}`;
  const next = nextTurn(habit, today);
  const invitation = recovery ?? (next && `Retómalo ${next}`);
  return isPeriodic(type) || !invitation ? recent : `${recent}. ${invitation}`;
}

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
        else if (!isPeriodic(habit.scheduleType) && isActive(day) && isScheduled(habit, day) && !isFulfilled(habit, marks, day)) missing += 1;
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

/** `done`: marcado. `recovered`: se hizo otro día. `open`: admitía una marca y no la tiene. `off`: no tocaba o el hábito no existía. */
export type GridCell = 'done' | 'recovered' | 'open' | 'off';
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
    if (!isActive(day) || !isScheduled(habit, day)) return 'off';
    return isFulfilled(habit, marks, day) ? 'recovered' : 'open';
  };

  const months: GridRow[][] = [];
  for (let month = startOfMonth(today); month >= startOfMonth(first); month = startOfMonth(addDays(month, -1))) {
    const days = monthOf(month).filter((day) => day >= first && day <= today).reverse();
    if (days.length > 0) months.push(days.map((day) => ({ day, cells: tracked.map(toCell(day)) })));
  }
  return months;
}
