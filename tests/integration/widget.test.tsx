import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BackHandler } from 'react-native';

import * as client from '@/data/client';
import type { Repository } from '@/data/repository';
import { GroupWindow } from '@/platform/widget/GroupWindow';
import { refreshWidgets } from '@/platform/widget/sync';
import { handleMark } from '@/platform/widget/tap';
import { widgetView } from '@/ui/widget/view';

import { renderApp } from '../helpers/app';
import { openTestRepository } from '../helpers/database';
import { draft } from '../helpers/habits';
import { fakePort } from '../helpers/reminders';
import { fakeWidgets } from '../helpers/widget';

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

// Jueves 24 de diciembre de 2026, a mediodía.
const TODAY = '2026-12-24';
beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 12) });
  fakeWidgets.drawn = [];
  fakePort.status = 'granted';
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function setup() {
  const { repository } = await openTestRepository();
  const [reading, omeprazole, iron, gym] = [
    draft(),
    draft({ name: 'Omeprazol' }),
    draft({ name: 'Hierro' }),
    draft({ name: 'Ejercicio', scheduleType: 'days', scheduleDays: [1] }),
  ].map((item) => repository.createHabit(item, '2026-12-01'));
  const group = repository.createGroup({ name: 'Medicamentos', icon: 'pill', color: '#FF8FA3' }, [omeprazole, iron]);
  repository.updateSettings({ userName: '' });
  return { repository, reading, omeprazole, iron, gym, group };
}

const tapOf = (repository: Repository, name: string) => widgetView(repository, TODAY).cells.find((cell) => cell.name === name)?.tap;

it('enseña el progreso de hoy, cada hábito y los grupos en un solo sitio', async () => {
  const { repository, reading, omeprazole, group } = await setup();
  repository.toggleMark(reading, TODAY);
  repository.toggleMark(omeprazole, TODAY);
  const view = widgetView(repository, TODAY);
  expect(view).toMatchObject({ done: 2, total: 3, streak: '1 día en racha' });
  expect(view.cells).toMatchObject([
    { name: 'Lectura', look: 'done', tap: { data: { marked: false } } },
    { name: 'Medicamentos', look: 'pending', count: '1 de 2', tap: { action: 'OPEN_URI', data: { uri: `nanohabit-grupo://${group}` } } },
    { name: 'Ejercicio', look: 'off', tap: undefined },
  ]);
});

it('un toque marca, repetido no cambia nada, y tras redibujar desmarca', async () => {
  const { repository, reading } = await setup();
  const tap = tapOf(repository, 'Lectura')?.data;
  await handleMark(repository, tap);
  await handleMark(repository, tap);
  expect(repository.marks().get(reading)).toEqual(new Set([TODAY]));
  expect(fakeWidgets.drawn.at(-1)?.cells[0].look).toBe('done');

  await handleMark(repository, tapOf(repository, 'Lectura')?.data);
  expect(repository.marks().size).toBe(0);
});

it('si el widget aún enseñaba ayer, el toque solo lo pone al día', async () => {
  const { repository } = await setup();
  const tap = tapOf(repository, 'Lectura')?.data;
  jest.setSystemTime(new Date(2026, 11, 25, 0, 5));
  await handleMark(repository, tap);
  expect(repository.marks().size).toBe(0);
  expect(fakeWidgets.drawn.at(-1)?.cells[0].tap?.data).toMatchObject({ day: '2026-12-25' });
});

it('no marca un hábito archivado, uno que hoy no toca ni datos que no entiende', async () => {
  const { repository, reading, gym } = await setup();
  repository.archiveHabit(reading, TODAY);
  for (const habitId of [reading, gym, 999]) await handleMark(repository, { habitId, day: TODAY, marked: true });
  for (const data of [undefined, {}, { habitId: '1', day: TODAY, marked: true }]) await handleMark(repository, data);
  expect(repository.marks().size).toBe(0);
});

it('lo marcado en el widget deja de recordarse, y sin permiso pedido no lo pide', async () => {
  const { repository, reading, omeprazole, iron } = await setup();
  for (const habitId of [reading, omeprazole, iron]) await handleMark(repository, { habitId, day: TODAY, marked: true });
  expect(fakePort.scheduled.length).toBeGreaterThan(0);
  expect(fakePort.scheduled[0].at.getDate()).not.toBe(24);

  fakePort.status = 'undetermined';
  const requests = fakePort.requests;
  await handleMark(repository, { habitId: reading, day: TODAY, marked: false });
  expect(fakePort.requests).toBe(requests);
});

it('los cambios seguidos se dibujan una vez, y un fallo no impide el siguiente', async () => {
  const { repository, reading } = await setup();
  repository.toggleMark(reading, TODAY);
  await Promise.all([refreshWidgets(repository), refreshWidgets(repository)]);
  expect(fakeWidgets.drawn).toHaveLength(1);

  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const redraw = jest.spyOn(fakeWidgets, 'redraw').mockRejectedValueOnce(new Error('sin widget'));
  await refreshWidgets(repository);
  await refreshWidgets(repository);
  expect(redraw).toHaveBeenCalledTimes(2);
  expect(fakeWidgets.drawn).toHaveLength(2);
});

it('lo que se marca en la app llega al widget', async () => {
  const { repository } = await setup();
  await renderApp(repository);
  await fireEvent.press(screen.getAllByRole('checkbox', { name: /^Lectura, jueves 24/ })[0]);
  await act(async () => {});
  expect(fakeWidgets.drawn.at(-1)?.cells[0].look).toBe('done');
});

it('la ventana del grupo marca sus hábitos, no deja editar y se cierra sola', async () => {
  const { repository, group, omeprazole } = await setup();
  jest.spyOn(client, 'openRepository').mockResolvedValue(repository);
  const exit = jest.spyOn(BackHandler, 'exitApp').mockImplementation(() => {});
  fakePort.status = 'undetermined';
  const requests = fakePort.requests;
  await render(<GroupWindow group={String(group)} />);
  await fireEvent.press(await screen.findByRole('checkbox', { name: 'Omeprazol, jueves 24, pendiente' }));
  expect(repository.marks().get(omeprazole)).toEqual(new Set([TODAY]));
  await act(async () => {});
  expect(fakeWidgets.drawn.at(-1)?.cells[1].count).toBe('1 de 2');
  expect(fakePort.requests).toBe(requests);
  expect(screen.queryByRole('button', { name: /Editar/ })).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));
  expect(exit).toHaveBeenCalledTimes(1);
});

it('la ventana de un grupo que ya no existe se cierra', async () => {
  const { repository } = await setup();
  jest.spyOn(client, 'openRepository').mockResolvedValue(repository);
  const exit = jest.spyOn(BackHandler, 'exitApp').mockImplementation(() => {});
  await render(<GroupWindow group="99" />);
  await act(async () => {});
  expect(exit).toHaveBeenCalled();
});

it('un fallo no se recupera desde el widget, que marca sin preguntar', async () => {
  const { repository, gym } = await setup();
  expect(tapOf(repository, 'Ejercicio')).toBeUndefined();
  await handleMark(repository, { habitId: gym, day: TODAY, marked: true });
  expect(repository.marks().get(gym)).toBeUndefined();

  // Tampoco se quita: después no se podría rehacer desde ahí.
  repository.toggleMark(gym, TODAY, '2026-12-21');
  expect(widgetView(repository, TODAY).cells.at(-1)).toMatchObject({ name: 'Ejercicio', look: 'done', tap: undefined });
  await handleMark(repository, { habitId: gym, day: TODAY, marked: false });
  expect(repository.marks().covered.get(gym)?.get('2026-12-21')).toBe(TODAY);
});
