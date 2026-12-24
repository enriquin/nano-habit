/** Trazos en un lienzo de 24 × 24. Las claves de `habitIcons` se guardan en la base de datos. */
export const habitIcons = {
  book: { label: 'Libro', path: 'M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2V5zM4 19a2 2 0 0 0 2 2h14' },
  dumbbell: { label: 'Pesas', path: 'M6 7v10M3 9.5v5M18 7v10M21 9.5v5M6 12h12' },
  network: { label: 'Red', path: 'M12 4v7M12 11l-6 8M12 11l6 8M10 4h4M4 19h4M16 19h4' },
  sparkle: { label: 'Destello', path: 'M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z' },
  leaf: { label: 'Hoja', path: 'M5 19c0-8 6-14 14-14 0 8-6 14-14 14zM5 19l7-7' },
  chat: { label: 'Conversación', path: 'M4 5h16v11H9l-5 4z' },
  drop: { label: 'Agua', path: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z' },
  moon: { label: 'Descanso', path: 'M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z' },
  heart: { label: 'Corazón', path: 'M12 20C5 15 3 12 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 12 19 15 12 20z' },
  pencil: { label: 'Lápiz', path: 'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4' },
  music: { label: 'Música', path: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z' },
  clock: { label: 'Reloj', path: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 7v5l3 2' },
} as const;

export const uiIcons = {
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9 5l7 7-7 7',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  chart: 'M5 20V11M12 20V4M19 20v-6',
  sliders:
    'M4 7h10M18 7h2M4 17h2M10 17h10M18 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM10 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
} as const;

export type HabitIconKey = keyof typeof habitIcons;
export type UiIconKey = keyof typeof uiIcons;
