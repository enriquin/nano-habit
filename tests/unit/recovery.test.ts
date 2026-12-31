import { indexMarks, isPending, progressOn, recoverableOn, type Mark } from '@/domain/habit';
import { planReminders } from '@/domain/reminders';
import { defaultSettings } from '@/domain/settings';
import { compliance, describeHabitStreak, heatmap, historyGrid } from '@/domain/stats';
import { habitStreak, overallStreak } from '@/domain/streaks';

import { habit } from '../helpers/habits';

// Lunes, martes y jueves. La semana empieza el lunes 21 y hoy es miércoles 23.
const TODAY = '2026-12-23';
const lmj = habit({ scheduleType: 'days', scheduleDays: [1, 2, 4], createdAt: '2026-12-14' });
const marks = (...days: (string | [string, string])[]) =>
  indexMarks(days.map((item): Mark => (typeof item === 'string' ? { habitId: 1, day: item } : { habitId: 1, day: item[0], covers: item[1] })));
const WEEK_BEFORE = ['2026-12-14', '2026-12-15', '2026-12-17'];
const missed = marks(...WEEK_BEFORE, '2026-12-21');
const recovered = marks(...WEEK_BEFORE, '2026-12-21', [TODAY, '2026-12-22']);

describe('qué se puede recuperar', () => {
  it('un fallo de la semana, en un día posterior que no toca', () => {
    expect(recoverableOn(lmj, missed, TODAY, 1)).toBe('2026-12-22');
    expect(recoverableOn(lmj, missed, '2026-12-27', 1)).toBe('2026-12-22');
    // Ni en un día que toca, ni antes del fallo, ni si ya está marcado o recuperado.
    expect(recoverableOn(lmj, missed, '2026-12-24', 1)).toBeNull();
    expect(recoverableOn(lmj, marks(...WEEK_BEFORE), '2026-12-20', 1)).toBeNull();
    expect(recoverableOn(lmj, recovered, TODAY, 1)).toBeNull();
    expect(recoverableOn(lmj, recovered, '2026-12-25', 1)).toBe('2026-12-24');
  });

  it('también el primer día de la semana siguiente, y no más tarde', () => {
    const mj = habit({ scheduleType: 'days', scheduleDays: [2, 0] });
    const days = marks('2026-12-15');
    expect(recoverableOn(mj, days, '2026-12-21', 1)).toBe('2026-12-20');
    expect(recoverableOn(mj, marks('2026-12-15', '2026-12-22'), '2026-12-23', 1)).toBeNull();
    // Si la semana empieza en domingo, el 20 ya es de la semana en curso.
    expect(recoverableOn(mj, marks('2026-12-15', '2026-12-22'), '2026-12-23', 0)).toBe('2026-12-20');
  });

  it('primero el más antiguo, y cada marca uno solo', () => {
    expect(recoverableOn(lmj, marks(...WEEK_BEFORE), TODAY, 1)).toBe('2026-12-21');
    expect(recoverableOn(lmj, marks(...WEEK_BEFORE, [TODAY, '2026-12-21']), '2026-12-25', 1)).toBe('2026-12-22');
  });

  it('no son fallos los días anteriores a crearlo ni los que pasó archivado', () => {
    expect(recoverableOn({ ...lmj, createdAt: TODAY }, marks(), TODAY, 1)).toBeNull();
    expect(recoverableOn({ ...lmj, pauses: [{ from: '2026-12-21', to: TODAY }] }, marks(), TODAY, 1)).toBeNull();
    expect(recoverableOn(habit(), marks(), TODAY, 1)).toBeNull();
    expect(recoverableOn(habit({ scheduleType: 'weekly' }), marks(), TODAY, 1)).toBeNull();
  });

  it('nada si el hábito no lo permite, pero lo ya recuperado sigue contando', () => {
    const strict = { ...lmj, recoverable: false };
    expect(recoverableOn(strict, missed, TODAY, 1)).toBeNull();
    expect(describeHabitStreak(strict, missed, habitStreak(strict, missed, TODAY, 1), TODAY, 1)).not.toMatch(/recuperar/);
    expect(habitStreak(strict, recovered, TODAY, 1)).toEqual(habitStreak(lmj, recovered, TODAY, 1));
    expect(compliance(strict, recovered, TODAY, 1, 1)).toEqual(compliance(lmj, recovered, TODAY, 1, 1));
  });
});

describe('lo recuperado', () => {
  it('cuenta para la racha y el cumplimiento, sin sumar de más', () => {
    expect(habitStreak(lmj, missed, TODAY, 1)).toEqual({ current: 0, best: 4 });
    expect(habitStreak(lmj, recovered, TODAY, 1)).toEqual({ current: 5, best: 5 });
    expect(compliance(lmj, missed, TODAY, 1, 1)).toEqual({ done: 1, expected: 2 });
    expect(compliance(lmj, recovered, TODAY, 1, 1)).toEqual({ done: 2, expected: 2 });
    // La general cuenta días con marcas: el martes no tiene, pero ya no la rompe.
    expect(overallStreak([lmj], missed, TODAY, 1).current).toBe(0);
    expect(overallStreak([lmj], recovered, TODAY, 1).current).toBe(5);
  });

  it('vale aunque sea la primera marca del hábito', () => {
    const created = { ...lmj, createdAt: '2026-12-22' };
    expect(habitStreak(created, marks([TODAY, '2026-12-22']), TODAY, 1)).toEqual({ current: 1, best: 1 });
  });

  it('deja de estar pendiente, y los avisos no lo dan por fallado', () => {
    expect(isPending(lmj, missed, '2026-12-22', 1)).toBe(true);
    expect(progressOn([lmj], recovered, '2026-12-22', 1)).toEqual({ done: 1, total: 1, pending: [] });
    const morning = (days: typeof marks extends (...args: never) => infer R ? R : never) =>
      planReminders({ settings: { ...defaultSettings, morningEnabled: true }, habits: [lmj], marks: days, now: new Date(2026, 11, 24, 8) }, 60)
        .filter(({ kind, at }) => kind === 'morning' && at < new Date(2026, 11, 25))
        .map(({ title }) => title);
    expect(morning(missed)).toEqual(['La última vez se te pasó Lectura']);
    expect(morning(recovered)).toEqual([]);
  });

  it('la tabla distingue el día fallado del día en que se hizo', () => {
    const rows = historyGrid([lmj], recovered, TODAY).flat();
    expect(rows.slice(0, 3)).toEqual([
      { day: TODAY, cells: ['done'] },
      { day: '2026-12-22', cells: ['recovered'] },
      { day: '2026-12-21', cells: ['done'] },
    ]);
    const levels = heatmap([lmj], recovered, TODAY, 1, 1).map(({ level }) => level);
    expect(levels.slice(0, 3)).toEqual([3, 0, 3]);
  });

  it('si el hábito pasa a ser semanal, solo cuentan sus marcas', () => {
    const weekly = { ...lmj, scheduleType: 'weekly' as const, timesPerPeriod: 3 };
    expect(progressOn([weekly], recovered, '2026-12-22', 1).done).toBe(0);
  });

  it('si el día de la marca pasa a tocar, no cuenta dos veces', () => {
    const withWednesday = { ...lmj, scheduleDays: [1, 2, 3, 4], createdAt: '2026-12-21' };
    for (const changed of [withWednesday, { ...withWednesday, scheduleType: 'daily' as const }]) {
      expect(compliance(changed, recovered, TODAY, 1, 1)).toEqual({ done: 2, expected: 3 });
      expect(habitStreak(changed, recovered, TODAY, 1).current).toBe(1);
    }
  });
});

it('ofrece recuperar aunque la racha siga por otro día', () => {
  const days = marks(...WEEK_BEFORE, '2026-12-22');
  expect(describeHabitStreak(lmj, days, habitStreak(lmj, days, TODAY, 1), TODAY, 1)).toBe('Llevas 1 día en racha. Puedes recuperar el lunes hoy');
});
