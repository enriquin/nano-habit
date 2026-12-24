import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { deviceState } from './deviceState';
import type { ReminderPermission, ReminderPort } from './reminderPort';

const CHANNEL_ID = 'recordatorios';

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

/** Android 8+ exige un canal, y Android 13+ no muestra el diálogo de permiso hasta que existe uno. */
async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Recordatorios',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export const reminderPort: ReminderPort = {
  async permission() {
    return toPermission(await Notifications.getPermissionsAsync());
  },

  async requestPermission() {
    await ensureChannel();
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
    await ensureChannel();
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const { at, title, body } of reminders) {
      await Notifications.scheduleNotificationAsync({
        content: { title, body, sound: true },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL_ID },
      });
    }
  },
};
