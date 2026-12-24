import { useSyncExternalStore } from 'react';

import { crashReporter } from './crashReporter';
import { deviceState } from './deviceState';

/** Aplica en cada arranque lo que contestó el usuario. Mientras no conteste, no se activa nada. */
export async function startCrashReports(): Promise<void> {
  const { crashReports } = deviceState.get();
  if (crashReports === undefined) return;
  try {
    await crashReporter.setConsent(crashReports);
  } catch (error) {
    console.warn('No se ha podido aplicar el permiso de los informes de fallos', error);
  }
}

/** Guarda la respuesta. Un «sí» solo consta cuando el sistema lo ha aceptado; un «no», siempre. */
export async function answerCrashReports(granted: boolean): Promise<void> {
  if (!granted) deviceState.set({ crashReports: false });
  try {
    await crashReporter.setConsent(granted);
    if (granted) deviceState.set({ crashReports: true });
  } catch (error) {
    console.warn('No se ha podido cambiar el permiso de los informes de fallos', error);
  }
}

/** `undefined` si todavía no ha contestado. */
export function useCrashReports(): boolean | undefined {
  const read = () => deviceState.get().crashReports;
  return useSyncExternalStore(deviceState.subscribe, read, read);
}
