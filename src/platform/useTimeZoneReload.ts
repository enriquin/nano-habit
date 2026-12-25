import { reloadAppAsync } from 'expo';
import { useEffect } from 'react';
import { AppState } from 'react-native';

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * Reinicia la app si al volver a ella el móvil está en otra zona horaria. Hermes se queda con la zona del
 * arranque: sin esto, «hoy» y las horas de los avisos seguirían siendo los del lugar de origen.
 */
export function useTimeZoneReload() {
  useEffect(() => {
    const initial = timeZone();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && timeZone() !== initial) reloadAppAsync('Ha cambiado la zona horaria');
    });
    return () => subscription.remove();
  }, []);
}
