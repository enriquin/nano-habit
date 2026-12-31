import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { moveItem } from '@/domain/groups';
import { defaultSettings } from '@/domain/settings';
import { compliance } from '@/domain/stats';
import { overallStreak } from '@/domain/streaks';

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

  // El mismo día no ha habido pausa; después, sí.
  repository.restoreHabit(id, TODAY);
  expect(repository.activeHabits()).toMatchObject([{ id, archivedAt: null, pauses: [] }]);
  repository.archiveHabit(id, TODAY);
  repository.restoreHabit(id, '2027-01-10');
  expect(repository.habit(id)).toMatchObject({ archivedAt: null, pauses: [{ from: TODAY, to: '2027-01-10' }] });
});

it('restaurar no rompe la racha ni baja el cumplimiento', async () => {
  const { repository } = await openTestRepository();
  const id = repository.createHabit(draft(), '2026-12-01');
  for (const day of ['2026-12-01', '2026-12-02', '2026-12-20', '2026-12-21']) repository.toggleMark(id, day);
  repository.archiveHabit(id, '2026-12-03');
  repository.restoreHabit(id, '2026-12-20');

  const today = '2026-12-21';
  const habits = repository.allHabits();
  expect(repository.streaks(today).get(id)).toEqual({ current: 4, best: 4 });
  expect(overallStreak(habits, repository.marks(), today, 1)).toEqual({ current: 4, best: 4 });
  expect(compliance(habits[0], repository.marks(), today, 1, 16)).toEqual({ done: 4, expected: 4 });
});

it('ordena los activos y deja en su sitio los archivados', async () => {
  const { repository } = await openTestRepository();
  const [a, b, c, d] = ['A', 'B', 'C', 'D'].map((name) => repository.createHabit(draft({ name }), TODAY));
  repository.archiveHabit(b, TODAY);
  const names = () => repository.allHabits().map(({ name }) => name).join('');

  repository.arrange(moveItem(repository.layout(), 'habit', c, 'up'));
  expect(names()).toBe('CBAD');
  repository.arrange(moveItem(repository.layout(), 'habit', a, 'last'));
  expect(names()).toBe('CBDA');
  expect(repository.activeHabits().map(({ id }) => id)).toEqual([c, d, a]);
});

it('los grupos conservan hábitos, marcas y sitio, y los archivados vuelven al suyo', async () => {
  const { repository } = await openTestRepository();
  const [a, b, c, d] = ['A', 'B', 'C', 'D'].map((name) => repository.createHabit(draft({ name }), TODAY));
  repository.toggleMark(c, TODAY);
  const group = repository.createGroup({ name: ' Medicamentos ', icon: 'pill', color: '#FF8FA3' }, [b, d]);
  expect(repository.groups()).toEqual([{ id: group, name: 'Medicamentos', icon: 'pill', color: '#FF8FA3' }]);
  expect(repository.layout()).toEqual([
    { kind: 'habit', id: a },
    { kind: 'group', id: group, habits: [b, d] },
    { kind: 'habit', id: c },
  ]);

  repository.archiveHabit(d, TODAY);
  repository.updateGroup(group, { name: 'Pastillas', icon: 'drop', color: '#6CB8FF' }, [c]);
  expect(repository.groups()).toMatchObject([{ name: 'Pastillas', icon: 'drop' }]);
  expect(repository.layout()).toEqual([
    { kind: 'habit', id: a },
    { kind: 'group', id: group, habits: [c] },
    { kind: 'habit', id: b },
  ]);
  repository.restoreHabit(d, TODAY);
  expect(repository.habit(d)?.groupId).toBe(group);

  repository.archiveHabit(d, TODAY);
  repository.deleteGroup(group);
  expect(repository.groups()).toEqual([]);
  expect(repository.allHabits()).toHaveLength(4);
  expect(repository.allHabits().every(({ groupId }) => groupId === null)).toBe(true);
  expect(repository.marks().get(c)).toEqual(new Set([TODAY]));
});

it('restaurar un hábito lo devuelve a su grupo sin mover el grupo', async () => {
  const { repository } = await openTestRepository();
  const [a, b, c] = ['A', 'B', 'C'].map((name) => repository.createHabit(draft({ name }), TODAY));
  const group = repository.createGroup({ name: 'G', icon: 'pill', color: '#FF8FA3' }, [a, b]);
  repository.archiveHabit(a, TODAY);
  repository.arrange(moveItem(repository.layout(), 'habit', c, 'first'));
  repository.restoreHabit(a, TODAY);
  expect(repository.layout()).toEqual([
    { kind: 'habit', id: c },
    { kind: 'group', id: group, habits: [b, a] },
  ]);
});

it('un orden al que le faltan hábitos no se guarda', async () => {
  const { repository } = await openTestRepository();
  repository.createHabit(draft(), TODAY);
  const before = repository.allHabits();
  expect(() => repository.arrange([])).toThrow();
  expect(repository.allHabits()).toEqual(before);
});

it('entre dos escrituras lee una sola vez, y después de cada una vuelve a leer', async () => {
  const { repository } = await openTestRepository();
  const id = repository.createHabit(draft(), TODAY);
  const before = repository.marks();
  expect(repository.marks()).toBe(before);
  repository.toggleMark(id, TODAY);
  expect(before.size).toBe(0);
  expect(repository.marks().get(id)).toEqual(new Set([TODAY]));
  expect(repository.streaks(TODAY).get(id)?.current).toBe(1);
  expect(repository.streaks('2026-12-26').get(id)?.current).toBe(0);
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

it('exportar e importar conserva los días recuperados', async () => {
  const { repository } = await openTestRepository();
  const id = repository.createHabit(draft({ scheduleType: 'days', scheduleDays: [1, 2, 4] }), '2026-12-21');
  repository.toggleMark(id, '2026-12-23', '2026-12-22');
  const copy = repository.exportData();
  repository.toggleMark(id, '2026-12-23');
  expect(repository.marks().covered.size).toBe(0);
  repository.importData(copy);
  expect(repository.marks().covered.get(id)).toEqual(new Map([['2026-12-22', '2026-12-23']]));
  expect(repository.streaks('2026-12-23').get(id)).toEqual({ current: 1, best: 1 });
});

it('una recuperación no cuenta dos veces si el día de la marca pasa a tocar', async () => {
  const { repository } = await openTestRepository();
  const id = repository.createHabit(draft({ scheduleType: 'days', scheduleDays: [1, 2, 4] }), '2026-12-21');
  repository.toggleMark(id, '2026-12-21');
  repository.toggleMark(id, '2026-12-23', '2026-12-22');
  expect(repository.streaks('2026-12-23').get(id)).toEqual({ current: 2, best: 2 });
  repository.updateHabit(id, draft({ scheduleType: 'days', scheduleDays: [1, 2, 3, 4] }), TODAY);
  expect(repository.streaks('2026-12-23').get(id)).toEqual({ current: 1, best: 1 });
  repository.updateHabit(id, draft(), TODAY);
  expect(repository.streaks('2026-12-23').get(id)).toEqual({ current: 1, best: 1 });
});
