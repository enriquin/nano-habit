import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useRepository } from '@/data/hooks';
import { useToday } from '@/ui/useToday';

import { refreshWidgets } from './sync';

/** Actualiza los widgets al arrancar, al cambiar de día, al salir y volver a la app y con cada cambio en los datos. */
export function useWidgetSync() {
  const repository = useRepository();
  const today = useToday();

  useEffect(() => {
    const refresh = () => {
      refreshWidgets(repository);
    };
    refresh();
    const unsubscribe = repository.subscribe(refresh);
    const subscription = AppState.addEventListener('change', refresh);
    return () => {
      unsubscribe();
      subscription.remove();
    };
  }, [repository, today]);
}
