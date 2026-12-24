/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));

// Skia dibuja en nativo; aquí basta con poder contar lo que se le pide pintar.
jest.mock('@shopify/react-native-skia', () => {
  const { View } = require('react-native');
  return { Canvas: View, RoundedRect: View };
});

export {};
