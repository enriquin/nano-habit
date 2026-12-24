import type { Weekday } from './day';

export type ThemePreference = 'system' | 'light' | 'dark';

export type Settings = {
  nightEnabled: boolean;
  /** Hora local 'HH:MM'. */
  nightTime: string;
  morningEnabled: boolean;
  morningTime: string;
  theme: ThemePreference;
  firstWeekday: Weekday;
};

export const defaultSettings: Settings = {
  nightEnabled: true,
  nightTime: '22:00',
  morningEnabled: true,
  morningTime: '09:00',
  theme: 'system',
  firstWeekday: 1,
};

const isBoolean = (value: unknown) => typeof value === 'boolean';
const isTime = (value: unknown) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const validators: Record<keyof Settings, (value: unknown) => boolean> = {
  nightEnabled: isBoolean,
  nightTime: isTime,
  morningEnabled: isBoolean,
  morningTime: isTime,
  theme: (value) => value === 'system' || value === 'light' || value === 'dark',
  firstWeekday: (value) => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 6,
};

/** Completa con los valores por defecto y descarta lo desconocido o no válido. */
export function parseSettings(raw: Record<string, unknown>): Settings {
  const valid = Object.entries(raw).filter(
    ([key, value]) => Object.hasOwn(validators, key) && validators[key as keyof Settings](value),
  );
  return { ...defaultSettings, ...Object.fromEntries(valid) };
}
