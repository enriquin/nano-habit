import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { inkFor, useTheme } from './theme';

/** Barra decorativa: el valor se lee en el texto que la acompaña. */
export function ProgressBar({ value, color }: { value: number; color?: string }) {
  const { colors, scheme } = useTheme();
  const progress = useSharedValue(value);

  // Reanimated se salta la animación si el sistema pide reducir el movimiento.
  useEffect(() => {
    progress.set(withTiming(value, { duration: 250 }));
  }, [progress, value]);

  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));

  return (
    <View aria-hidden style={[styles.track, { backgroundColor: colors.track }]}>
      <Animated.View style={[styles.fill, { backgroundColor: inkFor(color ?? colors.accent, scheme) }, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
});
