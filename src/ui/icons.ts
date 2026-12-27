/** Trazos en un lienzo de 24 × 24. Las claves de `habitIcons` se guardan en la base de datos. */
export const habitIcons = {
  book: { label: 'Libro', path: 'M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14' },
  dumbbell: { label: 'Pesas', path: 'M6 7v10M3 9.5v5M18 7v10M21 9.5v5M6 12h12' },
  network: { label: 'Red', path: 'M12 4v7M12 11l-6 8M12 11l6 8M10 4h4M4 19h4M16 19h4' },
  sparkle: { label: 'Destello', path: 'M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z' },
  leaf: { label: 'Hoja', path: 'M5 19c0-8 6-14 14-14 0 8-6 14-14 14zM5 19l7-7' },
  chat: { label: 'Conversación', path: 'M6 4h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-6l-5 4v-4H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM8 9h8M8 12.5h5' },
  drop: { label: 'Agua', path: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z' },
  moon: { label: 'Descanso', path: 'M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z' },
  heart: { label: 'Corazón', path: 'M12 20C5 15 3 12 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 12 19 15 12 20z' },
  pencil: { label: 'Lápiz', path: 'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4' },
  music: { label: 'Música', path: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z' },
  clock: { label: 'Reloj', path: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 7v5l3 2' },
  person: { label: 'Persona', path: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21a8 8 0 0 1 16 0' },
  pill: { label: 'Píldora', path: 'M10.5 20.5a5 5 0 0 1-7-7l10-10a5 5 0 0 1 7 7zM8.5 8.5l7 7' },
  apple: {
    label: 'Manzana',
    path: 'M12 7.5C10 6 4.5 6 4.5 12.5 4.5 17 7.5 21 10 21c1 0 1.3-.5 2-.5s1 .5 2 .5c2.5 0 5.5-4 5.5-8.5C19.5 6 14 6 12 7.5zM12 7.5c0-2 1-4 3-4.5',
  },
  wallet: { label: 'Cartera', path: 'M17 7V4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h15V7H5M20 11h-4a2.25 2.25 0 0 0 0 4.5h4' },
  home: { label: 'Casa', path: 'M3 11l9-8 9 8M5 9.5V20h14V9.5M10 20v-6h4v6' },
  phone: { label: 'Móvil', path: 'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM11 18h2' },
} as const;

export const uiIcons = {
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9 5l7 7-7 7',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  chart: 'M5 20V11M12 20V4M19 20v-6',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  rows: 'M4 5h16v5H4zM4 14h16v5H4z',
  check: 'M5 12l5 5 9-10',
  grip: 'M5 9h14M5 15h14',
  sliders:
    'M4 7h10M18 7h2M4 17h2M10 17h10M18 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM10 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
} as const;

export type HabitIconKey = keyof typeof habitIcons;
export type UiIconKey = keyof typeof uiIcons;
