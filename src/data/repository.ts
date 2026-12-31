import { and, asc, eq, max, sql } from 'drizzle-orm';

import type { BackupData } from '../domain/backup';
import { addDays, type Day } from '../domain/day';
import { dissolve, flatten, layoutOf, setMembers, type Group, type GroupDraft, type Layout } from '../domain/groups';
import { hasEnded, indexMarks, withEnd, type Habit, type HabitDraft, type Marks } from '../domain/habit';
import { parseSettings, type Settings } from '../domain/settings';
import type { Streak } from '../domain/streaks';

import type { Database } from './database';
import { entries, groups, habits, settings } from './schema';
import { streaksQuery } from './streaksQuery';

/** Único acceso a la base de datos. Avisa a los suscriptores después de cada escritura. */
export class Repository {
  private listeners = new Set<() => void>();
  private version = 0;
  private cache = new Map<string, unknown>();

  constructor(private readonly db: Database) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Cambia con cada escritura; sirve de instantánea para `useSyncExternalStore`. */
  getVersion = () => this.version;

  /**
   * Cada cambio hace que varias pantallas y los avisos pidan lo mismo: se lee una vez por versión. Lo
   * devuelto se comparte, así que no se debe modificar.
   */
  private cached<T>(key: string, read: () => T): T {
    if (!this.cache.has(key)) this.cache.set(key, read());
    return this.cache.get(key) as T;
  }

  private changed() {
    this.version += 1;
    this.cache.clear();
    this.listeners.forEach((listener) => listener());
  }

  activeHabits(): Habit[] {
    return this.cached('active', () => this.allHabits().filter(({ archivedAt }) => archivedAt === null));
  }

  archivedHabits(): Habit[] {
    return this.cached('archived', () => this.allHabits().filter(({ archivedAt }) => archivedAt !== null));
  }

  allHabits(): Habit[] {
    return this.cached('all', () => this.db.select().from(habits).orderBy(asc(habits.sortOrder), asc(habits.id)).all());
  }

  habit(id: number): Habit | undefined {
    return this.allHabits().find((habit) => habit.id === id);
  }

  /** `start` es su primer día: hoy o uno por llegar. */
  createHabit(draft: HabitDraft, start: Day): number {
    const last = this.db.select({ value: max(habits.sortOrder) }).from(habits).get();
    const { id } = this.db
      .insert(habits)
      .values({ ...draft, name: draft.name.trim(), sortOrder: (last?.value ?? 0) + 1, createdAt: start })
      .returning({ id: habits.id })
      .get();
    this.changed();
    return id;
  }

  /** Con `start` cambia también su primer día. */
  updateHabit(id: number, draft: HabitDraft, today: Day, start?: Day) {
    const habit = this.habit(id);
    if (!habit) return;
    const changes = { ...draft, name: draft.name.trim(), ...withEnd(habit, draft.endsOn, today), ...(start && { createdAt: start }) };
    this.db.update(habits).set(changes).where(eq(habits.id, id)).run();
    this.changed();
  }

  /** Lo alarga hasta `endsOn`, o sin fecha de fin. */
  extendHabit(id: number, endsOn: Day | null, today: Day) {
    const habit = this.habit(id);
    if (!habit) return;
    this.db.update(habits).set(withEnd(habit, endsOn, today)).where(eq(habits.id, id)).run();
    this.changed();
  }

  /** Si ya había terminado, consta desde entonces: así, al restaurarlo, esos días no son fallos. */
  archiveHabit(id: number, today: Day) {
    const habit = this.habit(id);
    if (!habit) return;
    const archivedAt = habit.endsOn !== null && hasEnded(habit, today) ? addDays(habit.endsOn, 1) : today;
    this.db.update(habits).set({ archivedAt }).where(eq(habits.id, id)).run();
    this.changed();
  }

  /** Vuelve a la lista. Lo que pasó archivado queda como pausa, para que no cuente como fallos, y un fin ya pasado se quita. */
  restoreHabit(id: number, today: Day) {
    const habit = this.habit(id);
    if (!habit?.archivedAt) return;
    const { archivedAt: from, pauses } = habit;
    const changes = { archivedAt: null, endsOn: hasEnded(habit, today) ? null : habit.endsOn, pauses: today > from ? [...pauses, { from, to: today }] : pauses };
    const layout = this.layout();
    const group = layout.find((item) => item.kind === 'group' && item.id === habit.groupId);
    this.db.transaction((tx) => {
      tx.update(habits).set(changes).where(eq(habits.id, id)).run();
      // Si su grupo sigue en la lista, vuelve al final: en su sitio antiguo podría arrastrar al grupo entero.
      if (group?.kind === 'group' && group.habits.length > 0) this.saveLayout(tx, setMembers(layout, group.id, [...group.habits, id]), id);
    });
    this.changed();
  }

  groups(): Group[] {
    return this.cached('groups', () => this.db.select().from(groups).orderBy(asc(groups.id)).all());
  }

  /** Hábitos activos y grupos, en el orden en que se ven. */
  layout(): Layout {
    return layoutOf(this.activeHabits(), this.groups());
  }

  /** Guarda el orden de los activos y su grupo. Los archivados conservan su sitio y su grupo. */
  arrange(layout: Layout) {
    this.db.transaction((tx) => this.saveLayout(tx, layout));
    this.changed();
  }

  /** `restored` es el hábito que se está restaurando, que en lo leído aún consta como archivado. */
  private saveLayout(tx: Pick<Database, 'update'>, layout: Layout, restored?: number) {
    const placements = flatten(layout);
    const isActive = (habit: Habit) => habit.archivedAt === null || habit.id === restored;
    if (placements.length !== this.allHabits().filter(isActive).length) throw new Error('El orden no incluye todos los hábitos');
    let next = 0;
    this.allHabits().forEach((habit, i) => {
      const { id, groupId } = isActive(habit) ? placements[next++] : habit;
      tx.update(habits).set({ sortOrder: i + 1, groupId }).where(eq(habits.id, id)).run();
    });
  }

  /** Crea el grupo en el sitio de su primer hábito. */
  createGroup(draft: GroupDraft, habitIds: number[]): number {
    const layout = this.layout();
    const id = this.db.transaction((tx) => {
      const created = tx.insert(groups).values({ ...draft, name: draft.name.trim() }).returning({ id: groups.id }).get();
      this.saveLayout(tx, setMembers(layout, created.id, habitIds));
      return created.id;
    });
    this.changed();
    return id;
  }

  updateGroup(id: number, draft: GroupDraft, habitIds: number[]) {
    const layout = this.layout();
    this.db.transaction((tx) => {
      tx.update(groups).set({ ...draft, name: draft.name.trim() }).where(eq(groups.id, id)).run();
      this.saveLayout(tx, setMembers(layout, id, habitIds));
    });
    this.changed();
  }

  /** Los hábitos y sus marcas se conservan: quedan sueltos, también los archivados. */
  deleteGroup(id: number) {
    const layout = this.layout();
    this.db.transaction((tx) => {
      this.saveLayout(tx, dissolve(layout, id));
      tx.update(habits).set({ groupId: null }).where(eq(habits.groupId, id)).run();
      tx.delete(groups).where(eq(groups.id, id)).run();
    });
    this.changed();
  }

  marks(): Marks {
    return this.cached('marks', () =>
      indexMarks(this.db.select({ habitId: entries.habitId, day: entries.day, covers: entries.covers }).from(entries).all()),
    );
  }

  /** Racha de cada hábito. Los que no tienen ninguna no aparecen. */
  streaks(today: Day): Map<number, Streak> {
    return this.cached(`streaks ${today}`, () => {
      const rows = this.db.all<Streak & { habitId: number }>(streaksQuery(today, this.settings().firstWeekday));
      return new Map(rows.map(({ habitId, current, best }) => [habitId, { current, best }]));
    });
  }

  /**
   * Marca el día o quita la marca. Devuelve si ha quedado marcado. `covers` es el fallo que recupera: va en la
   * propia marca, así que al quitarla vuelve a ser un fallo.
   */
  toggleMark(habitId: number, day: Day, covers: Day | null = null): boolean {
    const removed = this.db
      .delete(entries)
      .where(and(eq(entries.habitId, habitId), eq(entries.day, day)))
      .returning({ day: entries.day })
      .all();
    if (removed.length === 0) this.db.insert(entries).values({ habitId, day, covers }).run();
    this.changed();
    return removed.length === 0;
  }

  settings(): Settings {
    return this.cached('settings', () => {
      const rows = this.db.select().from(settings).all();
      return parseSettings(Object.fromEntries(rows.map(({ key, value }) => [key, parseJson(value)])));
    });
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
      groups: this.groups(),
      habits: this.allHabits(),
      entries: this.db.select().from(entries).orderBy(asc(entries.day), asc(entries.habitId)).all(),
      settings: this.settings(),
    };
  }

  /**
   * Sustituye todos los datos por los de la copia. Si algo falla, se queda todo como estaba. Las
   * copias anteriores no llevan el nombre o la vista de Hoy: en ese caso se conservan los actuales.
   */
  importData(backup: BackupData) {
    const current = this.settings();
    const imported = {
      ...backup.settings,
      userName: backup.settings.userName ?? current.userName,
      todayView: backup.settings.todayView ?? current.todayView,
    };
    this.db.transaction((tx) => {
      tx.delete(entries).run();
      tx.delete(habits).run();
      tx.delete(groups).run();
      tx.delete(settings).run();
      for (const rows of chunks(backup.groups)) tx.insert(groups).values(rows).run();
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
