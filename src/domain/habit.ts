import { addDays, diffDays, isValidTime, monthOf, orderedWeekdays, startOfWeek, weekdayLetters, weekdayNames, weekdayOf, weekOf, type Day, type Weekday } from './day';

export type ScheduleType = 'daily' | 'days' | 'weekly' | 'monthly';

/** Periodicidades que piden un mínimo de veces por periodo, sin fijar los días. */
export type PeriodType = Extract<ScheduleType, 'weekly' | 'monthly'>;

export type HabitDraft = {
  name: string;
  icon: string;
  color: string;
  scheduleType: ScheduleType;
  /** Días concretos; solo se usa con `scheduleType: 'days'`. */
  scheduleDays: Weekday[];
  /** Mínimo de veces por semana o por mes; solo se usa con `weekly` y `monthly`. */
  timesPerPeriod: number;
  /** Hora 'HH:MM' de su propio aviso. Con `null` entra en los avisos generales de noche y mañana. */
  reminderTime: string | null;
};

/** Días en que un hábito estuvo archivado: desde `from` hasta la víspera de `to`, cuando se restauró. */
export type Pause = { from: Day; to: Day };

export type Habit = HabitDraft & {
  id: number;
  sortOrder: number;
  /** Días locales, no instantes: así no dependen de la zona horaria. */
  createdAt: Day;
  archivedAt: Day | null;
  pauses: Pause[];
  /** Grupo en el que se presenta, o `null` si va suelto. */
  groupId: number | null;
};

/** `covers` es el día fallado que recupera la marca, si se hizo en uno que no tocaba. */
export type Mark = { habitId: number; day: Day; covers?: Day | null };

/** Días marcados de cada hábito y, en `covered`, los fallados que se recuperaron, con el día en que se hizo. */
export type Marks = ReadonlyMap<number, ReadonlySet<Day>> & { readonly covered: ReadonlyMap<number, ReadonlyMap<Day, Day>> };

export const MAX_NAME_LENGTH = 40;
export const MAX_TIMES: Record<PeriodType, number> = { weekly: 6, monthly: 20 };

/** Un hábito mensual se empieza a pedir cuando queda esta holgura para cumplirlo. */
const MONTHLY_SLACK_DAYS = 6;

export const isPeriodic = (type: ScheduleType): type is PeriodType => type === 'weekly' || type === 'monthly';

const NO_DAYS: ReadonlySet<Day> = new Set();

export function indexMarks(marks: Iterable<Mark>): Marks {
  const index = new Map<number, Set<Day>>();
  const covered = new Map<number, Map<Day, Day>>();
  for (const { habitId, day, covers } of marks) {
    const days = index.get(habitId);
    if (days) days.add(day);
    else index.set(habitId, new Set([day]));
    if (!covers) continue;
    const recovered = covered.get(habitId);
    if (recovered) recovered.set(covers, day);
    else covered.set(habitId, new Map([[covers, day]]));
  }
  return Object.assign(index, { covered });
}

export const daysOf = (marks: Marks, habitId: number): ReadonlySet<Day> => marks.get(habitId) ?? NO_DAYS;

export const isMarked = (marks: Marks, habitId: number, day: Day): boolean => daysOf(marks, habitId).has(day);

/** ¿La frecuencia del hábito admite ese día? Uno semanal o mensual admite cualquiera. */
export function isScheduled(habit: Pick<Habit, 'scheduleType' | 'scheduleDays'>, day: Day): boolean {
  return habit.scheduleType !== 'days' || habit.scheduleDays.includes(weekdayOf(day));
}

/**
 * Día en que se recuperó `day`, o `undefined` si no se recuperó. Si al cambiar la frecuencia ese día ha pasado
 * a tocar, o el hábito es semanal o mensual, la marca ya cuenta por sí misma y no puede contar dos veces.
 */
export function recoveredOn(habit: Pick<Habit, 'id' | 'scheduleType' | 'scheduleDays'>, marks: Marks, day: Day): Day | undefined {
  const doneOn = marks.covered.get(habit.id)?.get(day);
  return doneOn === undefined || isScheduled(habit, doneOn) ? undefined : doneOn;
}

/** ¿La marca de ese día recupera otro? */
export const isRecovery = (habit: Pick<Habit, 'id' | 'scheduleType' | 'scheduleDays'>, marks: Marks, day: Day): boolean =>
  !isScheduled(habit, day) && [...(marks.covered.get(habit.id)?.values() ?? [])].includes(day);

/** ¿Está cumplido ese día, porque se marcó o porque se recuperó otro? */
export const isFulfilled = (habit: Pick<Habit, 'id' | 'scheduleType' | 'scheduleDays'>, marks: Marks, day: Day): boolean =>
  isMarked(marks, habit.id, day) || recoveredOn(habit, marks, day) !== undefined;

/** Primer día con algo que contar: el de creación, o uno anterior si el usuario lo marcó. */
export function startOf(habit: Habit, marks: Marks): Day {
  let start = habit.createdAt;
  for (const day of daysOf(marks, habit.id)) if (day < start) start = day;
  return start;
}

/** ¿Estaba archivado ese día? Solo mira las veces que ya se restauró. */
export const isPaused = ({ pauses }: Pick<Habit, 'pauses'>, day: Day): boolean =>
  pauses.some(({ from, to }) => day >= from && day < to);

/**
 * Devuelve un predicado: ¿cuenta ese día para el hábito? Cuentan los días desde que se creó hasta que
 * se archiva. De los anteriores, y de los que pasó archivado antes de restaurarlo, solo cuentan los
 * marcados: suman, pero los demás no son fallos.
 */
export function activeDays(habit: Habit, marks: Marks): (day: Day) => boolean {
  const days = daysOf(marks, habit.id);
  return (day) => (days.has(day) || (day >= habit.createdAt && !isPaused(habit, day))) && (habit.archivedAt === null || day < habit.archivedAt);
}

/** Días de la semana o del mes de `day`, según la periodicidad. */
export const periodOf = (type: PeriodType, day: Day, firstWeekday: Weekday): Day[] =>
  type === 'weekly' ? weekOf(day, firstWeekday) : monthOf(day);

/**
 * Fallo que se recuperaría marcando `day`, o `null` si no hay ninguno. Solo se recupera en un día que no toca,
 * después del fallo y hasta el primer día de la semana siguiente. Si hay varios, el más antiguo.
 */
export function recoverableOn(habit: Habit, marks: Marks, day: Day, firstWeekday: Weekday): Day | null {
  const isActive = activeDays(habit, marks);
  if (isScheduled(habit, day) || isMarked(marks, habit.id, day) || !isActive(day)) return null;
  for (let missed = startOfWeek(addDays(day, -1), firstWeekday); missed < day; missed = addDays(missed, 1)) {
    if (isActive(missed) && isScheduled(habit, missed) && !isFulfilled(habit, marks, missed)) return missed;
  }
  return null;
}

export function countIn(period: Day[], habit: Habit, marks: Marks): number {
  const days = daysOf(marks, habit.id);
  return period.filter((d) => days.has(d)).length;
}

/**
 * ¿Falta marcar el hábito ese día? Los semanales y mensuales dejan de pedirse en cuanto llegan a
 * su mínimo. Los mensuales, además, solo se piden cuando se acerca el fin de mes: pedirlos a
 * diario daría avisos todas las noches por algo que se hace una vez.
 */
export function isPending(habit: Habit, marks: Marks, day: Day, firstWeekday: Weekday): boolean {
  if (isFulfilled(habit, marks, day) || !activeDays(habit, marks)(day)) return false;
  if (isPeriodic(habit.scheduleType)) {
    const period = periodOf(habit.scheduleType, day, firstWeekday);
    const missing = habit.timesPerPeriod - countIn(period, habit, marks);
    if (missing <= 0) return false;
    const daysLeft = diffDays(day, period[period.length - 1]) + 1;
    return habit.scheduleType === 'weekly' || daysLeft <= missing + MONTHLY_SLACK_DAYS;
  }
  return isScheduled(habit, day);
}

export type DayProgress = { done: number; total: number; pending: Habit[] };

export function progressOn(habits: Habit[], marks: Marks, day: Day, firstWeekday: Weekday): DayProgress {
  const done = habits.filter((habit) => isFulfilled(habit, marks, day)).length;
  const pending = habits.filter((habit) => isPending(habit, marks, day, firstWeekday));
  return { done, total: done + pending.length, pending };
}

export const isValidName = (name: string) => name.trim().length > 0 && name.trim().length <= MAX_NAME_LENGTH;

type Schedule = Pick<HabitDraft, 'scheduleType' | 'scheduleDays' | 'timesPerPeriod' | 'reminderTime'>;

export const isValidSchedule = ({ scheduleType, scheduleDays, timesPerPeriod, reminderTime }: Schedule) =>
  (reminderTime === null || isValidTime(reminderTime)) &&
  (scheduleType !== 'days' || scheduleDays.length > 0) &&
  (!isPeriodic(scheduleType) ||
    (Number.isInteger(timesPerPeriod) && timesPerPeriod >= 1 && timesPerPeriod <= MAX_TIMES[scheduleType]));

/** 'todos los días', 'L, X, V, a las 08:00' o 'al menos 3 veces por semana'. */
export const describeSchedule = (schedule: Schedule, firstWeekday: Weekday): string =>
  describeDays(schedule, firstWeekday) + (schedule.reminderTime === null ? '' : `, a las ${schedule.reminderTime}`);

function describeDays({ scheduleType, scheduleDays, timesPerPeriod }: Schedule, firstWeekday: Weekday): string {
  if (scheduleType === 'daily') return 'todos los días';
  if (isPeriodic(scheduleType)) {
    return `al menos ${timesPerPeriod} ${timesPerPeriod === 1 ? 'vez' : 'veces'} ${scheduleType === 'weekly' ? 'por semana' : 'al mes'}`;
  }
  const picked = orderedWeekdays(firstWeekday).filter((d) => scheduleDays.includes(d));
  if (picked.length === 1) return `los ${plural(weekdayNames[picked[0]])}`;
  return picked.map((d) => weekdayLetters[d]).join(', ') || 'ningún día';
}

const plural = (weekday: string) => (weekday.endsWith('s') ? weekday : `${weekday}s`);
