import BetterSqlite3 from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';

import { migrate, type Database } from '@/data/database';
import { Repository } from '@/data/repository';

/** Repositorio sobre SQLite real, con las mismas migraciones que la app. */
export async function openTestRepository(file = ':memory:') {
  const client = new BetterSqlite3(file);
  client.pragma('foreign_keys = ON');
  const db = drizzle(client) as unknown as Database;
  await migrate(db);
  return { repository: new Repository(db), client };
}
