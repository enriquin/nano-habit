import { and, asc, eq, isNotNull, isNull, max, sql } from 'drizzle-orm';

import type { BackupData } from '../domain/backup';
import type { Day } from '../domain/day';
import { indexMarks, type Habit, type HabitDraft, type Marks } from '../domain/habit';
import { parseSettings, type Settings } from '../domain/settings';
import type { Streak } from '../domain/streaks';

import type { Database } from './database';
import { entries, habits, settings } from './schema';
import { streaksQuery } from './streaksQuery';

/** Único acceso a la base de datos. Avisa a los suscriptores después de cada escritura. */
export class Repository {
  private listeners = new Set<() => void>();
  private version = 0;

  constructor(private readonly db: Database) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Cambia con cada escritura; sirve de instantánea para `useSyncExternalStore`. */
  getVersion = () => this.version;

  private changed() {
    this.version += 1;
    this.listeners.forEach((listener) => listener());
  }

  activeHabits(): Habit[] {
    return this.db.select().from(habits).where(isNull(habits.archivedAt)).orderBy(asc(habits.sortOrder)).all();
  }

  archivedHabits(): Habit[] {
    return this.db.select().from(habits).where(isNotNull(habits.archivedAt)).orderBy(asc(habits.sortOrder)).all();
  }

  allHabits(): Habit[] {
    return this.db.select().from(habits).orderBy(asc(habits.sortOrder)).all();
  }

  habit(id: number): Habit | undefined {
    return this.db.select().from(habits).where(eq(habits.id, id)).get();
  }

  createHabit(draft: HabitDraft, today: Day): number {
    const last = this.db.select({ value: max(habits.sortOrder) }).from(habits).get();
    const { id } = this.db
      .insert(habits)
      .values({ ...draft, name: draft.name.trim(), sortOrder: (last?.value ?? 0) + 1, createdAt: today })
      .returning({ id: habits.id })
      .get();
    this.changed();
    return id;
  }

  updateHabit(id: number, draft: HabitDraft) {
    this.db.update(habits).set({ ...draft, name: draft.name.trim() }).where(eq(habits.id, id)).run();
    this.changed();
  }

  archiveHabit(id: number, today: Day) {
    this.db.update(habits).set({ archivedAt: today }).where(eq(habits.id, id)).run();
    this.changed();
  }

  restoreHabit(id: number) {
    this.db.update(habits).set({ archivedAt: null }).where(eq(habits.id, id)).run();
    this.changed();
  }

  marks(): Marks {
    return indexMarks(this.db.select({ habitId: entries.habitId, day: entries.day }).from(entries).all());
  }

  /** Racha de cada hábito. Los que no tienen ninguna no aparecen. */
  streaks(today: Day): Map<number, Streak> {
    const rows = this.db.all<Streak & { habitId: number }>(streaksQuery(today, this.settings().firstWeekday));
    return new Map(rows.map(({ habitId, current, best }) => [habitId, { current, best }]));
  }

  /** Marca el día o quita la marca. Devuelve si ha quedado marcado. */
  toggleMark(habitId: number, day: Day): boolean {
    const removed = this.db
      .delete(entries)
      .where(and(eq(entries.habitId, habitId), eq(entries.day, day)))
      .returning({ day: entries.day })
      .all();
    if (removed.length === 0) this.db.insert(entries).values({ habitId, day }).run();
    this.changed();
    return removed.length === 0;
  }

  settings(): Settings {
    const rows = this.db.select().from(settings).all();
    return parseSettings(Object.fromEntries(rows.map(({ key, value }) => [key, parseJson(value)])));
  }

  updateSettings(changes: Partial<Settings>) {
    const rows = Object.entries(changes).map(([key, value]) => ({ key, value: JSON.stringify(value) }));
    if (rows.length === 0) return;
    this.db
      .insert(settings)
      .values(rows)
      .onConflictDoUpdate({ target: settings.key, set: { value: sql`excluded.value` } })
      .run();
    this.changed();
  }

  exportData(): BackupData {
    return {
      habits: this.allHabits(),
      entries: this.db.select().from(entries).orderBy(asc(entries.day), asc(entries.habitId)).all(),
      settings: this.settings(),
    };
  }

  /**
   * Sustituye todos los datos por los de la copia. Si algo falla, se queda todo como estaba. Las
   * copias anteriores no llevan el nombre: en ese caso se conserva el actual.
   */
  importData(backup: BackupData) {
    const imported = { ...backup.settings, userName: backup.settings.userName ?? this.settings().userName };
    this.db.transaction((tx) => {
      tx.delete(entries).run();
      tx.delete(habits).run();
      tx.delete(settings).run();
      for (const rows of chunks(backup.habits)) tx.insert(habits).values(rows).run();
      for (const rows of chunks(backup.entries)) tx.insert(entries).values(rows).run();
      const rows = Object.entries(imported).map(([key, value]) => ({ key, value: JSON.stringify(value) }));
      tx.insert(settings).values(rows).run();
    });
    this.changed();
  }

  /**
   * Vuelca el WAL al archivo principal, para que la copia de seguridad del sistema no capture la
   * base de datos a medias.
   */
  checkpoint() {
    this.db.all(sql`PRAGMA wal_checkpoint(TRUNCATE)`);
  }
}

/** SQLite limita los parámetros por sentencia, así que se inserta por tandas. */
function* chunks<T>(rows: T[], size = 500): Generator<T[]> {
  for (let i = 0; i < rows.length; i += size) yield rows.slice(i, i + size);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
