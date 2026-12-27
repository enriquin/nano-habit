import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

/** Relleno que aparece al marcar. El contenedor tiene que recortar lo que sobresale. */
export function MarkFill({ color, marked }: { color: string; marked: boolean }) {
  // Reanimated se salta la animación si el sistema pide reducir el movimiento.
  const filled = useSharedValue(marked ? 1 : 0);
  useEffect(() => {
    filled.set(withTiming(marked ? 1 : 0, { duration: 160 }));
  }, [filled, marked]);
  const fill = useAnimatedStyle(() => ({
    opacity: filled.get(),
    transform: [{ scale: 0.6 + 0.4 * filled.get() }],
  }));
  return <Animated.View style={[styles.fill, { backgroundColor: color }, fill]} />;
}

const styles = StyleSheet.create({
  // Sobresale bajo el borde: si no, en las esquinas asoma el fondo.
  fill: { position: 'absolute', inset: -2 },
});
