import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useRepository } from '@/data/hooks';

import { reminderPort } from './notifications';
import type { ReminderPermission } from './reminderPort';
import { ReminderSync } from './reminderSync';

/** Reprograma los avisos al arrancar, al volver a la app y con cada cambio en los datos. */
export function useReminderSync() {
  const repository = useRepository();

  useEffect(() => {
    const { refresh } = new ReminderSync(repository, reminderPort);
    refresh();
    const unsubscribe = repository.subscribe(refresh);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      unsubscribe();
      subscription.remove();
    };
  }, [repository]);
}

/** Permiso actual. Se relee al volver a la app, también tras el diálogo del sistema. */
export function useReminderPermission(): ReminderPermission | undefined {
  const [permission, setPermission] = useState<ReminderPermission>();

  useEffect(() => {
    const read = () => {
      reminderPort.permission().then(setPermission, () => setPermission(undefined));
    };
    read();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') read();
    });
    return () => subscription.remove();
  }, []);

  return permission;
}
