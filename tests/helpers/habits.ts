import type { Day } from '@/domain/day';
import { indexMarks, type Habit, type HabitDraft } from '@/domain/habit';

export const draft = (changes: Partial<HabitDraft> = {}): HabitDraft => ({
  name: 'Lectura',
  icon: 'book',
  color: '#C6F24E',
  scheduleType: 'daily',
  scheduleDays: [],
  timesPerPeriod: 3,
  reminderTime: null,
  endsOn: null,
  recoverable: true,
  ...changes,
});

export const habit = (changes: Partial<Habit> = {}): Habit => ({
  ...draft(),
  id: 1,
  sortOrder: 1,
  createdAt: '2026-12-01',
  archivedAt: null,
  pauses: [],
  groupId: null,
  ...changes,
});

export const marksOf = (days: Record<number, Day[]>) =>
  indexMarks(Object.entries(days).flatMap(([id, list]) => list.map((day) => ({ habitId: Number(id), day }))));
