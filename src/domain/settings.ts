import { isValidTime, type Weekday } from './day';

export type ThemePreference = 'system' | 'light' | 'dark';

/** Cómo se ven los hábitos en Hoy: la semana de cada uno o solo su icono, en grande. */
export type TodayView = 'week' | 'icons';

/** Un nombre más largo no cabría en la cabecera de Hoy. */
export const MAX_USER_NAME_LENGTH = 20;

export type Settings = {
  /** Para el saludo de Hoy. `null` si aún no se ha preguntado; vacío si se prefiere no decirlo. */
  userName: string | null;
  nightEnabled: boolean;
  /** Hora local 'HH:MM'. */
  nightTime: string;
  morningEnabled: boolean;
  morningTime: string;
  theme: ThemePreference;
  firstWeekday: Weekday;
  todayView: TodayView;
};

export const defaultSettings: Settings = {
  userName: null,
  nightEnabled: true,
  nightTime: '22:00',
  morningEnabled: true,
  morningTime: '09:00',
  theme: 'system',
  firstWeekday: 1,
  todayView: 'week',
};

const isBoolean = (value: unknown) => typeof value === 'boolean';

const validators: Record<keyof Settings, (value: unknown) => boolean> = {
  userName: (value) => value === null || (typeof value === 'string' && value.length <= MAX_USER_NAME_LENGTH),
  nightEnabled: isBoolean,
  nightTime: isValidTime,
  morningEnabled: isBoolean,
  morningTime: isValidTime,
  theme: (value) => value === 'system' || value === 'light' || value === 'dark',
  firstWeekday: (value) => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 6,
  todayView: (value) => value === 'week' || value === 'icons',
};

/** Completa con los valores por defecto y descarta lo desconocido o no válido. */
export function parseSettings(raw: Record<string, unknown>): Settings {
  const valid = Object.entries(raw).filter(
    ([key, value]) => Object.hasOwn(validators, key) && validators[key as keyof Settings](value),
  );
  return { ...defaultSettings, ...Object.fromEntries(valid) };
}
