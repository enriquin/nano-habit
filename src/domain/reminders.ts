import { addDays, atTime, dayOfMonth, toDay, weekdayNames, weekdayOf, type Day } from './day';
import { daysOf, hasEnded, isFulfilled, isPaused, isPending, isPeriodic, isScheduled, periodOf, type Habit, type Marks } from './habit';
import type { Settings } from './settings';

/** `night` y `morning` son los avisos generales; `habit`, el de un hábito con hora propia. */
export type Reminder = {
  kind: 'night' | 'morning' | 'habit';
  at: Date;
  title: string;
  body: string;
  /** Hábitos por los que avisa, para abrir su grupo al pulsarlo. */
  habitIds: number[];
};

/** Los avisos generales de hábitos diarios y de días concretos se programan para dos semanas. */
export const REMINDER_DAYS = 14;

/**
 * Los semanales y mensuales avisan solo el último día de su periodo y los de hora propia no deben
 * fallar aunque no se abra la app, así que se miran más lejos: en 62 días siempre hay dos finales
 * de mes.
 */
export const PLAN_DAYS = 62;

type Input = {
  settings: Settings;
  /** Todos los hábitos: los archivados no se piden, pero sus marcas cuentan como actividad. */
  habits: Habit[];
  marks: Marks;
  now: Date;
};

/** Hábito con su propia hora de aviso. No entra en los avisos generales ni los cancela al marcarlo. */
type TimedHabit = Habit & { reminderTime: string };
const isTimed = (habit: Habit): habit is TimedHabit => habit.reminderTime !== null;

/** La misma entrada, solo con los hábitos que dependen de los avisos generales. */
const generalOnly = <T extends Input>(input: T): T => ({ ...input, habits: input.habits.filter((habit) => !isTimed(habit)) });

/**
 * Último día para cumplir la semana o el mes en curso en un hábito semanal o mensual: el del periodo, o el del
 * hábito si termina antes. `null` si no lo es.
 */
function closingDay(habit: Habit, day: Day, { firstWeekday }: Settings): Day | null {
  if (!isPeriodic(habit.scheduleType)) return null;
  const last = periodOf(habit.scheduleType, day, firstWeekday).at(-1) as Day;
  return hasEnded(habit, last) ? habit.endsOn : last;
}

/** Primer día que ya no se planifica. Los días se cuentan desde que el hábito empieza, si aún no lo ha hecho. */
const horizonOf = ({ createdAt }: Habit, today: Day, days: number): Day => addDays(createdAt > today ? createdAt : today, days);

/** Los próximos `PLAN_DAYS` días, y otros tantos desde el inicio de cada hábito que está por empezar. */
function plannedDays(habits: Habit[], today: Day): Day[] {
  const starts = habits.filter(({ archivedAt, createdAt }) => archivedAt === null && createdAt > today).map(({ createdAt }) => createdAt);
  return [...new Set([today, ...starts].flatMap((start) => Array.from({ length: PLAN_DAYS }, (_, i) => addDays(start, i))))].sort();
}

const hasMarks = ({ habits, marks }: Input, day: Day) => habits.some(({ id }) => daysOf(marks, id).has(day));

const pendingOn = ({ habits, marks, settings }: Input, day: Day) =>
  habits.filter((habit) => habit.archivedAt === null && isPending(habit, marks, day, settings.firstWeekday));

/** A los semanales y mensuales solo se les avisa el último día, si no se ha llegado al mínimo. */
const isReminderDay = (habit: Habit, day: Day, settings: Settings) =>
  !isPeriodic(habit.scheduleType) || closingDay(habit, day, settings) === day;

/**
 * Hábitos por los que avisan ese día la noche y la mañana:
 *
 * - `regular`: los diarios y de días concretos que tocan, mientras no se haya marcado nada.
 * - `closing`: los semanales y mensuales cuyo periodo termina. Es su único aviso, así que llega
 *   aunque ese día se haya marcado otro hábito.
 */
function dueOn(input: Input, day: Day): { regular: Habit[]; closing: Habit[]; all: Habit[] } {
  const marked = hasMarks(input, day);
  const all = pendingOn(input, day).filter(
    (habit) => isReminderDay(habit, day, input.settings) && (isPeriodic(habit.scheduleType) || !marked),
  );
  return {
    all,
    regular: all.filter(({ scheduleType }) => !isPeriodic(scheduleType)),
    closing: all.filter(({ scheduleType }) => isPeriodic(scheduleType)),
  };
}

const timedOn = (input: Input, day: Day) =>
  pendingOn(input, day).filter(isTimed).filter((habit) => isReminderDay(habit, day, input.settings));

const idsOf = (habits: Habit[]) => habits.map(({ id }) => id);

const namesOf = (habits: Habit[]) => habits.map(({ name }) => name).join(', ');

/** 'Hoy termina la semana', 'Hoy termina el mes' o 'Hoy terminan la semana y el mes'. Otra cosa si lo que termina es un hábito. */
function describeClosing(closing: Habit[], day: Day): string {
  if (closing.some(({ endsOn }) => endsOn === day)) return 'Hoy se acaba el plazo';
  const weekly = closing.some(({ scheduleType }) => scheduleType === 'weekly');
  const monthly = closing.some(({ scheduleType }) => scheduleType === 'monthly');
  if (weekly && monthly) return 'Hoy terminan la semana y el mes';
  return weekly ? 'Hoy termina la semana' : 'Hoy termina el mes';
}

/** Días seguidos hasta `day`, sin incluirlo, en que tocaba algo y no se marcó nada. */
function missedBefore(input: Input, day: Day): number {
  const regular = input.habits.filter(({ archivedAt, scheduleType }) => archivedAt === null && !isPeriodic(scheduleType));
  if (regular.length === 0) return 0;
  const earliest = regular.map(({ createdAt }) => createdAt).reduce((a, b) => (a < b ? a : b));
  let missed = 0;
  for (let d = addDays(day, -1); d >= earliest && !hasMarks(input, d); d = addDays(d, -1)) {
    if (pendingOn({ ...input, habits: regular }, d).length > 0) missed += 1;
  }
  return missed;
}

/**
 * Día en que falló, si es el primer fallo tras cumplirlo o empezarlo; `null` si va al día o si ya
 * falló más veces seguidas. Solo mira los días que tocaban, y no más atrás de cuando se restauró.
 */
function firstMiss(habit: Habit, marks: Marks, day: Day): Day | null {
  let missed: Day | null = null;
  for (let d = addDays(day, -1); d >= habit.createdAt && !isPaused(habit, d); d = addDays(d, -1)) {
    if (!isScheduled(habit, d)) continue;
    if (isFulfilled(habit, marks, d)) break;
    if (missed) return null;
    missed = d;
  }
  return missed;
}

/** Hábitos diarios y de días concretos que tocan ese día y fallaron, por primera vez, la vez anterior. */
const slippedOn = (input: Input, day: Day) =>
  pendingOn(input, day).filter((habit) => !isPeriodic(habit.scheduleType) && firstMiss(habit, input.marks, day) !== null);

/** 'Ayer se te pasó Lectura', o 'La última vez…' si entre medias hubo días que no tocaban. */
function describeSlip(slipped: Habit[], marks: Marks, day: Day): string {
  const yesterday = slipped.every((habit) => firstMiss(habit, marks, day) === addDays(day, -1));
  return `${yesterday ? 'Ayer' : 'La última vez'} se te ${slipped.length === 1 ? 'pasó' : 'pasaron'} ${namesOf(slipped)}`;
}

const SLIP_BODY = 'Hoy es el día importante: no lo dejes pasar.';

/** Avisos de la noche (qué falta) y de la mañana (primer fallo o días sin marcar, y qué semana o mes termina hoy). */
function planGeneral(input: Input): Reminder[] {
  const { settings, now } = input;
  const today = toDay(now);
  let missed = missedBefore(input, today);

  const reminders: Reminder[] = [];
  for (const day of plannedDays(input.habits, today)) {
    const { all, regular, closing: due } = dueOn(input, day);
    const closing = due.filter((habit) => day < horizonOf(habit, today, PLAN_DAYS));
    const inWindow = day < addDays(today, REMINDER_DAYS) || regular.some((habit) => day < horizonOf(habit, today, REMINDER_DAYS));

    // Con varios días en blanco se dice cuántos son; si no, qué hábitos fallaron por primera vez.
    const unmarked = inWindow && regular.length > 0 ? missed : 0;
    const slipped = inWindow && unmarked <= 1 ? slippedOn(input, day) : [];
    if (settings.morningEnabled && (unmarked > 0 || slipped.length > 0 || closing.length > 0)) {
      const at = atTime(day, settings.morningTime);
      const ending = describeClosing(closing, day);
      const alsoClosing = closing.length > 0 && `${ending} y te falta: ${namesOf(closing)}`;
      if (slipped.length > 0) {
        reminders.push({
          kind: 'morning',
          at,
          title: describeSlip(slipped, input.marks, day),
          body: alsoClosing || SLIP_BODY,
          habitIds: idsOf([...slipped, ...closing]),
        });
      } else if (unmarked > 0) {
        reminders.push({
          kind: 'morning',
          at,
          title: `Llevas ${unmarked} ${unmarked === 1 ? 'día' : 'días'} sin marcar`,
          body: alsoClosing || 'Hoy es buen momento para retomarlo.',
          habitIds: idsOf(all),
        });
      } else {
        reminders.push({ kind: 'morning', at, title: ending, body: `Te falta: ${namesOf(closing)}`, habitIds: idsOf(closing) });
      }
    }
    if (settings.nightEnabled && (inWindow ? all : closing).length > 0) {
      reminders.push({ kind: 'night', at: atTime(day, settings.nightTime), title: 'Hoy te falta marcar', body: namesOf(all), habitIds: idsOf(all) });
    }

    if (hasMarks(input, day)) missed = 0;
    else if (regular.length > 0) missed += 1;
  }
  return reminders;
}

export const LAST_TIMED_BODY = 'Es el último aviso programado. Abre la app para seguir recibiéndolos.';

/** Un aviso por hora, cada día que toca, hasta que se marque. Los que coinciden van juntos. */
function planTimed(input: Input): Reminder[] {
  if (!input.habits.some(isTimed)) return [];
  const today = toDay(input.now);
  return plannedDays(input.habits.filter(isTimed), today).flatMap((day) => {
    const due = timedOn(input, day).filter((habit) => day < horizonOf(habit, today, PLAN_DAYS));
    const slipped = slippedOn(input, day);
    return [...new Set(due.map(({ reminderTime }) => reminderTime))].map(
      (time): Reminder => {
        const habits = due.filter(({ reminderTime }) => reminderTime === time);
        const missed = habits.filter((habit) => slipped.includes(habit));
        return {
          kind: 'habit',
          at: atTime(day, time),
          title: namesOf(habits),
          body: missed.length > 0 ? `${describeSlip(missed, input.marks, day)}. ${SLIP_BODY}` : 'Es la hora. Márcalo cuando lo hagas.',
          habitIds: idsOf(habits),
        };
      },
    );
  });
}

/**
 * Próximos avisos, suponiendo que no se marca nada más. Se recalcula con cada cambio, así que esa
 * suposición siempre es la correcta para lo que queda por venir. Si no caben todos en `capacity`, se
 * quedan los más próximos.
 */
export function planReminders(input: Input, capacity: number): Reminder[] {
  const planned = [...planGeneral(generalOnly(input)), ...planTimed(input)]
    .filter(({ at }) => at > input.now)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const reminders = planned.slice(0, capacity);

  // Los de hora propia no pueden cortarse sin más: el último dice cómo seguir recibiéndolos. Si no hay más
  // porque los hábitos terminan, no se corta nada.
  const today = toDay(input.now);
  const cut =
    planned.slice(capacity).some(({ kind }) => kind === 'habit') ||
    input.habits.some((habit) => isTimed(habit) && habit.archivedAt === null && !hasEnded(habit, horizonOf(habit, today, PLAN_DAYS)));
  if (!cut) return reminders;
  const last = reminders.findLastIndex(({ kind }) => kind === 'habit');
  return reminders.map((reminder, i) => (i === last ? { ...reminder, body: LAST_TIMED_BODY } : reminder));
}

type CardInput = Input & { allowed: boolean; exact: boolean };

/** Texto de la tarjeta de Hoy que anticipa los próximos avisos. `null` si no hay nada que decir. */
export function describeTonight(input: CardInput): { title: string; detail: string } | null {
  const today = toDay(input.now);
  const pending = pendingOn(input, today);
  if (pending.length === 0) {
    return hasMarks(input, today) ? { title: 'Día completo', detail: 'Hoy no recibirás ningún aviso' } : null;
  }
  const title = `Te falta: ${namesOf(pending)}`;

  const next = timedOn(input, today)
    .filter(({ reminderTime }) => atTime(today, reminderTime) > input.now)
    .sort((a, b) => a.reminderTime.localeCompare(b.reminderTime))[0];
  const general = pending.some((habit) => !isTimed(habit)) ? describeGeneral(generalOnly(input)) : null;
  if (!input.allowed && (next || !general)) {
    return { title, detail: 'Permite las notificaciones en Ajustes para recibir el aviso' };
  }
  if (next) {
    const own = `${next.name}: te aviso ${at(input, next.reminderTime)}`;
    return { title, detail: general ? `${own}. ${general}` : own };
  }
  return { title, detail: general ?? describeWait(input, pending.filter(isTimed)) };
}

const at = ({ exact }: CardInput, time: string) => `${exact ? 'a' : 'hacia'} las ${time}`;

/** Qué hará el aviso de la noche con lo que falta hoy. */
function describeGeneral(input: CardInput): string {
  const { settings, now, allowed } = input;
  const today = toDay(now);
  const pending = pendingOn(input, today);
  const { all: due, closing } = dueOn(input, today);
  if (due.length === 0 && pending.some(({ scheduleType }) => !isPeriodic(scheduleType))) {
    return 'Ya has marcado algo, así que esta noche no te aviso';
  }
  if (!settings.nightEnabled) return 'El aviso de la noche está desactivado';
  if (!allowed) return 'Permite las notificaciones en Ajustes para recibir el aviso';
  if (due.length === 0) return describeWait(input, pending.map((habit) => ({ ...habit, reminderTime: settings.nightTime })));
  if (atTime(today, settings.nightTime) <= now) return 'Todavía puedes marcarlo antes de medianoche';
  if (closing.length > 0) return `${describeClosing(closing, today)}: si no lo marcas, te aviso ${at(input, settings.nightTime)}`;
  return `Si no marcas nada, te aviso ${at(input, settings.nightTime)}`;
}

/** Lo que falta no tiene más avisos hoy: o ya pasó la hora, o llegará al terminar la semana o el mes. */
function describeWait(input: CardInput, pending: TimedHabit[]): string {
  const today = toDay(input.now);
  const [next] = pending
    .filter((habit) => !isReminderDay(habit, today, input.settings))
    .map((habit) => ({ day: closingDay(habit, today, input.settings) as Day, time: habit.reminderTime }))
    .sort((a, b) => a.day.localeCompare(b.day));
  if (!next || pending.some((habit) => isReminderDay(habit, today, input.settings))) {
    return 'Todavía puedes marcarlo antes de medianoche';
  }
  const when = next.day < addDays(today, 7) ? `el ${weekdayNames[weekdayOf(next.day)]}` : `el día ${dayOfMonth(next.day)}`;
  return `Si no llegas al mínimo, te aviso ${when} ${at(input, next.time)}`;
}
