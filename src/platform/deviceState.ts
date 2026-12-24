import { File, Paths } from 'expo-file-system';

import { parseDeviceState, type DeviceState } from './deviceStateShape';

/**
 * Lo que pertenece a esta instalación y no a los datos del usuario: no se exporta ni entra en la
 * copia de Android, que solo incluye `files/SQLite`.
 */
const file = () => new File(Paths.document, 'dispositivo.json');

let state: DeviceState | undefined;
const listeners = new Set<() => void>();

function read(): DeviceState {
  try {
    return parseDeviceState(file().textSync());
  } catch {
    return {};
  }
}

export const deviceState = {
  get: (): DeviceState => (state ??= read()),
  set(changes: DeviceState) {
    state = { ...deviceState.get(), ...changes };
    listeners.forEach((listener) => listener());
    const target = file();
    target.create({ overwrite: true });
    target.write(JSON.stringify(state));
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
