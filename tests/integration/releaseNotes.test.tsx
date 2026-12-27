import Constants from 'expo-constants';
import { act, fireEvent, screen } from 'expo-router/testing-library';

import { releases } from '@/domain/releases';
import { deviceState } from '@/platform/deviceState';

import { renderApp } from '../helpers/app';
import { openTestRepository } from '../helpers/database';

const original = [...releases];
const config = Constants.expoConfig!;
const version = config.version;

beforeEach(() => {
  releases.splice(0, releases.length, { version: '1.2.0', changes: ['Dos'] }, { version: '1.1.0', changes: ['Uno'] });
  config.version = '1.2.0';
  deviceState.set({ seenVersion: undefined });
});
afterEach(() => {
  releases.splice(0, releases.length, ...original);
  config.version = version;
});

const title = 'Novedades de la versión 1.2.0';

it('al actualizar desde la 1.0.0 enseña las novedades una sola vez', async () => {
  const { repository } = await openTestRepository();
  await renderApp(repository, '/', { updated: true });
  expect(screen.getByText(title)).toBeOnTheScreen();
  expect(screen.getByText('Dos')).toBeOnTheScreen();
  expect(screen.getByText('Uno')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Entendido' }));
  expect(screen.queryByText(title)).toBeNull();

  await screen.unmount();
  await renderApp(repository, '/', { updated: true });
  expect(screen.queryByText(title)).toBeNull();
});

it('si ya había visto una versión, enseña solo lo posterior', async () => {
  deviceState.set({ seenVersion: '1.1.0' });
  const { repository } = await openTestRepository();
  await renderApp(repository, '/', { updated: true });
  expect(screen.getByText('Dos')).toBeOnTheScreen();
  expect(screen.queryByText('Uno')).toBeNull();
});

it('en una instalación nueva no sale, ni después de la bienvenida ni al volver a abrir', async () => {
  const { repository } = await openTestRepository();
  await renderApp(repository, '/', { welcome: true, updated: true });
  await fireEvent.press(screen.getByRole('button', { name: 'Seguir sin nombre' }));
  await act(async () => {});
  expect(screen.queryByText(title)).toBeNull();

  await screen.unmount();
  await renderApp(repository, '/', { updated: true });
  expect(screen.queryByText(title)).toBeNull();
});
