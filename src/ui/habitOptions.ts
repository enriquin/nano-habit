import type { HabitDraft } from '@/domain/habit';

import type { HabitIconKey } from './icons';

export const habitColors = [
  { hex: '#C6F24E', label: 'Lima' },
  { hex: '#FFA24C', label: 'Naranja' },
  { hex: '#6CB8FF', label: 'Azul' },
  { hex: '#B79CFF', label: 'Violeta' },
  { hex: '#FF8FA3', label: 'Rosa' },
  { hex: '#5EE0C0', label: 'Turquesa' },
];

export const suggestions: { name: string; icon: HabitIconKey }[] = [
  { name: 'Lectura', icon: 'book' },
  { name: 'Ejercicio', icon: 'dumbbell' },
  { name: 'Networking', icon: 'network' },
  { name: 'Meditación', icon: 'leaf' },
  { name: 'Idiomas', icon: 'chat' },
  { name: 'Mejora continua', icon: 'sparkle' },
];

export const emptyDraft: HabitDraft = {
  name: '',
  icon: 'book',
  color: habitColors[0].hex,
  scheduleType: 'daily',
  scheduleDays: [1, 3, 5],
  timesPerPeriod: 1,
  reminderTime: null,
  endsOn: null,
  recoverable: true,
};
