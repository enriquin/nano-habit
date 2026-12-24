import type { Reminder } from '@/domain/reminders';

export type ReminderPermission = 'granted' | 'denied' | 'undetermined';

/** Lo que la app necesita del sistema de notificaciones. */
export interface ReminderPort {
  permission(): Promise<ReminderPermission>;
  requestPermission(): Promise<ReminderPermission>;
  /** ¿Llegan los avisos a su hora? Si no, Android puede retrasarlos hasta una hora. */
  exact(): Promise<boolean>;
  /** Abre el ajuste del sistema que permite la hora exacta. */
  requestExact(): Promise<void>;
  /** Cancela todo lo pendiente y programa esta lista. */
  replaceAll(reminders: Reminder[]): Promise<void>;
}
