import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { deviceState } from './deviceState';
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

export const reminderPort: ReminderPort = {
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
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const { kind, at, title, body } of reminders) {
      const timed = kind === 'habit';
      await Notifications.scheduleNotificationAsync({
        content: { title, body, sound: timed ? TIMED_SOUND : true },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: timed ? TIMED_CHANNEL_ID : CHANNEL_ID },
      });
    }
  },
};
