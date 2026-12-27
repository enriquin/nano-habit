import type { Reminder } from '@/domain/reminders';
import type { ReminderPermission, ReminderPort } from '@/platform/reminderPort';

/** Sistema de notificaciones en memoria. `scheduled` es lo que quedaría pendiente. */
export class FakePort implements ReminderPort {
  capacity = 400;
  status: ReminderPermission = 'granted';
  answer: ReminderPermission = 'granted';
  scheduled: Reminder[] = [];
  requests = 0;
  replacements = 0;

  punctual = true;

  permission = async () => this.status;

  requestPermission = async () => {
    this.requests += 1;
    this.status = this.answer;
    return this.status;
  };

  exact = async () => this.punctual;

  requestExact = async () => {
    this.punctual = true;
  };

  private listener?: (habitIds: number[]) => void;

  /** Aviso que ha abierto la app: se entrega en cuanto alguien escucha, como en el móvil. */
  launchedBy: number[] | null = null;

  onOpened = (listener: (habitIds: number[]) => void) => {
    this.listener = listener;
    if (this.launchedBy) listener(this.launchedBy);
    this.launchedBy = null;
    return () => {
      this.listener = undefined;
    };
  };

  /** Simula que se pulsa un aviso de esos hábitos. */
  open = (habitIds: number[]) => this.listener?.(habitIds);

  replaceAll = async (reminders: Reminder[]) => {
    this.replacements += 1;
    this.scheduled = reminders;
  };
}

/** El que usa la app en los tests de integración. Cada archivo de test tiene el suyo. */
export const fakePort = new FakePort();
