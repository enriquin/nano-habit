export type DeviceState = {
  /** Ya se ha enseñado el diálogo de notificaciones. */
  remindersAsked?: boolean;
  /** Respuesta a los informes de fallos. Sin valor, todavía no ha contestado. */
  crashReports?: boolean;
};

export function parseDeviceState(text: string): DeviceState {
  const raw: unknown = JSON.parse(text);
  if (typeof raw !== 'object' || raw === null) return {};
  const { remindersAsked, crashReports } = raw as Record<string, unknown>;
  return {
    ...(typeof remindersAsked === 'boolean' && { remindersAsked }),
    ...(typeof crashReports === 'boolean' && { crashReports }),
  };
}
