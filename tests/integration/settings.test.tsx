import { act, fireEvent, screen } from 'expo-router/testing-library';
import { AppState, Linking } from 'react-native';

import { toJson } from '@/domain/backup';
import * as files from '@/platform/files';

import { renderApp } from '../helpers/app';
import { openTestRepository } from '../helpers/database';
import { draft } from '../helpers/habits';
import { fakePort } from '../helpers/reminders';

jest.mock('@/platform/files', () => ({ shareFile: jest.fn(async () => {}), pickTextFile: jest.fn() }));

const TODAY = '2026-12-24';
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

const pick = (name: string) => fireEvent.press(screen.getByRole('radio', { name }));

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 12) });
  fakePort.status = 'granted';
});

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

async function setup() {
  const { repository } = await openTestRepository();
  repository.createHabit(draft(), TODAY);
  await renderApp(repository, '/settings');
  return repository;
}

it('apagar un aviso o cambiar su hora reprograma las notificaciones', async () => {
  const repository = await setup();
  await press(/^Recordatorio de la noche a las 22:00/);
  await pick('Las 21');
  await pick('y 55');
  await press('Guardar');
  expect(repository.settings().nightTime).toBe('21:55');
  expect(fakePort.scheduled[0].at).toEqual(new Date(2026, 11, 24, 21, 55));

  await fireEvent(screen.getByRole('switch', { name: 'Recordatorio de la noche' }), 'valueChange', false);
  expect(fakePort.scheduled.every(({ kind }) => kind === 'morning')).toBe(true);
});

it('cada aviso solo ofrece las horas de su franja, y cancelar no cambia nada', async () => {
  const repository = await setup();
  await press(/^Recordatorio de la noche a las 22:00/);
  expect(screen.getByRole('radio', { name: 'Las 22' })).toBeChecked();
  expect(screen.queryByRole('radio', { name: 'Las 11' })).toBeNull();
  await pick('Las 12');
  expect(screen.getByText('12:00')).toBeOnTheScreen();
  await press('Cancelar');
  expect(repository.settings().nightTime).toBe('22:00');

  await press(/^Aviso de la mañana a las 09:00/);
  expect(screen.queryByRole('radio', { name: 'Las 12' })).toBeNull();
  await pick('Las 00');
  await pick('y 05');
  await press('Guardar');
  expect(repository.settings().morningTime).toBe('00:05');
});

it('edita el nombre y Hoy saluda con él', async () => {
  const repository = await setup();
  await press('Tu nombre: Sin nombre');
  const input = await screen.findByLabelText('Tu nombre');
  expect(input.props.maxLength).toBe(20);
  await fireEvent.changeText(input, ' Fernando ');
  await press('Guardar');
  expect(repository.settings().userName).toBe('Fernando');

  await fireEvent.press(await screen.findByLabelText('Hoy, pestaña 1 de 3'));
  expect(await screen.findByRole('header', { name: 'Hola Fernando' })).toBeOnTheScreen();
});

it('importar una copia sin nombre conserva el actual', async () => {
  const repository = await setup();
  repository.updateSettings({ userName: 'Fernando' });
  const { settings, ...data } = repository.exportData();
  repository.importData({ ...data, settings: { ...settings, userName: null } });
  expect(repository.settings().userName).toBe('Fernando');
  repository.importData({ ...data, settings: { ...settings, userName: 'Ana' } });
  expect(repository.settings().userName).toBe('Ana');
});

it('el primer día de la semana cambia la pantalla Hoy', async () => {
  await setup();
  await press('Primer día de la semana: Lunes');
  await fireEvent.press(screen.getByRole('radio', { name: 'Domingo' }));
  expect(screen.getByRole('button', { name: 'Primer día de la semana: Domingo' })).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('Hoy, pestaña 1 de 3'));
  expect(await screen.findByLabelText('Lectura, domingo 20, antes de empezar')).toBeOnTheScreen();
});

it('cambia el tema', async () => {
  const repository = await setup();
  await press('Tema: Sistema');
  await fireEvent.press(screen.getByRole('radio', { name: 'Claro' }));
  expect(repository.settings().theme).toBe('light');
  expect(screen.getByRole('header', { name: 'Ajustes' })).toHaveStyle({ color: '#101214' });
});

it('exporta en JSON y en CSV', async () => {
  const repository = await setup();
  await press('Exportar datos: JSON o CSV');
  await press('Copia completa (JSON)');
  await press('Exportar datos: JSON o CSV');
  await press('Hoja de cálculo (CSV)');

  const [[json], [csv]] = jest.mocked(files.shareFile).mock.calls;
  expect(json.name).toBe('nano-habit-2026-12-24.json');
  expect(JSON.parse(json.contents).habits).toEqual(repository.allHabits());
  expect(csv).toMatchObject({ name: 'nano-habit-2026-12-24.csv', mimeType: 'text/csv' });
});

it('importar pide confirmación y sustituye los datos', async () => {
  const repository = await setup();
  const { repository: other } = await openTestRepository();
  const id = other.createHabit(draft({ name: 'Piano' }), TODAY);
  other.toggleMark(id, TODAY);
  jest.mocked(files.pickTextFile).mockResolvedValue(toJson(other.exportData(), new Date()));

  await press('Importar datos');
  expect(await screen.findByText(/La copia tiene 1 hábito y 1 marca\./)).toBeOnTheScreen();
  await press('Cancelar');
  expect(repository.activeHabits()).toMatchObject([{ name: 'Lectura' }]);

  await press('Importar datos');
  await fireEvent.press(await screen.findByRole('button', { name: 'Sustituir mis datos' }));
  expect(await screen.findByText('Datos importados')).toBeOnTheScreen();
  expect(repository.activeHabits()).toMatchObject([{ name: 'Piano' }]);
});

it('un archivo que no vale no toca nada y dice por qué', async () => {
  const repository = await setup();
  jest.mocked(files.pickTextFile).mockResolvedValue('{"app":"otra"}');
  await press('Importar datos');
  expect(await screen.findByText(/no es una copia de Nano Habits/)).toBeOnTheScreen();
  expect(repository.activeHabits()).toHaveLength(1);
});

it('cancelar el selector de archivos no hace nada', async () => {
  await setup();
  jest.mocked(files.pickTextFile).mockResolvedValue(null);
  await press('Importar datos');
  expect(screen.queryByText('¿Sustituir tus datos?')).toBeNull();
});

it('si las notificaciones están bloqueadas ofrece abrir los ajustes del sistema', async () => {
  fakePort.status = 'denied';
  const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  await setup();
  await fireEvent.press(await screen.findByRole('button', { name: /notificaciones están bloqueadas/ }));
  expect(open).toHaveBeenCalled();
});

it('cambia el orden de los hábitos', async () => {
  const repository = await setup();
  repository.createHabit(draft({ name: 'Correr' }), TODAY);
  await press('Ordenar y agrupar');
  await fireEvent.press(await screen.findByRole('button', { name: 'Correr' }));
  expect(screen.getByText('Puesto 2 de 2')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Bajar' })).toBeDisabled();
  await press('Subir');
  expect(repository.activeHabits().map(({ name }) => name)).toEqual(['Correr', 'Lectura']);
  // Las opciones no cambian de sitio: repetir el toque no puede pulsar otra.
  expect(screen.getByText('Puesto 1 de 2')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Subir' })).toBeDisabled();
  await press('Cancelar');
  await press('Volver');
  expect(await screen.findByRole('header', { name: 'Ajustes' })).toBeOnTheScreen();
});

it('restaura un hábito archivado', async () => {
  const repository = await setup();
  await act(async () => repository.archiveHabit(1, TODAY));
  await press('Hábitos archivados: 1');
  await fireEvent.press(await screen.findByRole('button', { name: 'Restaurar Lectura' }));
  expect(repository.activeHabits()).toHaveLength(1);
  expect(screen.getByText(/Aquí verás los hábitos que archives/)).toBeOnTheScreen();
});

it('al pasar a segundo plano vuelca el WAL', async () => {
  const listeners: ((state: 'background') => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    listeners.push(listener as (state: 'background') => void);
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
  const repository = await setup();
  const checkpoint = jest.spyOn(repository, 'checkpoint');
  listeners.forEach((listener) => listener('background'));
  expect(checkpoint).toHaveBeenCalledTimes(1);
});
