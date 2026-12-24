import { renderRouter, screen, fireEvent } from 'expo-router/testing-library';

it('arranca en Hoy y navega entre las tres pestañas', async () => {
  await renderRouter('./app');
  expect(await screen.findByRole('header', { name: 'Hoy' })).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('Estadísticas, pestaña 2 de 3'));
  expect(await screen.findByRole('header', { name: 'Estadísticas' })).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('Ajustes, pestaña 3 de 3'));
  expect(await screen.findByRole('header', { name: 'Ajustes' })).toBeOnTheScreen();
});
