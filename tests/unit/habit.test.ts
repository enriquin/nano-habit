import {
  activeDays, describeSchedule, isPending, isScheduled, isValidName, isValidSchedule, progressOn, startOf,
} from '@/domain/habit';
import { defaultSettings, parseSettings } from '@/domain/settings';

import { draft, habit, marksOf } from '../helpers/habits';

const MONDAY = 1;
const none = marksOf({});
// Semana del lunes 21 al domingo 27 de diciembre de 2026.

describe('frecuencia', () => {
  it('los días concretos solo admiten los elegidos', () => {
    const lxv = habit({ scheduleType: 'days', scheduleDays: [1, 3, 5] });
    expect(isScheduled(lxv, '2026-12-21')).toBe(true);
    expect(isScheduled(lxv, '2026-12-22')).toBe(false);
    expect(isPending(lxv, none, '2026-12-22', MONDAY)).toBe(false);
  });

  it('un hábito semanal deja de estar pendiente al completar la semana', () => {
    const weekly = habit({ scheduleType: 'weekly', timesPerPeriod: 2 });
    const one = marksOf({ 1: ['2026-12-21'] });
    const two = marksOf({ 1: ['2026-12-21', '2026-12-22'] });
    expect(isPending(weekly, one, '2026-12-24', MONDAY)).toBe(true);
    expect(isPending(weekly, two, '2026-12-24', MONDAY)).toBe(false);
    expect(isPending(weekly, two, '2026-12-28', MONDAY)).toBe(true);
  });

  it('un hábito mensual solo se pide cuando se acerca el fin de mes', () => {
    const monthly = (timesPerPeriod: number) => habit({ scheduleType: 'monthly', timesPerPeriod });
    expect(isPending(monthly(1), none, '2026-12-24', MONDAY)).toBe(false);
    expect(isPending(monthly(1), none, '2026-12-25', MONDAY)).toBe(true);
    // Cuantas más veces falten, antes se pide.
    expect(isPending(monthly(4), none, '2026-12-22', MONDAY)).toBe(true);
    const done = marksOf({ 1: ['2026-12-03'] });
    expect(isPending(monthly(1), done, '2026-12-31', MONDAY)).toBe(false);
    expect(isPending(monthly(1), done, '2027-01-31', MONDAY)).toBe(true);
  });

  it('no pide nada antes de crearlo ni desde que se archiva', () => {
    const h = habit({ createdAt: '2026-12-22', archivedAt: '2026-12-24' });
    const pending = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'].map((d) => isPending(h, none, d, MONDAY));
    expect(pending).toEqual([false, true, true, false]);
  });

  it('de los días anteriores a su creación solo cuentan los marcados', () => {
    const isActive = activeDays(habit({ createdAt: '2026-12-22' }), marksOf({ 1: ['2026-12-20'] }));
    expect(['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'].map(isActive)).toEqual([false, true, false, true]);
  });

  it('los días que pasó archivado no se piden, pero si se marcan cuentan', () => {
    const h = habit({ pauses: [{ from: '2026-12-20', to: '2026-12-23' }] });
    const marks = marksOf({ 1: ['2026-12-21'] });
    const isActive = activeDays(h, marks);
    expect(['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'].map(isActive)).toEqual([true, false, true, false, true]);
    expect(isPending(h, marks, '2026-12-22', MONDAY)).toBe(false);
    expect(isPending(h, marks, '2026-12-23', MONDAY)).toBe(true);
  });

  it('empieza antes si se marcaron días anteriores a su creación', () => {
    const h = habit({ createdAt: '2026-12-22' });
    expect(startOf(h, marksOf({ 1: ['2026-12-20', '2026-12-23'] }))).toBe('2026-12-20');
  });
});

it('el progreso cuenta lo hecho y lo pendiente, no lo que hoy no toca', () => {
  const habits = [
    habit({ id: 1 }),
    habit({ id: 2 }),
    habit({ id: 3, scheduleType: 'days', scheduleDays: [1] }),
  ];
  const progress = progressOn(habits, marksOf({ 1: ['2026-12-24'] }), '2026-12-24', MONDAY);
  expect(progress).toMatchObject({ done: 1, total: 2, pending: [{ id: 2 }] });
});

it('describe la frecuencia en el orden de la semana', () => {
  expect(describeSchedule(draft(), 1)).toBe('todos los días');
  expect(describeSchedule(draft({ scheduleType: 'days', scheduleDays: [5, 0, 1] }), 1)).toBe('L, V, D');
  expect(describeSchedule(draft({ scheduleType: 'days', scheduleDays: [5, 0, 1] }), 0)).toBe('D, L, V');
  expect(describeSchedule(draft({ scheduleType: 'days', scheduleDays: [6] }), 1)).toBe('los sábados');
  expect(describeSchedule(draft({ scheduleType: 'days', scheduleDays: [1] }), 1)).toBe('los lunes');
  expect(describeSchedule(draft({ scheduleType: 'weekly', timesPerPeriod: 1 }), 1)).toBe('al menos 1 vez por semana');
  expect(describeSchedule(draft({ scheduleType: 'monthly', timesPerPeriod: 2 }), 1)).toBe('al menos 2 veces al mes');
});

it('valida nombre y frecuencia', () => {
  expect(isValidName('  ')).toBe(false);
  expect(isValidName('Leer')).toBe(true);
  expect(isValidName('x'.repeat(41))).toBe(false);
  expect(isValidSchedule(draft({ scheduleType: 'days', scheduleDays: [] }))).toBe(false);
  expect(isValidSchedule(draft({ scheduleType: 'weekly', timesPerPeriod: 7 }))).toBe(false);
  expect(isValidSchedule(draft({ scheduleType: 'weekly', timesPerPeriod: 6 }))).toBe(true);
  expect(isValidSchedule(draft({ scheduleType: 'monthly', timesPerPeriod: 20 }))).toBe(true);
  expect(isValidSchedule(draft({ scheduleType: 'monthly', timesPerPeriod: 21 }))).toBe(false);
  expect(isValidSchedule(draft({ scheduleType: 'monthly', timesPerPeriod: 0 }))).toBe(false);
});

it('los ajustes ignoran valores no válidos y claves desconocidas', () => {
  expect(parseSettings({ theme: 'dark', nightTime: '25:00', morningEnabled: 'no', toString: 1, otro: 1 })).toEqual({
    ...defaultSettings,
    theme: 'dark',
  });
});
