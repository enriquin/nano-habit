import { drizzle } from 'drizzle-orm/expo-sqlite';
import { defaultDatabaseDirectory, openDatabaseAsync } from 'expo-sqlite';

import { migrate, type Database } from './database';
import { Repository } from './repository';

const DATABASE_NAME = 'nano-habit.db';

/**
 * Abre la base de datos y aplica las migraciones pendientes.
 *
 * `directory` es configurable porque el futuro widget de iOS exige moverla al contenedor
 * compartido del App Group. Por defecto queda en `Documents/SQLite` (iOS) y `files/SQLite`
 * (Android), que entran en la copia de seguridad del sistema.
 */
export async function openRepository(directory: string = defaultDatabaseDirectory): Promise<Repository> {
  const client = await openDatabaseAsync(DATABASE_NAME, undefined, directory);
  await client.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const db = drizzle(client) as unknown as Database;
  await migrate(db);
  return new Repository(db);
}
