import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Vibración al tocar un hábito: más firme al marcarlo que al quitar la marca. En Android usa el motor
 * directamente, porque los efectos del sistema (`performAndroidHapticsAsync`) apenas se notan en
 * muchos móviles. En dispositivos sin vibración no hace nada.
 */
export function markFeedback(marked: boolean) {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(marked ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}
