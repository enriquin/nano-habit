import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Toque breve al marcar o desmarcar. En dispositivos sin vibración no hace nada. */
export function tapFeedback() {
  if (Platform.OS === 'web') return;
  const feedback =
    Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Context_Click)
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  feedback.catch(() => {});
}
