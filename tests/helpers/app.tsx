import { renderRouter, screen } from 'expo-router/testing-library';

import * as client from '@/data/client';
import type { Repository } from '@/data/repository';

/** Arranca la app completa, con sus rutas reales, sobre el repositorio indicado. */
export async function renderApp(repository: Repository, initialUrl = '/') {
  jest.spyOn(client, 'openRepository').mockResolvedValue(repository);
  await renderRouter('./app', { initialUrl });
  await screen.findAllByRole('header');
}
