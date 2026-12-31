import { customType, index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { Weekday } from '../domain/day';
import type { Pause } from '../domain/habit';

/** Días de la semana como dígitos ('135' = L, X, V), para consultarlos en SQL con `instr`. */
const weekdays = customType<{ data: Weekday[]; driverData: string }>({
  dataType: () => 'text',
  toDriver: (days) => [...days].sort().join(''),
  fromDriver: (digits) => [...digits].map(Number),
});

/** Periodos en JSON, que SQL lee con `json_each`. */
const pauses = customType<{ data: Pause[]; driverData: string }>({
  dataType: () => 'text',
  toDriver: (periods) => JSON.stringify(periods),
  fromDriver: (text) => JSON.parse(text),
});

/** Su orden no se guarda: va donde su primer hábito. */
export const groups = sqliteTable('habit_group', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  icon: text('icon').notNull(),
  color: text('color').notNull(),
});

export const habits = sqliteTable('habit', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  icon: text('icon').notNull(),
  color: text('color').notNull(),
  scheduleType: text('schedule_type', { enum: ['daily', 'days', 'weekly', 'monthly'] }).notNull(),
  scheduleDays: weekdays('schedule_days').notNull(),
  timesPerPeriod: integer('times_per_period').notNull(),
  /** Hora 'HH:MM' de su propio aviso; nula si usa los avisos generales. */
  reminderTime: text('reminder_time'),
  /** ¿Se puede recuperar otro día un fallo? Solo se usa con días concretos. */
  recoverable: integer('recoverable', { mode: 'boolean' }).notNull().default(true),
  sortOrder: integer('sort_order').notNull(),
  /** Primer día que toca. */
  createdAt: text('created_at').notNull(),
  /** Último día que toca; nulo si no termina. */
  endsOn: text('ends_on'),
  archivedAt: text('archived_at'),
  pauses: pauses('pauses').notNull().default([]),
  groupId: integer('group_id').references(() => groups.id, { onDelete: 'set null' }),
});

export const entries = sqliteTable(
  'entry',
  {
    habitId: integer('habit_id')
      .notNull()
      .references(() => habits.id, { onDelete: 'cascade' }),
    day: text('day').notNull(),
    /** Reservado para hábitos cuantitativos; hoy siempre es 1. */
    value: real('value').notNull().default(1),
    note: text('note'),
    /** Día anterior que recupera esta marca, si se hizo en uno que no tocaba; nulo si no recupera ninguno. */
    covers: text('covers'),
  },
  (table) => [primaryKey({ columns: [table.habitId, table.day] }), index('entry_day_idx').on(table.day)],
);

export const settings = sqliteTable('setting', {
  key: text('key').primaryKey(),
  /** Valor en JSON. */
  value: text('value').notNull(),
});
