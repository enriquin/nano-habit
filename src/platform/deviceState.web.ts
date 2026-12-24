import type { DeviceState } from './deviceStateShape';

/** La web solo se usa para desarrollar: basta con recordarlo mientras está abierta. */
let state: DeviceState = {};
const listeners = new Set<() => void>();

export const deviceState = {
  get: (): DeviceState => state,
  set(changes: DeviceState) {
    state = { ...state, ...changes };
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
