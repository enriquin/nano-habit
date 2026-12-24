import BetterSqlite3 from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate as applyMigrations } from 'drizzle-orm/expo-sqlite/migrator';

import { migrate, type Database } from '@/data/database';
import { Repository } from '@/data/repository';

import migrations from '../../drizzle/migrations';

it('actualizar desde la primera versión conserva hábitos, marcas y ajustes', async () => {
  const client = new BetterSqlite3(':memory:');
  client.pragma('foreign_keys = ON');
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
  expect(repository.allHabits()).toMatchObject([{ name: 'Leer', scheduleType: 'weekly', scheduleDays: [1, 3, 5], timesPerPeriod: 4 }]);
  expect(repository.marks().get(1)).toEqual(new Set(['2026-12-22']));
  expect(repository.settings().theme).toBe('dark');
});
