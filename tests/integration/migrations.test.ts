import BetterSqlite3 from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate as applyMigrations } from 'drizzle-orm/expo-sqlite/migrator';

import { migrate, type Database } from '@/data/database';
import { Repository } from '@/data/repository';

import migrations from '../../drizzle/migrations';
import { draft } from '../helpers/habits';

it('actualizar desde la primera versión conserva hábitos, marcas y ajustes', async () => {
  const client = new BetterSqlite3(':memory:');
  const db = drizzle(client) as unknown as Database;
  const first = { journal: { ...migrations.journal, entries: migrations.journal.entries.slice(0, 1) }, migrations: migrations.migrations };
  await applyMigrations(db as unknown as Parameters<typeof applyMigrations>[0], first);
  client.exec(`
    INSERT INTO habit (name, icon, color, schedule_type, schedule_days, times_per_week, sort_order, created_at)
    VALUES ('Leer', 'book', '#C6F24E', 'weekly', '135', 4, 1, '2026-12-01');
    INSERT INTO entry (habit_id, day) VALUES (1, '2026-12-22');
    INSERT INTO setting VALUES ('theme', '"dark"');
  `);

  await migrate(db);
  await migrate(db); // Repetirla no hace nada.
  const repository = new Repository(db);
  expect(repository.allHabits()).toMatchObject([{ name: 'Leer', scheduleType: 'weekly', scheduleDays: [1, 3, 5], timesPerPeriod: 4, pauses: [], recoverable: true }]);
  expect(repository.marks().get(1)).toEqual(new Set(['2026-12-22']));
  expect(repository.settings().theme).toBe('dark');
});

it('una migración que recrea la tabla de hábitos conserva las marcas', async () => {
  const client = new BetterSqlite3(':memory:');
  const db = drizzle(client) as unknown as Database;
  await migrate(db);
  const repository = new Repository(db);
  const id = repository.createHabit(draft(), '2026-12-01');
  repository.toggleMark(id, '2026-12-22');

  // Lo que genera drizzle-kit al cambiar una columna: copia a una tabla nueva y borra la antigua.
  const { sql: create } = client.prepare("SELECT sql FROM sqlite_master WHERE name = 'habit'").get() as { sql: string };
  const recreate = [
    'PRAGMA foreign_keys=OFF;',
    create.replace(/habit/, '__new_habit'),
    'INSERT INTO __new_habit SELECT * FROM habit;',
    'DROP TABLE habit;',
    'ALTER TABLE __new_habit RENAME TO habit;',
    'PRAGMA foreign_keys=ON;',
  ].join('--> statement-breakpoint');
  const { entries } = migrations.journal;
  const next = { ...entries[0], idx: entries.length, when: entries.at(-1)!.when + 1, tag: '9999_recrea' };
  const key = `m${String(next.idx).padStart(4, '0')}`;
  await migrate(db, {
    journal: { ...migrations.journal, entries: [...entries, next] },
    migrations: { ...migrations.migrations, [key]: recreate },
  });

  expect(repository.habit(id)?.name).toBe('Lectura');
  expect(repository.marks().get(id)).toEqual(new Set(['2026-12-22']));
  expect(client.pragma('foreign_key_check')).toEqual([]);
  expect(client.pragma('foreign_keys', { simple: true })).toBe(1);
});
