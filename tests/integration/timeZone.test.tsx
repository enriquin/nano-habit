import { act } from 'expo-router/testing-library';
import * as Expo from 'expo';
import { AppState } from 'react-native';

import { renderApp } from '../helpers/app';
import { openTestRepository } from '../helpers/database';

jest.mock('expo', () => ({ ...jest.requireActual('expo'), reloadAppAsync: jest.fn() }));

it('al volver a la app en otra zona horaria se reinicia, y en la misma no', async () => {
  const listeners: ((state: 'active') => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    listeners.push(listener as (state: 'active') => void);
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
  const { repository } = await openTestRepository();
  await renderApp(repository);
  const comeBack = () => act(async () => listeners.forEach((listener) => listener('active')));

  await comeBack();
  expect(Expo.reloadAppAsync).not.toHaveBeenCalled();

  const options = { ...Intl.DateTimeFormat().resolvedOptions(), timeZone: 'America/New_York' };
  jest.spyOn(Intl, 'DateTimeFormat').mockReturnValue({ resolvedOptions: () => options } as Intl.DateTimeFormat);
  await comeBack();
  expect(Expo.reloadAppAsync).toHaveBeenCalledTimes(1);
  jest.restoreAllMocks();
});
