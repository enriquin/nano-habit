import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { deviceState } from './deviceState';
import type { Reminder } from '@/domain/reminders';

import type { ReminderPermission, ReminderPort } from './reminderPort';

const CHANNEL_ID = 'recordatorios';

/**
 * Los hábitos con hora propia suenan más y salen en pantalla. Van en otro canal porque Android no
 * deja cambiar el sonido de uno ya creado, y así el usuario puede ajustarlos por separado.
 */
const TIMED_CHANNEL_ID = 'recordatorios-con-hora';
const TIMED_SOUND = 'recordatorio.wav';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function toPermission({ granted, canAskAgain, status, ios }: Notifications.NotificationPermissionsStatus): ReminderPermission {
  if (granted || ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return 'granted';
  if (!canAskAgain) return 'denied';
  // Desde Android 13 consta como denegado aunque nunca se haya pedido: solo la app sabe si lo pidió.
  if (Platform.OS === 'android') return deviceState.get().remindersAsked ? 'denied' : 'undetermined';
  return status === 'undetermined' ? 'undetermined' : 'denied';
}

/** Android 8+ exige canales, y Android 13+ no muestra el diálogo de permiso hasta que existe uno. */
async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Recordatorios',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync(TIMED_CHANNEL_ID, {
    name: 'Recordatorios con hora',
    importance: Notifications.AndroidImportance.HIGH,
    sound: TIMED_SOUND,
    vibrationPattern: [0, 300, 200, 300],
  });
}

/**
 * El identificador sale del contenido: si no ha cambiado nada, el aviso ya programado sirve. Va
 * resumido para que los nombres de los hábitos no puedan acabar en el mensaje de un error.
 */
const idOf = ({ kind, at, title, body }: Reminder) => `${at.getTime()}|${kind}|${hash(JSON.stringify([title, body]))}`;

/** Instante de un aviso programado; 0 si lo programó una versión anterior de la app. */
const timeOf = (id: string) => (/^\d+\|/.test(id) ? parseInt(id, 10) : 0);

/** FNV-1a de 32 bits. Basta para distinguir los textos de un mismo instante. */
function hash(text: string): string {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
  return (value >>> 0).toString(36);
}

/**
 * iOS recibe la fecha por partes, y así el aviso sale a esa hora local aunque se viaje a otra zona. Android
 * solo admite un instante: allí se corrige al volver a abrir la app.
 */
function triggerAt(date: Date, channelId: string): Notifications.SchedulableNotificationTriggerInput {
  const { DATE, CALENDAR } = Notifications.SchedulableTriggerInputTypes;
  if (Platform.OS !== 'ios') return { type: DATE, date, channelId };
  return {
    type: CALENDAR,
    repeats: false,
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour: date.getHours(),
    minute: date.getMinutes(),
  };
}

function schedule(reminder: Reminder) {
  const { kind, at, title, body } = reminder;
  const timed = kind === 'habit';
  return Notifications.scheduleNotificationAsync({
    identifier: idOf(reminder),
    content: { title, body, sound: timed ? TIMED_SOUND : true },
    trigger: triggerAt(at, timed ? TIMED_CHANNEL_ID : CHANNEL_ID),
  });
}

export const reminderPort: ReminderPort = {
  // iOS solo conserva 64. Android admite 500 alarmas por aplicación.
  capacity: Platform.OS === 'android' ? 400 : 60,

  async permission() {
    return toPermission(await Notifications.getPermissionsAsync());
  },

  async requestPermission() {
    await ensureChannels();
    const answer = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
    deviceState.set({ remindersAsked: true });
    return toPermission(answer);
  },

  async exact() {
    if (Platform.OS !== 'android') return true;
    return (await Notifications.getExactAlarmPermissionsAsync()).granted;
  },

  async requestExact() {
    await Notifications.requestExactAlarmPermissionsAsync();
  },

  async replaceAll(reminders) {
    await ensureChannels();
    const wanted = new Set(reminders.map(idOf));
    const pending = new Set((await Notifications.getAllScheduledNotificationsAsync()).map(({ identifier }) => identifier));
    const end = reminders.at(-1)?.at.getTime() ?? 0;

    // Lo que sobra al final se quita primero, para no pasarse de lo que admite el sistema. El resto
    // va por orden de fecha: si se cierra la app a medias, los avisos lejanos siguen programados.
    const changes = [
      ...[...pending]
        .filter((id) => !wanted.has(id))
        .map((id) => ({
          at: timeOf(id) > end ? 0 : timeOf(id),
          apply: (): Promise<unknown> => Notifications.cancelScheduledNotificationAsync(id),
        })),
      ...reminders
        .filter((reminder) => !pending.has(idOf(reminder)))
        .map((reminder) => ({ at: reminder.at.getTime(), apply: (): Promise<unknown> => schedule(reminder) })),
    ].sort((a, b) => a.at - b.at);

    // Un fallo no debe dejar sin programar los demás.
    const errors: unknown[] = [];
    for (const { apply } of changes) await apply().catch((error) => errors.push(error));
    if (errors.length > 0) throw errors[0];
  },
};
