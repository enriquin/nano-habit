import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const { reminderPort } = jest.requireActual<typeof import('@/platform/notifications')>('@/platform/notifications');

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  AndroidImportance: { DEFAULT: 5 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

const mocked = jest.mocked(Notifications);
const status = (value: object) => value as Notifications.NotificationPermissionsStatus;

afterEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

it('cancela lo pendiente antes de programar, en orden y con fecha exacta', async () => {
  const order: string[] = [];
  mocked.cancelAllScheduledNotificationsAsync.mockImplementation(async () => void order.push('cancelar'));
  mocked.scheduleNotificationAsync.mockImplementation(async ({ content }) => `${order.push(String(content.title))}`);
  const at = new Date(2026, 11, 24, 22);

  await reminderPort.replaceAll([
    { kind: 'night', at, title: 'uno', body: 'Leer' },
    { kind: 'morning', at, title: 'dos', body: '' },
  ]);

  expect(order).toEqual(['cancelar', 'uno', 'dos']);
  expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith({
    content: { title: 'uno', body: 'Leer', sound: true },
    trigger: { type: 'date', date: at, channelId: 'recordatorios' },
  });
});

it('en Android crea el canal antes de pedir permiso', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  mocked.requestPermissionsAsync.mockResolvedValue(status({ granted: true, status: 'granted' }));
  expect(await reminderPort.requestPermission()).toBe('granted');
  expect(mocked.setNotificationChannelAsync.mock.invocationCallOrder[0]).toBeLessThan(
    mocked.requestPermissionsAsync.mock.invocationCallOrder[0],
  );
});

it.each([
  [{ granted: true, status: 'granted' }, 'granted'],
  [{ granted: false, status: 'undetermined', canAskAgain: true, ios: { status: 3 } }, 'granted'],
  [{ granted: false, status: 'undetermined', canAskAgain: true }, 'undetermined'],
  [{ granted: false, status: 'denied', canAskAgain: false }, 'denied'],
])('interpreta el permiso %j como %s', async (value, expected) => {
  mocked.getPermissionsAsync.mockResolvedValue(status(value));
  expect(await reminderPort.permission()).toBe(expected);
});
