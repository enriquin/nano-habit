import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { parseBackup, toJson } from '@/domain/backup';
import { addDays } from '@/domain/day';

import { openTestRepository } from '../helpers/database';
import { draft } from '../helpers/habits';

const TODAY = '2026-12-24';

async function populated() {
  const { repository } = await openTestRepository();
  const daily = repository.createHabit(draft({ endsOn: '2027-06-30' }), TODAY);
  const days = repository.createHabit(draft({ name: 'Correr', scheduleType: 'days', scheduleDays: [1, 5], reminderTime: '14:30', recoverable: false }), TODAY);
  // Más filas de las que caben en una sola inserción.
  for (let i = 0; i < 700; i++) repository.toggleMark(daily, addDays(TODAY, -i));
  repository.toggleMark(days, TODAY);
  repository.createGroup({ name: 'Deporte', icon: 'dumbbell', color: '#FFA24C' }, [days]);
  repository.archiveHabit(days, '2026-12-01');
  repository.restoreHabit(days, '2026-12-10');
  repository.archiveHabit(days, TODAY);
  repository.updateSettings({ theme: 'light', firstWeekday: 0, nightTime: '21:30' });
  return repository;
}

it('exportar, reinstalar e importar deja exactamente los mismos datos', async () => {
  const original = await populated();
  const file = toJson(original.exportData(), new Date());

  const { repository: fresh } = await openTestRepository();
  fresh.createHabit(draft({ name: 'Se sustituye' }), TODAY);
  fresh.createGroup({ name: 'También se sustituye', icon: 'pill', color: '#FF8FA3' }, [1]);
  fresh.importData(parseBackup(file));

  expect(fresh.exportData()).toEqual(original.exportData());
  expect(fresh.allHabits().map(({ reminderTime }) => reminderTime)).toEqual([null, '14:30']);
  expect(fresh.allHabits().map(({ endsOn }) => endsOn)).toEqual(['2027-06-30', null]);
  expect(fresh.allHabits().map(({ recoverable }) => recoverable)).toEqual([true, false]);
  expect(fresh.streaks(TODAY)).toEqual(original.streaks(TODAY));
  // Y se puede seguir trabajando: el siguiente hábito no choca con los importados.
  const id = fresh.createHabit(draft({ name: 'Nuevo' }), TODAY);
  expect(fresh.habit(id)).toMatchObject({ name: 'Nuevo', sortOrder: 3 });
});

it('si la importación falla a medias no se pierde nada', async () => {
  const repository = await populated();
  const before = repository.exportData();
  const broken = { ...before, entries: [...before.entries, { habitId: 999, day: TODAY, value: 1, note: null, covers: null }] };

  expect(() => repository.importData(broken)).toThrow();
  expect(repository.exportData()).toEqual(before);
});

it('una copia de la 1.0.0, sin vista de Hoy, conserva la que se está usando', async () => {
  const original = await populated();
  const raw = JSON.parse(toJson(original.exportData(), new Date()));
  delete raw.settings.todayView;

  const { repository } = await openTestRepository();
  repository.updateSettings({ todayView: 'icons' });
  repository.importData(parseBackup(JSON.stringify(raw)));
  expect(repository.settings()).toEqual({ ...original.settings(), todayView: 'icons' });
  expect(repository.allHabits()).toEqual(original.allHabits());

  // Si la copia sí la trae, manda la copia.
  raw.settings.todayView = 'week';
  repository.importData(parseBackup(JSON.stringify(raw)));
  expect(repository.settings().todayView).toBe('week');
});

it('una copia vacía es válida', async () => {
  const repository = await populated();
  const { repository: empty } = await openTestRepository();
  repository.importData(parseBackup(toJson(empty.exportData(), new Date())));
  expect(repository.exportData()).toEqual(empty.exportData());
});

it('checkpoint vacía el WAL en el archivo principal', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'nano-habit-'));
  const file = join(directory, 'test.db');
  const { repository, client } = await openTestRepository(file);
  try {
    client.pragma('journal_mode = WAL');
    repository.createHabit(draft(), TODAY);
    expect(statSync(`${file}-wal`).size).toBeGreaterThan(0);
    repository.checkpoint();
    expect(statSync(`${file}-wal`).size).toBe(0);
  } finally {
    client.close();
    rmSync(directory, { recursive: true });
  }
});
