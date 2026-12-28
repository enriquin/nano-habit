import { describeStreak, habitStreak, overallStreak } from '@/domain/streaks';

import { habit, marksOf } from '../helpers/habits';

// Jueves; la semana (lunes primero) empieza el 21.
const TODAY = '2026-12-24';
const streak = (h: ReturnType<typeof habit>, days: string[], today = TODAY) => habitStreak(h, marksOf({ 1: days }), today, 1);

describe('hábito diario', () => {
  const daily = habit();

  it.each([
    ['sin marcas', [], 0, 0],
    ['solo hoy', ['2026-12-24'], 1, 1],
    ['hoy pendiente no rompe', ['2026-12-22', '2026-12-23'], 2, 2],
    ['hoy marcado suma', ['2026-12-22', '2026-12-23', '2026-12-24'], 3, 3],
    ['ayer sin marcar rompe', ['2026-12-20', '2026-12-21', '2026-12-22'], 0, 3],
    ['un hueco separa rachas', ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-23', '2026-12-24'], 2, 3],
  ])('%s', (_, days, current, best) => {
    expect(streak(daily, days)).toEqual({ current, best });
  });

  it('cruza el fin de año', () => {
    expect(streak(daily, ['2026-12-30', '2026-12-31', '2027-01-01'], '2027-01-01').current).toBe(3);
  });
});

describe('días concretos (L, X, V)', () => {
  const lxv = habit({ scheduleType: 'days', scheduleDays: [1, 3, 5] });

  it('los días que no tocan no rompen la racha', () => {
    expect(streak(lxv, ['2026-12-18', '2026-12-21', '2026-12-23'])).toEqual({ current: 3, best: 3 });
  });

  it('marcar un día que no toca no suma', () => {
    expect(streak(lxv, ['2026-12-21', '2026-12-22', '2026-12-23']).current).toBe(2);
  });

  it('fallar un día previsto la rompe', () => {
    expect(streak(lxv, ['2026-12-16', '2026-12-18', '2026-12-23'])).toEqual({ current: 1, best: 2 });
  });
});

describe('semanal (2 veces)', () => {
  const weekly = habit({ scheduleType: 'weekly', timesPerPeriod: 2 });

  it('cuenta semanas completas y no rompe por la semana en curso', () => {
    const days = ['2026-12-07', '2026-12-09', '2026-12-14', '2026-12-20'];
    expect(streak(weekly, days)).toEqual({ current: 2, best: 2 });
    expect(streak(weekly, [...days, '2026-12-21', '2026-12-22'])).toEqual({ current: 3, best: 3 });
  });

  it('una semana que se queda corta la rompe', () => {
    expect(streak(weekly, ['2026-12-07', '2026-12-09', '2026-12-14'])).toEqual({ current: 0, best: 1 });
  });

  it('depende del primer día de la semana', () => {
    // El domingo 20 cae en la semana del 14 o en la del 20.
    const marks = marksOf({ 1: ['2026-12-14', '2026-12-20'] });
    expect(habitStreak(weekly, marks, TODAY, 1).current).toBe(1);
    expect(habitStreak(weekly, marks, TODAY, 0).current).toBe(0);
  });
});

describe('mensual (2 veces)', () => {
  const monthly = habit({ scheduleType: 'monthly', timesPerPeriod: 2 });

  it('cuenta meses que llegan al mínimo y no rompe por el mes en curso', () => {
    const days = ['2026-10-01', '2026-10-31', '2026-11-05', '2026-11-06', '2026-11-30'];
    expect(streak(monthly, days)).toEqual({ current: 2, best: 2 });
    expect(streak(monthly, [...days, '2026-12-01', '2026-12-24'])).toEqual({ current: 3, best: 3 });
  });

  it('un mes que se queda corto la rompe', () => {
    expect(streak(monthly, ['2026-09-01', '2026-09-02', '2026-10-31', '2026-11-01', '2026-11-02'])).toEqual({ current: 1, best: 1 });
  });

  it('cruza el fin de año y febrero', () => {
    const days = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-31', '2027-02-27', '2027-02-28'];
    expect(streak(monthly, days, '2027-03-01')).toEqual({ current: 3, best: 3 });
  });
});

describe('racha general', () => {
  it('vale cualquier hábito', () => {
    const habits = [habit({ id: 1 }), habit({ id: 2 })];
    const marks = marksOf({ 1: ['2026-12-22'], 2: ['2026-12-23', '2026-12-24'] });
    expect(overallStreak(habits, marks, TODAY, 1)).toEqual({ current: 3, best: 3 });
  });

  it('un día en que no tocaba nada es neutro', () => {
    const lxv = [habit({ scheduleType: 'days', scheduleDays: [1, 3, 5] })];
    expect(overallStreak(lxv, marksOf({ 1: ['2026-12-21', '2026-12-23'] }), TODAY, 1).current).toBe(2);
    expect(overallStreak(lxv, marksOf({ 1: ['2026-12-18', '2026-12-23'] }), TODAY, 1).current).toBe(1);
  });

  it('con un hábito semanal solo rompe cuando la semana ya no se puede cumplir', () => {
    const marks = marksOf({ 1: ['2026-12-21'] });
    const times = (timesPerPeriod: number) => [habit({ scheduleType: 'weekly', timesPerPeriod })];
    // El jueves quedan cuatro días: con la marca del lunes se llega a 5, pero no a 6.
    expect(overallStreak(times(5), marks, TODAY, 1).current).toBe(1);
    expect(overallStreak(times(6), marks, TODAY, 1).current).toBe(0);
  });

  it('un hábito mensual sin cumplir no la rompe mientras quepa en el mes', () => {
    const habits = [habit({ id: 1, scheduleType: 'monthly', timesPerPeriod: 1, createdAt: '2026-11-01' })];
    expect(overallStreak(habits, marksOf({ 1: ['2026-12-01', '2026-12-20'] }), TODAY, 1).current).toBe(2);
    // Noviembre se quedó en 1 de 2: sus días vacíos sí la rompen.
    const twice = [{ ...habits[0], timesPerPeriod: 2 }];
    expect(overallStreak(twice, marksOf({ 1: ['2026-11-10', '2026-12-20'] }), TODAY, 1).current).toBe(1);
  });

  it('una marca suelta anterior al primer hábito no alarga la racha ni la rompe', () => {
    const habits = [habit({ createdAt: '2026-12-22' })];
    const recent = ['2026-12-22', '2026-12-23', '2026-12-24'];
    expect(overallStreak(habits, marksOf({ 1: ['2026-12-17', ...recent] }), TODAY, 1).current).toBe(3);
    expect(overallStreak(habits, marksOf({ 1: ['2026-12-21', ...recent] }), TODAY, 1).current).toBe(4);
  });

  it('añadir marcas antiguas a un hábito nuevo no rompe la racha de los demás', () => {
    const habits = [
      habit({ id: 1, createdAt: '2026-12-01', scheduleType: 'days', scheduleDays: [1, 3, 5] }),
      habit({ id: 2, createdAt: '2026-12-24' }),
    ];
    const lxv = ['2026-12-16', '2026-12-18', '2026-12-21', '2026-12-23'];
    expect(overallStreak(habits, marksOf({ 1: lxv }), TODAY, 1).current).toBe(4);
    expect(overallStreak(habits, marksOf({ 1: lxv, 2: ['2026-12-17'] }), TODAY, 1).current).toBe(5);
  });

  it('archivar un hábito conserva su histórico y deja de exigirlo', () => {
    const archived = [habit({ archivedAt: '2026-12-23' })];
    expect(overallStreak(archived, marksOf({ 1: ['2026-12-21', '2026-12-22'] }), TODAY, 1).current).toBe(2);
  });
});

it('se describe en singular y plural', () => {
  expect(describeStreak({ current: 1, best: 1 }, 'daily')).toBe('Llevas 1 día en racha');
  expect(describeStreak({ current: 0, best: 0 }, 'days')).toBe('Aún sin racha');
  expect(describeStreak({ current: 0, best: 1 }, 'weekly')).toBe('Sin racha ahora');
  expect(describeStreak({ current: 1, best: 1 }, 'weekly')).toBe('Llevas 1 semana en racha');
  expect(describeStreak({ current: 1, best: 1 }, 'monthly')).toBe('Llevas 1 mes en racha');
  expect(describeStreak({ current: 2, best: 2 }, 'monthly')).toBe('Llevas 2 meses en racha');
});
