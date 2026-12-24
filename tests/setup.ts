/* eslint-disable @typescript-eslint/no-require-imports */
// El simulador que trae Reanimated 4 falla al cargarse en Jest, y el de expo-router, que lo usa,
// lo oculta devolviendo un módulo vacío. Este aplica los valores al instante, sin animar.
jest.mock('react-native-reanimated/mock', () => {
  const { View } = require('react-native');
  const { useState } = require('react');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (component: unknown) => component },
    useSharedValue: (initial: unknown) =>
      useState(() => {
        let value = initial;
        return { get: () => value, set: (next: unknown) => (value = next) };
      })[0],
    useAnimatedStyle: (style: () => object) => style(),
    withTiming: (value: unknown) => value,
  };
});

// Skia dibuja en nativo; aquí basta con poder contar lo que se le pide pintar.
jest.mock('@shopify/react-native-skia', () => {
  const { View } = require('react-native');
  return { Canvas: View, RoundedRect: View };
});

// Sistema de notificaciones falso, compartido con los tests a través de helpers/reminders.
jest.mock('@/platform/notifications', () => ({ reminderPort: require('./helpers/reminders').fakePort }));

// Los informes de fallos y el estado del dispositivo dependen de módulos nativos.
jest.mock('@/platform/crashReporter', () => ({
  crashReporter: { setConsent: jest.fn(async () => {}), report: jest.fn() },
}));
jest.mock('@/platform/deviceState', () => jest.requireActual('@/platform/deviceState.web'));

export {};
