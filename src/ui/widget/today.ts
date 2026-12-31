import type { Repository } from '@/data/repository';
import { addDays, atTime, toDay, type Day } from '@/domain/day';
import { slotsOf } from '@/domain/groups';
import { progressOn } from '@/domain/habit';
import type { ThemePreference } from '@/domain/settings';

import { inkFor } from '../theme';

import { currentHabits, widgetView } from './view';

/** Días que el widget de iPhone sabe enseñar sin que se abra la app. */
export const TIMELINE_DAYS = 14;

/** Los que caben en el tamaño mediano. */
export const MAX_ITEMS = 3;

export type TodayItem = {
  name: string;
  icon: string;
  ink: { light: string; dark: string };
  /** Solo en los grupos: '2 de 3' y el enlace a su panel. */
  count?: string;
  url?: string;
};

/** `none`: aún no hay hábitos. `free`: hoy no toca ninguno. `stale`: hace demasiado que no se abre la app. */
export type TodayState = 'none' | 'free' | 'pending' | 'complete' | 'stale';

/** Lo que recibe el widget de iPhone. Se guarda como JSON: solo datos ya resueltos. */
export type TodayProps = {
  theme: ThemePreference;
  state: TodayState;
  done: number;
  total: number;
  streak: string;
  /** Lo que falta: un grupo ocupa una sola fila. */
  items: TodayItem[];
  /** Hábitos pendientes, no filas, que quedan sin nombrar: cada fila nombra uno. Todo suma `total - done`. */
  more: number;
  /** Carpeta con las imágenes de los iconos. */
  icons: string;
};

export function todayProps(repository: Repository, day: Day, icons: string): TodayProps {
  const { theme, done, total, streak } = widgetView(repository, day);
  const habits = currentHabits(repository, day);
  const marks = repository.marks();
  const { firstWeekday } = repository.settings();
  let pending = 0;
  const items = slotsOf(habits, repository.groups()).flatMap((slot): TodayItem[] => {
    const inside = progressOn(slot.kind === 'group' ? slot.habits : [slot.habit], marks, day, firstWeekday);
    if (inside.pending.length === 0) return [];
    pending += inside.pending.length;
    const { id, name, icon, color } = slot.kind === 'group' ? slot.group : slot.habit;
    return [{
      name, icon,
      ink: { light: inkFor(color, 'light'), dark: inkFor(color, 'dark') },
      ...(slot.kind === 'group' && { count: `${inside.done} de ${inside.total}`, url: `nanohabit://group/${id}` }),
    }];
  });
  return {
    theme, done, total, streak, icons,
    state: repository.activeHabits().length === 0 ? 'none' : total === 0 ? 'free' : items.length === 0 ? 'complete' : 'pending',
    items: items.slice(0, MAX_ITEMS),
    more: pending - Math.min(items.length, MAX_ITEMS),
  };
}

/**
 * Una entrada por día: iOS cambia de una a otra a medianoche sin arrancar la app. La última pide abrirla, para no
 * enseñar como de hoy lo que se calculó hace semanas.
 */
export function todayTimeline(repository: Repository, now: Date, icons: string): { date: Date; props: TodayProps }[] {
  const today = toDay(now);
  const entries = Array.from({ length: TIMELINE_DAYS }, (_, i) => {
    const day = addDays(today, i);
    return { date: i === 0 ? now : atTime(day, '00:00'), props: todayProps(repository, day, icons) };
  });
  const { props } = entries[entries.length - 1];
  return [
    ...entries,
    { date: atTime(addDays(today, TIMELINE_DAYS), '00:00'), props: { ...props, state: 'stale', done: 0, total: 0, streak: '', items: [], more: 0 } },
  ];
}
