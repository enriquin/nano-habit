import { addDays } from '@/domain/day';
import { indexMarks, isPaused, recoverableOn } from '@/domain/habit';
import { habitStreak, NO_STREAK } from '@/domain/streaks';

import { openTestRepository } from '../helpers/database';
import { draft } from '../helpers/habits';

/** Generador determinista (mulberry32) para que un fallo se pueda reproducir. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const START = '2026-09-01';

it.each(Array.from({ length: 12 }, (_, seed) => seed))('las rachas en SQL coinciden con el dominio (semilla %i)', async (seed) => {
  const next = random(seed);
  const { repository } = await openTestRepository();
  const ids = [
    draft({ scheduleType: 'daily' }),
    draft({ scheduleType: 'days', scheduleDays: [1, 3, 5] }),
    draft({ scheduleType: 'days', scheduleDays: [0, 6] }),
    draft({ scheduleType: 'weekly', timesPerPeriod: 1 }),
    draft({ scheduleType: 'weekly', timesPerPeriod: 3 }),
    draft({ scheduleType: 'weekly', timesPerPeriod: 6 }),
    draft({ scheduleType: 'monthly', timesPerPeriod: 1 }),
    draft({ scheduleType: 'monthly', timesPerPeriod: 20 }),
  ].map((habitDraft) => repository.createHabit(habitDraft, START));
  repository.updateSettings({ firstWeekday: Math.floor(next() * 7) });
  // La mitad pasa una temporada archivada, a veces corta y a veces de más de un mes.
  for (const id of ids.filter((_, i) => i % 2 === seed % 2)) {
    const from = Math.floor(next() * 90);
    repository.archiveHabit(id, addDays(START, from));
    repository.restoreHabit(id, addDays(START, from + 1 + Math.floor(next() * 50)));
  }

  // Algunos terminan a mitad, y siguen teniendo alguna marca suelta después.
  for (const id of ids.filter((_, i) => i % 3 === seed % 3)) repository.extendHabit(id, addDays(START, 60 + Math.floor(next() * 60)), START);

  const density = 0.5 + next() * 0.45;
  let recovered = 0;
  // Cruza el cambio de hora de octubre y el fin de año.
  for (let i = 0; i < 130; i++) {
    const day = addDays(START, i);
    for (const id of ids) {
      const habit = repository.habit(id)!;
      if (next() >= (isPaused(habit, day) ? 0.1 : density)) continue;
      // En los días que no tocan recupera, si hay algún fallo.
      const covers = recoverableOn(habit, repository.marks(), day, repository.settings().firstWeekday);
      if (covers) recovered += 1;
      repository.toggleMark(id, day, covers);
    }
  }

  expect(recovered).toBeGreaterThan(0);

  const { firstWeekday } = repository.settings();
  const { entries } = repository.exportData();
  // También con marcas posteriores a `today`, como si se hubiera atrasado el reloj.
  for (const offset of [0, 29, 30, 40, 97, 121, 122, 128, 129, 130, 131, 140]) {
    const today = addDays(START, offset);
    const streaks = repository.streaks(today);
    for (const habit of repository.activeHabits()) {
      const past = indexMarks(entries.filter(({ habitId, day }) => habitId === habit.id && day <= today));
      expect({ today, id: habit.id, ...(streaks.get(habit.id) ?? NO_STREAK) }).toEqual({
        today,
        id: habit.id,
        ...habitStreak(habit, past, today, firstWeekday),
      });
    }
  }
});

it('sin marcas no hay rachas', async () => {
  const { repository } = await openTestRepository();
  repository.createHabit(draft(), START);
  expect(repository.streaks(START)).toEqual(new Map());
});
