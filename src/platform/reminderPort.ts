import type { Reminder } from '@/domain/reminders';

export type ReminderPermission = 'granted' | 'denied' | 'undetermined';

/** Lo que la app necesita del sistema de notificaciones. */
export interface ReminderPort {
  /** Cuántos avisos pendientes admite el sistema, con algo de margen. */
  readonly capacity: number;
  permission(): Promise<ReminderPermission>;
  requestPermission(): Promise<ReminderPermission>;
  /** ¿Llegan los avisos a su hora? Si no, Android puede retrasarlos hasta una hora. */
  exact(): Promise<boolean>;
  /** Abre el ajuste del sistema que permite la hora exacta. */
  requestExact(): Promise<void>;
  /** Deja pendientes justo estos avisos, que vienen por orden de fecha. */
  replaceAll(reminders: Reminder[]): Promise<void>;
  /**
   * Avisa al pulsar un recordatorio, con los hábitos por los que era. También del que ha abierto la app.
   * Devuelve cómo dejar de escuchar.
   */
  onOpened(listener: (habitIds: number[]) => void): () => void;
}
