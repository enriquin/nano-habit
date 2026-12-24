import { Observe, type ObserveConfig } from 'expo-observe';

import { cleanError } from '@/domain/crash';

/**
 * Solo errores: con `sampleRate: 0` no se envía ninguna métrica de uso ni de rendimiento. La lista de
 * métricas ignoradas lo repite por si cambiara el muestreo.
 */
export const ONLY_ERRORS: ObserveConfig = {
  sampleRate: 0,
  errorSampleRate: 1,
  networkTraces: false,
  ignoredMetrics: [
    'expo.app_startup.tti',
    'expo.app_startup.ttr',
    'expo.app_startup.cold_launch_time',
    'expo.app_startup.warm_launch_time',
    'expo.app_startup.bundle_load_time',
    'expo.updates.download_time',
    'expo.navigation.cold_ttr',
    'expo.navigation.warm_ttr',
    'expo.navigation.tti',
  ],
};

// Observe instala su gestor al importarse. Este queda por delante y le pasa el error ya limpio.
if (typeof ErrorUtils !== 'undefined') {
  const next = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, isFatal) => next?.(cleanError(error), isFatal));
}

export const crashReporter = {
  /** Sin permiso, Observe no guarda ni envía nada, y borra lo que tuviera. */
  async setConsent(granted: boolean): Promise<void> {
    if (!granted) return Observe.setConsent('not-granted');
    // Sin permiso, `configure` no se guarda, y sin configuración Observe lo envía todo. Por eso va
    // antes, para los siguientes arranques, y justo después de concederlo.
    Observe.configure(ONLY_ERRORS);
    await Observe.setConsent('granted');
    Observe.configure(ONLY_ERRORS);
  },
  /** Un error que la app ha recogido. Sin permiso, Observe lo descarta. */
  report(error: unknown): void {
    Observe.reportError(cleanError(error));
  },
};
