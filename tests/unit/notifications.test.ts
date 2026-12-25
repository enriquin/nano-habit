import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Reminder } from '@/domain/reminders';
import { deviceState } from '@/platform/deviceState';

const { reminderPort } = jest.requireActual<typeof import('@/platform/notifications')>('@/platform/notifications');

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExactAlarmPermissionsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  AndroidImportance: { DEFAULT: 5, HIGH: 6 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date', CALENDAR: 'calendar' },
}));

const mocked = jest.mocked(Notifications);
const status = (value: object) => value as Notifications.NotificationPermissionsStatus;

afterEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  deviceState.set({ remindersAsked: undefined });
});

/** Lo que el sistema tiene programado, y las órdenes que ha recibido. */
let pending: Map<string, Date>;
let log: string[];
const failing = new Set<string>();

beforeEach(() => {
  pending = new Map();
  log = [];
  failing.clear();
  mocked.getAllScheduledNotificationsAsync.mockImplementation(async () =>
    [...pending.keys()].map((identifier) => ({ identifier }) as Notifications.NotificationRequest),
  );
  mocked.cancelScheduledNotificationAsync.mockImplementation(async (id) => {
    log.push(`quita ${pending.get(id)?.getDate()}`);
    pending.delete(id);
  });
  mocked.scheduleNotificationAsync.mockImplementation(async ({ identifier, content, trigger }) => {
    if (failing.has(content.title!)) throw new Error('fallo del sistema');
    const { year, month, day, hour, minute } = trigger as Notifications.CalendarTriggerInput;
    const date = (trigger as { date?: Date }).date ?? new Date(year!, month! - 1, day, hour, minute);
    log.push(`pone ${date.getDate()}`);
    pending.set(identifier!, date);
    return identifier!;
  });
});

const night = (day: number, title = 'Leer'): Reminder => ({ kind: 'night', at: new Date(2026, 11, day, 22), title, body: '' });

it('en iOS da la fecha por partes, para que no dependa de la zona horaria', async () => {
  await reminderPort.replaceAll([night(24)]);
  expect(mocked.scheduleNotificationAsync.mock.calls[0][0].trigger).toEqual({
    type: 'calendar', repeats: false, year: 2026, month: 12, day: 24, hour: 22, minute: 0,
  });
});

it('en Android programa cada aviso en su instante exacto', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await reminderPort.replaceAll([night(24)]);
  expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith({
    identifier: expect.not.stringContaining('Leer'),
    content: { title: 'Leer', body: '', sound: true },
    trigger: { type: 'date', date: new Date(2026, 11, 24, 22), channelId: 'recordatorios' },
  });
});

it('solo toca lo que cambia, por orden de fecha', async () => {
  await reminderPort.replaceAll([night(24), night(25), night(26), night(27)]);
  log = [];
  await reminderPort.replaceAll([night(24), night(25), night(26), night(27)]);
  expect(log).toEqual([]);

  await reminderPort.replaceAll([night(25, 'Correr'), night(26), night(27, 'Correr')]);
  expect(log).toEqual(['quita 24', 'quita 25', 'pone 25', 'quita 27', 'pone 27']);
});

it('libera primero el sitio de los que sobran al final y los de versiones anteriores', async () => {
  await reminderPort.replaceAll([night(24), night(30)]);
  pending.set('3f2b8c1e-uuid', new Date(2026, 11, 28));
  log = [];
  await reminderPort.replaceAll([night(24), night(25)]);
  expect(log.sort()).toEqual(['pone 25', 'quita 28', 'quita 30']);
  expect(mocked.scheduleNotificationAsync.mock.invocationCallOrder.at(-1)).toBeGreaterThan(
    mocked.cancelScheduledNotificationAsync.mock.invocationCallOrder.at(-1)!,
  );

  await reminderPort.replaceAll([]);
  expect(pending.size).toBe(0);
});

it('si uno falla programa los demás, avisa del error y lo reintenta', async () => {
  failing.add('Correr');
  const reminders = [night(24), night(25, 'Correr'), night(26)];
  await expect(reminderPort.replaceAll(reminders)).rejects.toThrow('fallo del sistema');
  expect(log).toEqual(['pone 24', 'pone 26']);

  failing.clear();
  await reminderPort.replaceAll(reminders);
  expect(log).toEqual(['pone 24', 'pone 26', 'pone 25']);
});

it('los hábitos con hora propia usan su canal y su sonido', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const at = new Date(2026, 11, 24, 14, 30);
  await reminderPort.replaceAll([{ kind: 'habit', at, title: 'Medicación', body: '' }]);
  expect(mocked.setNotificationChannelAsync).toHaveBeenCalledWith(
    'recordatorios-con-hora',
    expect.objectContaining({ importance: 6, sound: 'recordatorio.wav' }),
  );
  expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith({
    identifier: expect.any(String),
    content: { title: 'Medicación', body: '', sound: 'recordatorio.wav' },
    trigger: { type: 'date', date: at, channelId: 'recordatorios-con-hora' },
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

// Lo que devuelve Android 13+ en una instalación nueva, y también tras el primer «no».
const androidDenied = status({ granted: false, status: 'denied', canAskAgain: true });

it('en Android distingue «no se ha pedido» de «ha dicho que no»', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  mocked.getPermissionsAsync.mockResolvedValue(androidDenied);
  mocked.requestPermissionsAsync.mockResolvedValue(androidDenied);

  expect(await reminderPort.permission()).toBe('undetermined');
  expect(await reminderPort.requestPermission()).toBe('denied');
  expect(await reminderPort.permission()).toBe('denied');
});

it('en Android 12 y anteriores no hay diálogo: apagadas es denegado', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  mocked.getPermissionsAsync.mockResolvedValue(status({ granted: false, status: 'denied', canAskAgain: false }));
  expect(await reminderPort.permission()).toBe('denied');
});

it('solo Android puede retrasar los avisos', async () => {
  expect(await reminderPort.exact()).toBe(true);
  jest.replaceProperty(Platform, 'OS', 'android');
  mocked.getExactAlarmPermissionsAsync.mockResolvedValue(androidDenied);
  expect(await reminderPort.exact()).toBe(false);
});
