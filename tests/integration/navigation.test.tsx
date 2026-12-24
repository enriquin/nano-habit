import { fireEvent, screen } from 'expo-router/testing-library';

import { renderApp } from '../helpers/app';
import { openTestRepository } from '../helpers/database';

it('arranca en Hoy y navega entre las tres pestañas', async () => {
  const { repository } = await openTestRepository();
  await renderApp(repository);
  expect(screen.getByRole('header', { name: 'Hoy' })).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('Estadísticas, pestaña 2 de 3'));
  expect(await screen.findByRole('header', { name: 'Estadísticas' })).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('Ajustes, pestaña 3 de 3'));
  expect(await screen.findByRole('header', { name: 'Ajustes' })).toBeOnTheScreen();
});
