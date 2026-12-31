/**
 * Copia congelada del lector de copias publicado en la 1.0.0. No se actualiza: sirve para comprobar que
 * quien no ha actualizado puede importar lo que exporta la versión actual.
 */
import { isValidDay, isValidTime, type Day } from '@/domain/day';
import { isValidName, isValidSchedule, type Habit as CurrentHabit, type Pause } from '@/domain/habit';
import { parseSettings, type Settings } from '@/domain/settings';

type Habit = Omit<CurrentHabit, 'groupId' | 'endsOn' | 'recoverable'>;

export type Entry = { habitId: number; day: Day; value: number; note: string | null };

export type BackupData = { habits: Habit[]; entries: Entry[]; settings: Settings };

const APP = 'nano-habit';
export const BACKUP_VERSION = 4;

export const toJson = (data: BackupData, exportedAt: Date): string =>
  JSON.stringify({ app: APP, version: BACKUP_VERSION, exportedAt: exportedAt.toISOString(), ...data }, null, 2);

/**
 * Una fila por marca, para abrirla en una hoja de cálculo. Usa punto y coma y BOM porque es lo
 * que Excel en español reconoce al hacer doble clic. No sirve para importar: pierde la frecuencia.
 */
export function toCsv({ habits, entries }: Pick<BackupData, 'habits' | 'entries'>): string {
  const names = new Map(habits.map(({ id, name }) => [id, name]));
  const rows = [...entries]
    .sort((a, b) => a.day.localeCompare(b.day) || a.habitId - b.habitId)
    .map(({ habitId, day, value, note }) => [day, names.get(habitId) ?? '', String(value).replace('.', ','), note ?? '']);
  return `\uFEFF${[['Fecha', 'Hábito', 'Valor', 'Nota'], ...rows].map((row) => row.map(csvField).join(';')).join('\r\n')}\r\n`;
}

const csvField = (text: string) => (/[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);

export class BackupError extends Error {}

/** Valida un archivo exportado. Lanza `BackupError` con un mensaje para el usuario. */
export function parseBackup(text: string): BackupData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('El archivo no es un JSON válido.');
  }
  if (!isRecord(raw) || raw.app !== APP || typeof raw.version !== 'number') {
    throw new BackupError('El archivo no es una copia de Nano Habits.');
  }
  if (raw.version > BACKUP_VERSION) {
    throw new BackupError('La copia es de una versión más reciente de la app. Actualízala e inténtalo de nuevo.');
  }
  if (!Array.isArray(raw.habits) || !Array.isArray(raw.entries)) throw new BackupError('La copia está incompleta.');

  const habits = raw.habits.map(parseHabit);
  const ids = new Set(habits.map(({ id }) => id));
  if (ids.size !== habits.length) throw new BackupError('La copia tiene hábitos repetidos.');

  const seen = new Set<string>();
  const entries = raw.entries.map((item): Entry => {
    const entry = parseEntry(item);
    const key = `${entry.habitId} ${entry.day}`;
    if (!ids.has(entry.habitId) || seen.has(key)) throw new BackupError('La copia tiene marcas repetidas o sin hábito.');
    seen.add(key);
    return entry;
  });

  return { habits, entries, settings: parseSettings(isRecord(raw.settings) ? raw.settings : {}) };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isId = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;

const isPause = (value: unknown): value is Pause =>
  isRecord(value) && isValidDay(value.from) && isValidDay(value.to) && value.from < value.to;

function parseHabit(raw: unknown): Habit {
  if (isRecord(raw)) {
    const { id, name, icon, color, scheduleType, scheduleDays, sortOrder, createdAt, archivedAt } = raw;
    // La versión 1 solo tenía hábitos semanales y lo llamaba `timesPerWeek`.
    const timesPerPeriod = raw.timesPerPeriod ?? raw.timesPerWeek;
    // Hasta la versión 2 los hábitos no tenían hora propia.
    const reminderTime = raw.reminderTime ?? null;
    // Hasta la versión 3 no se guardaba cuándo había estado archivado.
    const pauses = raw.pauses ?? [];
    if (
      isId(id) &&
      typeof name === 'string' &&
      isValidName(name) &&
      typeof icon === 'string' &&
      typeof color === 'string' &&
      /^#[0-9a-f]{6}$/i.test(color) &&
      (scheduleType === 'daily' || scheduleType === 'days' || scheduleType === 'weekly' || scheduleType === 'monthly') &&
      Array.isArray(scheduleDays) &&
      scheduleDays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) &&
      new Set(scheduleDays).size === scheduleDays.length &&
      (reminderTime === null || isValidTime(reminderTime)) &&
      Number.isInteger(timesPerPeriod) &&
      Number.isInteger(sortOrder) &&
      isValidDay(createdAt) &&
      (archivedAt === null || isValidDay(archivedAt)) &&
      Array.isArray(pauses) &&
      pauses.every(isPause)
    ) {
      const habit: Habit = {
        id, name, icon, color, scheduleType, scheduleDays, reminderTime, createdAt, archivedAt,
        pauses: pauses.map(({ from, to }) => ({ from, to })),
        timesPerPeriod: timesPerPeriod as number,
        sortOrder: sortOrder as number,
      };
      if (isValidSchedule(habit)) return habit;
    }
  }
  throw new BackupError('La copia tiene un hábito con datos no válidos.');
}

function parseEntry(raw: unknown): Entry {
  if (isRecord(raw)) {
    const { habitId, day, value, note = null } = raw;
    if (isId(habitId) && isValidDay(day) && Number.isFinite(value) && (note === null || typeof note === 'string')) {
      return { habitId, day, value: value as number, note };
    }
  }
  throw new BackupError('La copia tiene una marca con datos no válidos.');
}
