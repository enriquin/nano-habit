import { migrate as applyMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import migrations from '../../drizzle/migrations';

/**
 * Cualquier SQLite síncrono de Drizzle: `expo-sqlite` en la app y `better-sqlite3` en los
 * tests, que así ejercitan las mismas migraciones y consultas.
 */
export type Database = BaseSQLiteDatabase<'sync', unknown>;

/** El migrador de Expo no usa nada nativo: solo aplica el SQL empaquetado sobre la sesión. */
export const migrate = (db: Database) =>
  applyMigrations(db as unknown as Parameters<typeof applyMigrations>[0], migrations);
