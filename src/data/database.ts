import { migrate as applyMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { sql } from 'drizzle-orm';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import migrations from '../../drizzle/migrations';

/**
 * Cualquier SQLite síncrono de Drizzle: `expo-sqlite` en la app y `better-sqlite3` en los
 * tests, que así ejercitan las mismas migraciones y consultas.
 */
export type Database = BaseSQLiteDatabase<'sync', unknown>;

/**
 * Aplica las migraciones pendientes y deja activas las claves foráneas.
 *
 * Mientras migra tienen que estar apagadas: para cambiar una columna, SQLite obliga a recrear la
 * tabla, y borrar la antigua `habit` se llevaría en cascada todas las marcas. El PRAGMA va aquí
 * porque Drizzle migra dentro de una transacción, y ahí SQLite lo ignora.
 *
 * El migrador de Expo no usa nada nativo: solo aplica el SQL empaquetado sobre la sesión.
 */
export async function migrate(db: Database, source = migrations) {
  db.run(sql`PRAGMA foreign_keys = OFF`);
  try {
    await applyMigrations(db as unknown as Parameters<typeof applyMigrations>[0], source);
  } finally {
    db.run(sql`PRAGMA foreign_keys = ON`);
  }
}
