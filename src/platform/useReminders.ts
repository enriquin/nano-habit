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

/** Lee algo del sistema, y lo relee al volver a la app: también tras un diálogo o los ajustes. */
function useSystemValue<T>(read: () => Promise<T>): T | undefined {
  const [value, setValue] = useState<T>();

  useEffect(() => {
    const refresh = () => {
      read().then(setValue, () => setValue(undefined));
    };
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [read]);

  return value;
}

export const useReminderPermission = (): ReminderPermission | undefined => useSystemValue(reminderPort.permission);

/** ¿Llegan los avisos a su hora? */
export const useExactReminders = (): boolean | undefined => useSystemValue(reminderPort.exact);
