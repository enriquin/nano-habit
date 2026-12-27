import { renderRouter, screen } from 'expo-router/testing-library';

import * as client from '@/data/client';
import type { Repository } from '@/data/repository';
import { releases } from '@/domain/releases';
import { deviceState } from '@/platform/deviceState';

/**
 * Arranca la app completa, con sus rutas reales, sobre el repositorio indicado. Da por contestada la
 * pregunta del nombre, salvo que se pida la bienvenida, y por vistas las novedades, salvo con `updated`.
 */
export async function renderApp(repository: Repository, initialUrl = '/', { welcome = false, updated = false } = {}) {
  if (!updated) deviceState.set({ seenVersion: releases[0].version });
  if (!welcome && repository.settings().userName === null) repository.updateSettings({ userName: '' });
  jest.spyOn(client, 'openRepository').mockResolvedValue(repository);
  await renderRouter('./app', { initialUrl });
  await screen.findAllByRole('header');
}
