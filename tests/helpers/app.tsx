import { renderRouter, screen } from 'expo-router/testing-library';

import * as client from '@/data/client';
import type { Repository } from '@/data/repository';

/**
 * Arranca la app completa, con sus rutas reales, sobre el repositorio indicado. Da por contestada la
 * pregunta del nombre, salvo que se pida la bienvenida.
 */
export async function renderApp(repository: Repository, initialUrl = '/', { welcome = false } = {}) {
  if (!welcome && repository.settings().userName === null) repository.updateSettings({ userName: '' });
  jest.spyOn(client, 'openRepository').mockResolvedValue(repository);
  await renderRouter('./app', { initialUrl });
  await screen.findAllByRole('header');
}
