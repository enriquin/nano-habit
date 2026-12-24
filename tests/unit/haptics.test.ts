import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { tapFeedback } from '@/platform/haptics';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => {}),
  performAndroidHapticsAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: 'light' },
  AndroidHaptics: { Context_Click: 'context-click' },
}));

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

it.each([
  ['ios', 1, 0],
  ['android', 0, 1],
  ['web', 0, 0],
] as const)('en %s usa la vibración que corresponde', (os, ios, android) => {
  jest.replaceProperty(Platform, 'OS', os);
  tapFeedback();
  expect(Haptics.impactAsync).toHaveBeenCalledTimes(ios);
  expect(Haptics.performAndroidHapticsAsync).toHaveBeenCalledTimes(android);
});

it('un dispositivo sin vibración no provoca errores', async () => {
  jest.mocked(Haptics.impactAsync).mockRejectedValueOnce(new Error('sin motor'));
  expect(() => tapFeedback()).not.toThrow();
  await Promise.resolve();
});
