import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { markFeedback } from '@/platform/haptics';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
}));

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

it.each(['ios', 'android'] as const)('en %s vibra más al marcar que al quitar la marca', (os) => {
  jest.replaceProperty(Platform, 'OS', os);
  markFeedback(true);
  expect(Haptics.impactAsync).toHaveBeenLastCalledWith('medium');
  markFeedback(false);
  expect(Haptics.impactAsync).toHaveBeenLastCalledWith('light');
});

it('en la web no vibra', () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  markFeedback(true);
  expect(Haptics.impactAsync).not.toHaveBeenCalled();
});

it('un dispositivo sin vibración no provoca errores', async () => {
  jest.mocked(Haptics.impactAsync).mockRejectedValueOnce(new Error('sin motor'));
  expect(() => markFeedback(true)).not.toThrow();
  await Promise.resolve();
});
