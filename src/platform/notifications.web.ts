import type { ReminderPort } from './reminderPort';

/** La web solo se usa para desarrollar y no puede programar avisos locales. */
export const reminderPort: ReminderPort = {
  capacity: 0,
  permission: async () => 'granted',
  requestPermission: async () => 'granted',
  exact: async () => true,
  requestExact: async () => {},
  replaceAll: async () => {},
  onOpened: () => () => {},
};
