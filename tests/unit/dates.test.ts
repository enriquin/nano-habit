import { addDays } from '@/domain/day';
import { describeDuration, isPending, isUpcoming, recoverableOn, withEnd } from '@/domain/habit';
import { describeTonight, LAST_TIMED_BODY, PLAN_DAYS, planReminders, REMINDER_DAYS } from '@/domain/reminders';
import { defaultSettings } from '@/domain/settings';
import { compliance, describeHabitStreak, historyGrid } from '@/domain/stats';
import { habitStreak, overallStreak } from '@/domain/streaks';
import { dayStatus } from '@/ui/dayStatus';

import { habit, marksOf } from '../helpers/habits';

// Jueves 24 de diciembre de 2026. La semana empieza en lunes.
const TODAY = '2026-12-24';
const at = (day: string, hour = 12) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`);
const plan = (item: ReturnType<typeof habit>, marks = marksOf({}), day = TODAY) =>
  planReminders({ settings: defaultSettings, habits: [item], marks, now: at(day) }, 400);

describe('hábito que aún no ha empezado', () => {
  const upcoming = habit({ createdAt: '2026-12-28' });

  it('no se pide ni cuenta como fallo hasta su primer día', () => {
    expect(isPending(upcoming, marksOf({}), TODAY, 1)).toBe(false);
    expect(isPending(upcoming, marksOf({}), '2026-12-28', 1)).toBe(true);
    expect(compliance(upcoming, marksOf({}), TODAY, 1, 4)).toEqual({ done: 0, expected: 0 });
    expect(historyGrid([upcoming], marksOf({}), TODAY)).toEqual([]);
    // Ni rompe la racha general de los demás.
    expect(overallStreak([habit({ id: 2 }), upcoming], marksOf({ 2: ['2026-12-22', '2026-12-23'] }), TODAY, 1).current).toBe(2);
  });

  it('el primer aviso es el de su primer día', () => {
    expect(plan(upcoming)[0].at).toEqual(at('2026-12-28', 22));
    expect(plan(habit({ createdAt: '2026-12-28', reminderTime: '08:00' }))[0].at).toEqual(at('2026-12-28', 8));
  });
});

it.each([30, 200, 800])('avisa desde su primer día aunque falten %i días', (wait) => {
  const start = addDays(TODAY, wait);
  const nights = plan(habit({ createdAt: start })).filter(({ kind }) => kind === 'night');
  expect(nights[0].at).toEqual(at(start, 22));
  expect(nights).toHaveLength(REMINDER_DAYS);
  const timed = plan(habit({ createdAt: start, reminderTime: '08:00' }));
  expect(timed[0].at).toEqual(at(start, 8));
  expect(timed).toHaveLength(PLAN_DAYS);
  expect(timed.at(-1)?.body).toBe(LAST_TIMED_BODY);
});

it('uno por empezar no alarga los avisos de los demás', () => {
  const plans = (habits: ReturnType<typeof habit>[]) => planReminders({ settings: defaultSettings, habits, marks: marksOf({}), now: at(TODAY) }, 400);
  const daily = habit({ id: 2, reminderTime: '20:00' });
  const both = plans([daily, habit({ createdAt: addDays(TODAY, 200), reminderTime: '08:00' })]);
  expect(both.filter(({ habitIds }) => habitIds.includes(2))).toHaveLength(PLAN_DAYS);
});

it('uno ya marcado no vuelve a estar por empezar si el día retrocede', () => {
  const travelled = habit({ createdAt: '2026-12-25' });
  expect(isUpcoming(travelled, marksOf({}), TODAY)).toBe(true);
  expect(isUpcoming(travelled, marksOf({ 1: ['2026-12-25'] }), TODAY)).toBe(false);
});

describe('hábito con fecha de fin', () => {
  const ending = habit({ endsOn: TODAY });
  const done = marksOf({ 1: ['2026-12-22', '2026-12-23', TODAY] });

  it('su último día aún toca, y el siguiente ya no', () => {
    expect(isPending(ending, marksOf({}), TODAY, 1)).toBe(true);
    expect(isPending(ending, marksOf({}), '2026-12-25', 1)).toBe(false);
    expect(dayStatus(ending, TODAY, '2026-12-25', marksOf({}), 1)).toMatchObject({ disabled: false, scheduled: true });
    const after = dayStatus(ending, '2026-12-25', '2026-12-25', marksOf({}), 1);
    expect(after).toMatchObject({ disabled: true, scheduled: false, label: 'Lectura, viernes 25, ya terminó' });
  });

  it('no avisa después', () => {
    expect(plan(ending).map((reminder) => reminder.at)).toEqual([at(TODAY, 22)]);
    expect(plan(habit({ endsOn: TODAY, reminderTime: '20:00' })).map((reminder) => reminder.at)).toEqual([at(TODAY, 20)]);
  });

  it('el último aviso solo pide abrir la app si después habría más', () => {
    const last = (endsOn: string | null) => plan(habit({ endsOn, reminderTime: '20:00' })).at(-1)?.body;
    expect(last('2027-01-10')).not.toBe(LAST_TIMED_BODY);
    expect(last(addDays(TODAY, PLAN_DAYS - 1))).not.toBe(LAST_TIMED_BODY);
    expect(last(addDays(TODAY, PLAN_DAYS))).toBe(LAST_TIMED_BODY);
    expect(last(null)).toBe(LAST_TIMED_BODY);
    // También si no caben todos.
    const input = { settings: defaultSettings, habits: [habit({ endsOn: '2027-01-10', reminderTime: '20:00' })], marks: marksOf({}), now: at(TODAY) };
    expect(planReminders(input, 3).at(-1)?.body).toBe(LAST_TIMED_BODY);
  });

  it('uno semanal o mensual avisa su último día si termina a mitad de periodo', () => {
    const monthly = plan(habit({ scheduleType: 'monthly', timesPerPeriod: 1, createdAt: '2027-01-05', endsOn: '2027-01-25', reminderTime: '20:00' }));
    expect(monthly.map((reminder) => reminder.at)).toEqual([at('2027-01-25', 20)]);
    const weekly = plan(habit({ scheduleType: 'weekly', endsOn: '2026-12-25' }));
    expect(weekly.map(({ kind, title }) => [kind, title])).toEqual([['morning', 'Hoy se acaba el plazo'], ['night', 'Hoy te falta marcar']]);
  });

  it('lo posterior no rompe la racha ni baja el cumplimiento', () => {
    expect(habitStreak(ending, done, '2027-01-10', 1)).toEqual({ current: 3, best: 3 });
    expect(compliance(habit({ createdAt: '2026-12-22', endsOn: TODAY }), done, '2027-01-10', 1, 4)).toEqual({ done: 3, expected: 3 });
  });

  it('la semana en que termina a medias no rompe la racha de uno semanal', () => {
    const weekly = habit({ scheduleType: 'weekly', timesPerPeriod: 3, endsOn: '2026-12-22' });
    const marks = marksOf({ 1: ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-21'] });
    expect(habitStreak(weekly, marks, '2027-01-10', 1)).toEqual({ current: 1, best: 1 });
  });

  it('uno mensual se pide cuando se acerca su fin, no el del mes', () => {
    const monthly = habit({ scheduleType: 'monthly', timesPerPeriod: 1, endsOn: '2026-12-15' });
    expect(isPending(monthly, marksOf({}), '2026-12-05', 1)).toBe(false);
    expect(isPending(monthly, marksOf({}), '2026-12-10', 1)).toBe(true);
  });

  it('anuncia el aviso de su último día, y no promete un día posterior a su fin', () => {
    const weekly = habit({ scheduleType: 'weekly', endsOn: '2026-12-25' });
    const input = { settings: defaultSettings, habits: [weekly], marks: marksOf({}), now: at(TODAY), allowed: true, exact: true };
    expect(describeTonight(input)?.detail).toBe('Si no llegas al mínimo, te aviso el viernes a las 22:00');

    const mondays = habit({ scheduleType: 'days', scheduleDays: [1], endsOn: '2026-12-25' });
    const marks = marksOf({ 1: ['2026-12-07', '2026-12-14'] });
    expect(describeHabitStreak(mondays, marks, habitStreak(mondays, marks, '2026-12-22', 1), '2026-12-22', 1)).toBe('Has cumplido 2 de 3 días. Puedes recuperar el lunes hoy');
    expect(describeHabitStreak(mondays, marks, habitStreak(mondays, marks, '2026-12-30', 1), '2026-12-30', 1)).toBe('Has cumplido 1 de 2 días');
  });

  it('no se recupera un fallo después del fin', () => {
    const mondays = habit({ scheduleType: 'days', scheduleDays: [1], endsOn: '2026-12-22' });
    expect(recoverableOn(mondays, marksOf({}), '2026-12-22', 1)).toBe('2026-12-21');
    expect(recoverableOn(mondays, marksOf({}), '2026-12-23', 1)).toBeNull();
  });

  it('al alargarlo, lo que pasó desde el fin no son fallos', () => {
    const later = '2027-01-04';
    const extended = { ...ending, ...withEnd(ending, '2027-02-01', later) };
    expect(extended).toMatchObject({ endsOn: '2027-02-01', pauses: [{ from: '2026-12-25', to: later }] });
    expect(habitStreak(extended, done, later, 1).current).toBe(3);
    expect(isPending(extended, done, later, 1)).toBe(true);
    // Contestado al día siguiente no queda hueco, y sin haber terminado tampoco.
    expect(withEnd(ending, null, addDays(TODAY, 1))).toEqual({ endsOn: null, pauses: [] });
    expect(withEnd(ending, '2027-02-01', TODAY)).toEqual({ endsOn: '2027-02-01', pauses: [] });
  });
});

it.each([
  [null, null, ''],
  [null, '2026-12-30', 'hasta el 30 dic'],
  [null, '2027-06-30', 'hasta el 30 jun de 2027'],
  ['2027-01-11', null, 'desde el 11 ene de 2027'],
  ['2027-01-11', '2027-06-30', 'del 11 ene al 30 jun de 2027'],
  ['2026-12-28', '2027-06-30', 'del 28 dic de 2026 al 30 jun de 2027'],
])('describe la duración de %s a %s', (start, end, text) => {
  expect(describeDuration(start, end, TODAY)).toBe(text);
});
