import type { Reminder } from '@/domain/reminders';

export type ReminderPermission = 'granted' | 'denied' | 'undetermined';

/** Lo que la app necesita del sistema de notificaciones. */
export interface ReminderPort {
  permission(): Promise<ReminderPermission>;
  requestPermission(): Promise<ReminderPermission>;
  /** Cancela todo lo pendiente y programa esta lista. */
  replaceAll(reminders: Reminder[]): Promise<void>;
}
