import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import * as client from '@/data/client';
import { crashReporter } from '@/platform/crashReporter';

import { openTestRepository } from '../helpers/database';

it('si no se abre la base de datos lo explica en español, informa del fallo y deja reintentar', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  const { repository } = await openTestRepository();
  repository.updateSettings({ userName: 'Fernando' });
  const error = new Error('disco lleno');
  jest.spyOn(client, 'openRepository').mockRejectedValueOnce(error).mockResolvedValue(repository);

  await renderRouter('./app', { initialUrl: '/' });
  expect(await screen.findByRole('header', { name: 'Algo ha fallado' })).toBeOnTheScreen();
  expect(crashReporter.report).toHaveBeenCalledWith(error);

  await fireEvent.press(screen.getByRole('button', { name: 'Volver a intentarlo' }));
  expect(await screen.findByRole('header', { name: 'Hola Fernando' })).toBeOnTheScreen();
  log.mockRestore();
});
