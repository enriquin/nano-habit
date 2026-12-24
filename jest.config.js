// Zona con cambio de hora, para que los tests lo cubran en cualquier máquina.
process.env.TZ = 'Europe/Madrid';

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  resolver: 'react-native-worklets/jest/resolver.js',
  setupFiles: ['react-native-gesture-handler/jestSetup'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  testMatch: ['<rootDir>/tests/**/*.test.ts?(x)'],
  // La primera ejecución transforma todo expo-router y puede superar los 5 s por defecto.
  testTimeout: 60000,
  collectCoverageFrom: ['src/**/*.{ts,tsx}', 'app/**/*.tsx'],
};
