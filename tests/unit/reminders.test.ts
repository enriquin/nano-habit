import { toDay } from '@/domain/day';
import type { Habit, Marks } from '@/domain/habit';
import { describeTonight, planReminders, REMINDER_DAYS } from '@/domain/reminders';
import { defaultSettings, type Settings } from '@/domain/settings';

import { habit, marksOf } from '../helpers/habits';

const at = (hours: number, minutes = 0) => new Date(2026, 11, 24, hours, minutes); // jueves 24
const none = marksOf({});

function plan(options: { habits?: Habit[]; marks?: Marks; now?: Date; settings?: Partial<Settings> } = {}) {
  const { habits = [habit({ createdAt: '2026-12-24' })], marks = none, now = at(12), settings } = options;
  return planReminders({ habits, marks, now, settings: { ...defaultSettings, ...settings } }).map(
    ({ at: date, title }) => `${toDay(date).slice(5)} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')} ${title}`,
  );
}

it('hoy por la noche, y desde mañana cuenta los días sin marcar', () => {
  expect(plan().slice(0, 5)).toEqual([
    '12-24 22:00 Hoy te falta marcar',
    '12-25 09:00 Llevas 1 día sin marcar',
    '12-25 22:00 Hoy te falta marcar',
    '12-26 09:00 Llevas 2 días sin marcar',
    '12-26 22:00 Hoy te falta marcar',
  ]);
});

it('al marcar hoy desaparece el de las 22:00 y la cuenta empieza un día después', () => {
  expect(plan({ marks: marksOf({ 1: ['2026-12-24'] }) }).slice(0, 2)).toEqual([
    '12-25 22:00 Hoy te falta marcar',
    '12-26 09:00 Llevas 1 día sin marcar',
  ]);
});

it('basta con marcar un hábito de varios', () => {
  const habits = [habit({ id: 1 }), habit({ id: 2 })];
  expect(plan({ habits, marks: marksOf({ 2: ['2026-12-24'] }) })[0]).toBe('12-25 22:00 Hoy te falta marcar');
});

it('no programa nada en el pasado', () => {
  const habits = [habit({ createdAt: '2026-12-20' })];
  expect(plan({ habits, now: at(8, 59) })[0]).toBe('12-24 09:00 Llevas 4 días sin marcar');
  expect(plan({ habits, now: at(9) })[0]).toBe('12-24 22:00 Hoy te falta marcar');
  expect(plan({ habits, now: at(22) })[0]).toBe('12-25 09:00 Llevas 5 días sin marcar');
  expect(plan({ habits, now: at(23, 30) })[0]).toBe('12-25 09:00 Llevas 5 días sin marcar');
});

it('cuenta desde la última marca, aunque sea de un hábito archivado', () => {
  const habits = [habit({ id: 1, createdAt: '2026-12-01' }), habit({ id: 2, archivedAt: '2026-12-23' })];
  expect(plan({ habits, marks: marksOf({ 2: ['2026-12-22'] }), now: at(8) })[0]).toBe('12-24 09:00 Llevas 1 día sin marcar');
});

it('los días en que no toca nada ni avisan ni cuentan', () => {
  const habits = [habit({ createdAt: '2026-12-23', scheduleType: 'days', scheduleDays: [1, 3, 5] })];
  expect(plan({ habits }).slice(0, 5)).toEqual([
    '12-25 09:00 Llevas 1 día sin marcar',
    '12-25 22:00 Hoy te falta marcar',
    '12-26 09:00 Llevas 2 días sin marcar',
    '12-27 09:00 Llevas 2 días sin marcar',
    '12-28 09:00 Llevas 2 días sin marcar',
  ]);
});

it('un hábito semanal ya cumplido no avisa hasta la semana siguiente', () => {
  const habits = [habit({ scheduleType: 'weekly', timesPerPeriod: 2 })];
  expect(plan({ habits, marks: marksOf({ 1: ['2026-12-21', '2026-12-22'] }) })[0]).toBe('12-28 22:00 Hoy te falta marcar');
});

it('un hábito mensual no da avisos hasta que se acerca el fin de mes', () => {
  const habits = [habit({ scheduleType: 'monthly', timesPerPeriod: 1 })];
  expect(plan({ habits })[0]).toBe('12-25 22:00 Hoy te falta marcar');
  expect(plan({ habits, now: new Date(2026, 11, 5) })).toEqual([]);
  expect(plan({ habits, marks: marksOf({ 1: ['2026-12-10'] }) })).toEqual([]);
});

it('respeta los ajustes', () => {
  expect(plan({ settings: { nightEnabled: false } }).every((line) => line.includes('Llevas'))).toBe(true);
  expect(plan({ settings: { morningEnabled: false } }).every((line) => line.includes('falta'))).toBe(true);
  expect(plan({ settings: { nightEnabled: false, morningEnabled: false } })).toEqual([]);
  expect(plan({ settings: { nightTime: '20:30' } })[0]).toBe('12-24 20:30 Hoy te falta marcar');
});

it('sin hábitos activos no avisa', () => {
  expect(plan({ habits: [] })).toEqual([]);
  expect(plan({ habits: [habit({ archivedAt: '2026-12-20' })] })).toEqual([]);
});

it('mantiene la hora local cuando cambia la hora', () => {
  expect(new Date(2026, 2, 28).getTimezoneOffset()).not.toBe(new Date(2026, 2, 30).getTimezoneOffset());
  const lines = plan({ habits: [habit({ createdAt: '2026-03-01' })], now: new Date(2026, 2, 27, 0) });
  expect(lines.slice(0, 8).map((line) => line.slice(0, 11))).toEqual([
    '03-27 09:00', '03-27 22:00', '03-28 09:00', '03-28 22:00', '03-29 09:00', '03-29 22:00', '03-30 09:00', '03-30 22:00',
  ]);
});

it('nunca supera los 28 avisos', () => {
  const habits = [habit({ createdAt: '2026-01-01' })];
  expect(plan({ habits, now: at(0) })).toHaveLength(REMINDER_DAYS * 2);
});

describe('tarjeta de Hoy', () => {
  const tonight = (options: { marks?: Marks; now?: Date; settings?: Partial<Settings>; allowed?: boolean; exact?: boolean; habits?: Habit[] } = {}) =>
    describeTonight({
      habits: options.habits ?? [habit({ id: 1, name: 'Leer' }), habit({ id: 2, name: 'Correr' })],
      marks: options.marks ?? none,
      now: options.now ?? at(12),
      settings: { ...defaultSettings, ...options.settings },
      allowed: options.allowed ?? true,
      exact: options.exact ?? true,
    });

  it('dice lo que falta y si habrá aviso', () => {
    expect(tonight()).toEqual({ title: 'Te falta: Leer, Correr', detail: 'Si no marcas nada, te aviso a las 22:00' });
    expect(tonight({ marks: marksOf({ 1: ['2026-12-24'] }) })).toEqual({
      title: 'Te falta: Correr',
      detail: 'Ya has marcado algo, así que hoy no te aviso',
    });
    expect(tonight({ marks: marksOf({ 1: ['2026-12-24'], 2: ['2026-12-24'] }) })?.title).toBe('Día completo');
  });

  it('no promete un aviso que no va a llegar', () => {
    expect(tonight({ exact: false })?.detail).toMatch(/hacia las 22:00/);
    expect(tonight({ settings: { nightEnabled: false } })?.detail).toMatch(/desactivado/);
    expect(tonight({ allowed: false })?.detail).toMatch(/Permite las notificaciones/);
    expect(tonight({ now: at(22, 1) })?.detail).toMatch(/antes de medianoche/);
  });

  it('calla si hoy no toca nada', () => {
    expect(tonight({ habits: [habit({ scheduleType: 'days', scheduleDays: [1] })] })).toBeNull();
  });
});
