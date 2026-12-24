import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { defaultSettings } from '@/domain/settings';

import { openTestRepository } from '../helpers/database';
import { draft } from '../helpers/habits';

const TODAY = '2026-12-24';

it('crea hábitos en orden y conserva su frecuencia', async () => {
  const { repository } = await openTestRepository();
  repository.createHabit(draft({ name: '  Leer ' }), TODAY);
  repository.createHabit(draft({ name: 'Correr', scheduleType: 'days', scheduleDays: [5, 1, 0] }), TODAY);

  expect(repository.activeHabits()).toMatchObject([
    { name: 'Leer', sortOrder: 1, createdAt: TODAY, archivedAt: null },
    { name: 'Correr', sortOrder: 2, scheduleDays: [0, 1, 5] },
  ]);
});

it('marca y desmarca sin duplicar entradas', async () => {
  const { repository, client } = await openTestRepository();
  const id = repository.createHabit(draft(), TODAY);

  expect(repository.toggleMark(id, TODAY)).toBe(true);
  expect(repository.marks().get(id)).toEqual(new Set([TODAY]));
  expect(() => client.prepare('INSERT INTO entry (habit_id, day) VALUES (?, ?)').run(id, TODAY)).toThrow(/UNIQUE/);
  expect(repository.toggleMark(id, TODAY)).toBe(false);
  expect(repository.marks().size).toBe(0);
});

it('no admite marcas de un hábito inexistente', async () => {
  const { repository } = await openTestRepository();
  expect(() => repository.toggleMark(99, TODAY)).toThrow();
});

it('archivar conserva el histórico y restaurar lo recupera', async () => {
  const { repository } = await openTestRepository();
  const id = repository.createHabit(draft(), TODAY);
  repository.toggleMark(id, TODAY);

  repository.archiveHabit(id, TODAY);
  expect(repository.activeHabits()).toEqual([]);
  expect(repository.archivedHabits()).toMatchObject([{ id, archivedAt: TODAY }]);
  expect(repository.marks().get(id)?.size).toBe(1);

  repository.restoreHabit(id);
  expect(repository.activeHabits()).toMatchObject([{ id, archivedAt: null }]);
});

it('guarda los ajustes por separado y tolera valores corruptos', async () => {
  const { repository, client } = await openTestRepository();
  expect(repository.settings()).toEqual(defaultSettings);
  repository.updateSettings({ theme: 'dark', firstWeekday: 0 });
  repository.updateSettings({ theme: 'light' });
  client.prepare("INSERT INTO setting VALUES ('nightTime', '{roto')").run();
  expect(repository.settings()).toEqual({ ...defaultSettings, theme: 'light', firstWeekday: 0 });
});

it('avisa a los suscriptores en cada escritura', async () => {
  const { repository } = await openTestRepository();
  const listener = jest.fn();
  const unsubscribe = repository.subscribe(listener);
  const id = repository.createHabit(draft(), TODAY);
  repository.toggleMark(id, TODAY);
  expect(listener).toHaveBeenCalledTimes(2);
  unsubscribe();
  repository.toggleMark(id, TODAY);
  expect(listener).toHaveBeenCalledTimes(2);
});

it('persiste al cerrar y volver a abrir, sin repetir migraciones', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'nano-habit-'));
  try {
    const file = join(directory, 'test.db');
    const first = await openTestRepository(file);
    const id = first.repository.createHabit(draft(), TODAY);
    first.repository.toggleMark(id, TODAY);
    first.client.close();

    const second = await openTestRepository(file);
    expect(second.repository.activeHabits()).toMatchObject([{ id, name: 'Lectura' }]);
    expect(second.repository.marks().get(id)).toEqual(new Set([TODAY]));
    second.client.close();
  } finally {
    rmSync(directory, { recursive: true });
  }
});
