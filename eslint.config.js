const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', 'coverage/*', 'drizzle/*', '.expo/*', 'android/*', 'ios/*'] },
  {
    // TypeScript ya lo comprueba, y la regla no reconoce los enums de expo-notifications.
    files: ['**/*.ts', '**/*.tsx'],
    rules: { 'import/namespace': 'off' },
  },
  {
    // El dominio es TypeScript puro: ni React ni APIs nativas ni capas superiores.
    files: ['src/domain/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['react', 'react-native', 'expo*', 'drizzle-orm*', '@/data/*', '@/ui/*', '@/platform/*'] },
      ],
    },
  },
]);
