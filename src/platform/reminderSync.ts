import type { Repository } from '@/data/repository';
import { planReminders } from '@/domain/reminders';

import { crashReporter } from './crashReporter';
import { reminderPort } from './notifications';
import type { ReminderPort } from './reminderPort';

/**
 * Mantiene las notificaciones programadas al día con la base de datos.
 *
 * Una notificación local no puede evaluar condiciones al dispararse, así que se replanifica todo
 * en cada cambio, y se programa lo que sea distinto. Los cambios que llegan mientras se está
 * programando se agrupan en una sola pasada posterior, que lee el estado más reciente.
 */
export class ReminderSync {
  private stale = false;
  private running: Promise<void> | null = null;

  constructor(
    private readonly repository: Repository,
    private readonly port: ReminderPort,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** Pide una reprogramación. La promesa termina cuando no queda nada pendiente. */
  refresh = (): Promise<void> => {
    this.stale = true;
    this.running ??= this.run().finally(() => {
      this.running = null;
    });
    return this.running;
  };

  private async run() {
    while (this.stale) {
      this.stale = false;
      try {
        await this.schedule();
      } catch (error) {
        // Un fallo del sistema no debe impedir usar la app; se reintenta en el próximo cambio.
        console.warn('No se han podido programar los avisos', error);
        crashReporter.report(error);
      }
    }
  }

  private async schedule() {
    if (this.plan().length > 0 && (await this.port.permission()) === 'undetermined') {
      await this.port.requestPermission();
    }
    const allowed = (await this.port.permission()) === 'granted';
    // Se planifica después de las esperas para no programar un estado ya superado.
    await this.port.replaceAll(allowed ? this.plan() : []);
  }

  private plan() {
    const { repository, port } = this;
    return planReminders(
      { settings: repository.settings(), habits: repository.allHabits(), marks: repository.marks(), now: this.now() },
      port.capacity,
    );
  }
}

const syncs = new WeakMap<Repository, ReminderSync>();

/** La app y el widget comparten el mismo: dos a la vez se pisarían al programar. */
export function reminderSyncOf(repository: Repository): ReminderSync {
  const existing = syncs.get(repository);
  if (existing) return existing;
  const created = new ReminderSync(repository, reminderPort);
  syncs.set(repository, created);
  return created;
}

/** Reprograma sin pantalla delante: si aún no se ha pedido permiso, lo hará la app cuando se abra. */
export async function refreshReminders(repository: Repository): Promise<void> {
  if ((await reminderPort.permission()) !== 'undetermined') await reminderSyncOf(repository).refresh();
}
