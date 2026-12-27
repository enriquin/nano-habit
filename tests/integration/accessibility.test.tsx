import { screen } from 'expo-router/testing-library';
import type { TestInstance } from 'test-renderer';

import { renderApp } from '../helpers/app';
import { openTestRepository } from '../helpers/database';
import { draft } from '../helpers/habits';

const TODAY = '2026-12-24';

beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 11, 24, 12) }));
afterEach(() => jest.useRealTimers());

/** Texto que leería un lector de pantalla: la etiqueta o, si no hay, el contenido. */
const textOf = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : (node.props.accessibilityLabel ?? node.props['aria-label'] ?? node.children.map(textOf).join(' '));

it.each(['/', '/stats', '/settings', '/archived', '/order', '/habit/new', '/habit/1', '/group/new', '/group/1', '/group/1/edit'])(
  'en %s todos los controles tienen nombre y hay un encabezado',
  async (url) => {
    const { repository } = await openTestRepository();
    repository.createHabit(draft(), TODAY);
    repository.createGroup({ name: 'Grupo', icon: 'pill', color: '#FF8FA3' }, [1]);
    repository.archiveHabit(repository.createHabit(draft({ name: 'Archivado' }), TODAY), TODAY);
    await renderApp(repository, url);

    const controls = (['button', 'checkbox', 'switch', 'radio', 'tab'] as const).flatMap((role) => screen.queryAllByRole(role));
    expect(controls.length).toBeGreaterThan(0);
    expect(controls.filter((control) => textOf(control).trim() === '')).toEqual([]);
    expect(screen.getAllByRole('header').length).toBeGreaterThan(0);
  },
);

it('en la vista de iconos todos los controles tienen nombre', async () => {
  const { repository } = await openTestRepository();
  repository.createHabit(draft(), TODAY);
  repository.updateSettings({ todayView: 'icons' });
  await renderApp(repository);
  const controls = (['button', 'checkbox', 'tab'] as const).flatMap((role) => screen.queryAllByRole(role));
  expect(controls.filter((control) => textOf(control).trim() === '')).toEqual([]);
});
