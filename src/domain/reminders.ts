import { addDays, atTime, toDay, type Day } from './day';
import { daysOf, isPending, startOf, type Habit, type Marks } from './habit';
import type { Settings } from './settings';

export type Reminder = { kind: 'night' | 'morning'; at: Date; title: string; body: string };

/** Dos avisos al día durante 14 días son 28, por debajo de los 64 pendientes que admite iOS. */
export const REMINDER_DAYS = 14;

type Input = {
  settings: Settings;
  /** Todos los hábitos: los archivados no se piden, pero sus marcas cuentan como actividad. */
  habits: Habit[];
  marks: Marks;
  now: Date;
};

/**
 * Avisos de los próximos 14 días, suponiendo que no se marca nada más. Se recalcula con cada
 * cambio, así que esa suposición siempre es la correcta para lo que queda por venir.
 *
 * - Noche: si ese día sigue sin ninguna marca y tocaba algún hábito.
 * - Mañana: cuántos días con hábitos previstos se llevan sin marcar.
 */
export function planReminders({ settings, habits, marks, now }: Input): Reminder[] {
  const active = habits.filter(({ archivedAt }) => archivedAt === null);
  if (active.length === 0) return [];

  const today = toDay(now);
  const earliest = active.map((habit) => startOf(habit, marks)).reduce((a, b) => (a < b ? a : b));
  const hasMarks = (day: Day) => habits.some(({ id }) => daysOf(marks, id).has(day));
  const pendingOn = (day: Day) => active.filter((habit) => isPending(habit, marks, day, settings.firstWeekday));

  const missedBefore = (day: Day) => {
    let missed = 0;
    for (let d = addDays(day, -1); d >= earliest && !hasMarks(d); d = addDays(d, -1)) {
      if (pendingOn(d).length > 0) missed += 1;
    }
    return missed;
  };

  const reminders: Reminder[] = [];
  for (let i = 0; i < REMINDER_DAYS; i++) {
    const day = addDays(today, i);
    if (hasMarks(day)) continue;

    const missed = missedBefore(day);
    if (settings.morningEnabled && missed > 0) {
      reminders.push({
        kind: 'morning',
        at: atTime(day, settings.morningTime),
        title: `Llevas ${missed} ${missed === 1 ? 'día' : 'días'} sin marcar`,
        body: 'Hoy es buen momento para retomarlo.',
      });
    }

    const pending = pendingOn(day);
    if (settings.nightEnabled && pending.length > 0) {
      reminders.push({
        kind: 'night',
        at: atTime(day, settings.nightTime),
        title: 'Hoy te falta marcar',
        body: pending.map(({ name }) => name).join(', '),
      });
    }
  }
  return reminders.filter(({ at }) => at > now);
}

/** Texto de la tarjeta de Hoy que anticipa el aviso de la noche. `null` si no hay nada que decir. */
export function describeTonight(
  input: Input & { allowed: boolean; exact: boolean },
): { title: string; detail: string } | null {
  const { settings, habits, marks, now, allowed, exact } = input;
  const today = toDay(now);
  const pending = habits.filter((h) => h.archivedAt === null && isPending(h, marks, today, settings.firstWeekday));
  const markedToday = habits.some(({ id }) => daysOf(marks, id).has(today));

  if (pending.length === 0) {
    return markedToday ? { title: 'Día completo', detail: 'Hoy no recibirás ningún aviso' } : null;
  }
  const title = `Te falta: ${pending.map(({ name }) => name).join(', ')}`;
  if (markedToday) return { title, detail: 'Ya has marcado algo, así que hoy no te aviso' };
  if (!settings.nightEnabled) return { title, detail: 'El aviso de la noche está desactivado' };
  if (!allowed) return { title, detail: 'Permite las notificaciones en Ajustes para recibir el aviso' };
  if (atTime(today, settings.nightTime) <= now) return { title, detail: 'Todavía puedes marcarlo antes de medianoche' };
  return { title, detail: `Si no marcas nada, te aviso ${exact ? 'a' : 'hacia'} las ${settings.nightTime}` };
}
