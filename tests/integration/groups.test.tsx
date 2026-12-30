import { act, fireEvent, screen } from 'expo-router/testing-library';

import type { TodayView } from '@/domain/settings';
import { markFeedback } from '@/platform/haptics';

import { renderApp } from '../helpers/app';
import { openTestRepository } from '../helpers/database';
import { draft } from '../helpers/habits';
import { fakePort } from '../helpers/reminders';

jest.mock('@/platform/haptics', () => ({ markFeedback: jest.fn() }));

// Jueves 24 de diciembre de 2026, a mediodía.
const TODAY = '2026-12-24';
beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 11, 24, 12) }));
afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

const press = (label: string | RegExp) => fireEvent.press(screen.getByLabelText(label));
const pressButton = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

/** Lectura suelta y «Medicamentos» con Omeprazol, Hierro y Calcio, que solo toca los sábados. */
async function setup(todayView: TodayView = 'icons') {
  const { repository } = await openTestRepository();
  const [reading, omeprazole, iron, calcium] = [
    draft(),
    draft({ name: 'Omeprazol' }),
    draft({ name: 'Hierro' }),
    draft({ name: 'Calcio', scheduleType: 'days', scheduleDays: [6] }),
  ].map((item) => repository.createHabit(item, '2026-12-01'));
  const group = repository.createGroup({ name: 'Medicamentos', icon: 'pill', color: '#FF8FA3' }, [omeprazole, iron, calcium]);
  repository.updateSettings({ todayView });
  return { repository, group, reading, omeprazole, iron, calcium };
}

it('el grupo abre un panel para marcar sus hábitos, todos a la vez o uno a uno', async () => {
  const { repository, omeprazole, iron } = await setup();
  await renderApp(repository);
  expect(screen.queryByLabelText(/^Omeprazol/)).toBeNull();
  await press('Medicamentos, grupo, jueves 24, 0 de 2 hechos');

  expect(await screen.findByText('No tocan este día')).toBeOnTheScreen();
  expect(screen.queryByRole('checkbox', { name: /^Calcio/ })).toBeNull();
  await pressButton('Marcar los 2 que faltan');
  expect(repository.marks().get(omeprazole)).toEqual(new Set([TODAY]));
  expect(repository.marks().get(iron)).toEqual(new Set([TODAY]));
  expect(screen.getByText(/2 de 2 · Completo/)).toBeOnTheScreen();
  expect(markFeedback).toHaveBeenCalledTimes(1);
  // Un doble toque no deshace: el botón sigue ahí, desactivado.
  expect(screen.getByRole('button', { name: 'Nada pendiente' })).toBeDisabled();
  await pressButton('Deshacer');
  expect(repository.marks().size).toBe(0);

  await press('Omeprazol, jueves 24, pendiente');
  // El botón no desaparece: si el panel encogiera, el siguiente toque caería en otro hábito.
  expect(screen.getByRole('button', { name: 'Marcar el que falta' })).toBeEnabled();
  await pressButton('Cerrar');
  // El resumen cuenta hábitos, no grupos.
  expect(await screen.findByText('1 de 3 hábitos hoy')).toBeOnTheScreen();
  expect(screen.getByLabelText('Medicamentos, grupo, jueves 24, 1 de 2 hechos')).toBeOnTheScreen();
});

it('el panel abierto pasa al día nuevo a medianoche, y ya no deja deshacer lo de ayer', async () => {
  const { repository, omeprazole } = await setup();
  await renderApp(repository);
  await press(/^Medicamentos, grupo/);
  await fireEvent.press(await screen.findByRole('button', { name: 'Marcar los 2 que faltan' }));
  await act(async () => jest.advanceTimersByTime(12 * 3_600_000 + 1000));
  expect(screen.getByText('Hoy · vie 25 dic — 0 de 2')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull();
  await press('Omeprazol, viernes 25, pendiente');
  expect(repository.marks().get(omeprazole)).toEqual(new Set([TODAY, '2026-12-25']));
});

it('antes de crear los hábitos no toca nada, pero dice que se pueden marcar', async () => {
  const { repository } = await openTestRepository();
  repository.createGroup({ name: 'Rutina', icon: 'pill', color: '#FF8FA3' }, [repository.createHabit(draft(), TODAY)]);
  repository.updateSettings({ todayView: 'icons' });
  await renderApp(repository);
  await pressButton('Día anterior');
  await press('Rutina, grupo, miércoles 23, nada previsto, se puede marcar');
  expect(await screen.findByText(/Nada previsto, pero puedes marcarlos/)).toBeOnTheScreen();
});

it('un grupo con todos sus hábitos archivados se puede renombrar', async () => {
  const { repository, group, omeprazole, iron, calcium } = await setup();
  for (const id of [omeprazole, iron, calcium]) repository.archiveHabit(id, TODAY);
  await renderApp(repository, `/group/${group}/edit`);
  await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Pastillas');
  await pressButton('Guardar cambios');
  expect(repository.groups()).toMatchObject([{ name: 'Pastillas' }]);
  repository.restoreHabit(iron, TODAY);
  expect(repository.habit(iron)?.groupId).toBe(group);
});

it('en la lista cada día abre el panel de ese día', async () => {
  const { repository, omeprazole } = await setup('week');
  await renderApp(repository);
  expect(screen.getAllByLabelText('Medicamentos, grupo, viernes 25, día futuro').at(-1)).toBeDisabled();
  await press('Medicamentos, grupo, martes 22, 0 de 2 hechos');
  await fireEvent.press(await screen.findByLabelText('Omeprazol, martes 22, pendiente'));
  expect(repository.marks().get(omeprazole)).toEqual(new Set(['2026-12-22']));
  expect(screen.getByText('Hace 2 días · mar 22 dic')).toBeOnTheScreen();
});

it('al editar un hábito desde el panel se vuelve a él', async () => {
  const { repository } = await setup();
  await renderApp(repository);
  await press(/^Medicamentos, grupo/);
  await fireEvent.press(await screen.findByRole('button', { name: 'Editar Hierro' }));
  await fireEvent.changeText(await screen.findByLabelText('Nombre'), 'Vitamina');
  await pressButton('Continuar');
  await pressButton('Guardar cambios');
  expect(await screen.findByLabelText('Vitamina, jueves 24, pendiente')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Cerrar' })).toBeOnTheScreen();
});

it('crea un grupo, lo edita y lo elimina sin perder hábitos', async () => {
  const { repository, reading, omeprazole } = await setup();
  await renderApp(repository);
  await pressButton('Ordenar y agrupar');
  await fireEvent.press(await screen.findByRole('button', { name: 'Nuevo grupo' }));
  expect(await screen.findByRole('button', { name: 'Crear grupo' })).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Mañana');
  expect(screen.getByRole('button', { name: 'Crear grupo' })).toBeDisabled();
  await press('Lectura');
  await press('Omeprazol, ahora en Medicamentos');
  await pressButton('Crear grupo');
  const created = repository.groups()[1];
  expect(repository.layout()[0]).toEqual({ kind: 'group', id: created.id, habits: [reading, omeprazole] });

  await fireEvent.press(await screen.findByRole('button', { name: 'Mañana, grupo, 2 hábitos' }));
  await pressButton('Editar grupo');
  await fireEvent.press(await screen.findByRole('button', { name: 'Eliminar grupo' }));
  expect(screen.getByText('Sus 2 hábitos y sus marcas se conservan: quedarán sueltos.')).toBeOnTheScreen();
  await fireEvent.press(screen.getAllByRole('button', { name: 'Eliminar grupo' }).at(-1)!);
  expect(repository.groups()).toHaveLength(1);
  expect(repository.activeHabits()).toHaveLength(4);
  expect(await screen.findByRole('header', { name: 'Ordenar y agrupar' })).toBeOnTheScreen();
});

it('eliminar el grupo desde su panel vuelve a Hoy', async () => {
  const { repository } = await setup();
  await renderApp(repository);
  await press(/^Medicamentos, grupo/);
  await fireEvent.press(await screen.findByRole('button', { name: 'Editar grupo' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Eliminar grupo' }));
  await fireEvent.press(screen.getAllByRole('button', { name: 'Eliminar grupo' }).at(-1)!);
  await act(async () => {});
  expect(screen).toHavePathname('/');
  expect(screen.getByLabelText('Omeprazol, jueves 24, pendiente')).toBeOnTheScreen();
});

it('saca un hábito de su grupo arrastrándolo, y otro desde su menú', async () => {
  const { repository, calcium, iron, omeprazole, reading, group } = await setup();
  await renderApp(repository, '/order');
  const grip = screen.getByTestId(`asa-habit-${calcium}`, { includeHiddenElements: true });
  const at = (pageY: number) => ({ nativeEvent: { pageY } });
  await fireEvent(grip, 'responderGrant', at(500));
  await fireEvent(grip, 'responderMove', at(540));
  await fireEvent(grip, 'responderRelease', at(540));
  expect(repository.layout()).toEqual([
    { kind: 'habit', id: reading },
    { kind: 'group', id: group, habits: [omeprazole, iron] },
    { kind: 'habit', id: calcium },
  ]);

  await pressButton('Hierro, en Medicamentos');
  await pressButton('Sacar de Medicamentos');
  expect(repository.habit(iron)?.groupId).toBeNull();
  await pressButton('Hierro');
  await pressButton('Meter en un grupo');
  await pressButton('Medicamentos');
  expect(repository.habit(iron)?.groupId).toBe(group);
});

it('parado sobre un grupo plegado, el arrastre lo despliega para soltar dentro', async () => {
  const { repository, reading, omeprazole, iron, calcium, group } = await setup();
  await renderApp(repository, '/order');
  await pressButton('Ocultar los hábitos de Medicamentos');
  const grip = screen.getByTestId(`asa-habit-${reading}`, { includeHiddenElements: true });
  const at = (pageY: number) => ({ nativeEvent: { pageY } });
  await fireEvent(grip, 'responderGrant', at(300));
  await fireEvent(grip, 'responderMove', at(340));
  await act(async () => jest.advanceTimersByTime(700));
  expect(screen.getByRole('button', { name: 'Omeprazol, en Medicamentos' })).toBeOnTheScreen();
  await fireEvent(grip, 'responderMove', at(300 + 68 + 10));
  await fireEvent(grip, 'responderRelease', at(300 + 68 + 10));
  expect(repository.layout()).toEqual([{ kind: 'group', id: group, habits: [reading, omeprazole, iron, calcium] }]);
});

it('tocar un asa sin mover el dedo no cambia el orden', async () => {
  const { repository, reading } = await setup();
  await renderApp(repository, '/order');
  const before = repository.layout();
  const grip = screen.getByTestId(`asa-habit-${reading}`, { includeHiddenElements: true });
  await fireEvent(grip, 'responderGrant', { nativeEvent: { pageY: 1 } });
  await fireEvent(grip, 'responderMove', { nativeEvent: { pageY: 4 } });
  await act(async () => jest.advanceTimersByTime(1000));
  await fireEvent(grip, 'responderRelease', {});
  expect(repository.layout()).toEqual(before);
});

it('si el sistema corta el arrastre no cambia nada', async () => {
  const { repository, reading } = await setup();
  await renderApp(repository, '/order');
  const before = repository.layout();
  const grip = screen.getByTestId(`asa-habit-${reading}`, { includeHiddenElements: true });
  await fireEvent(grip, 'responderGrant', { nativeEvent: { pageY: 100 } });
  await fireEvent(grip, 'responderMove', { nativeEvent: { pageY: 400 } });
  await fireEvent(grip, 'responderTerminate', {});
  expect(repository.layout()).toEqual(before);
});

describe('al pulsar un aviso', () => {
  it('vuelve a Hoy, en la vista elegida, y abre el grupo', async () => {
    const { repository, omeprazole, iron } = await setup();
    await renderApp(repository);
    await pressButton('Día anterior');
    await fireEvent.press(screen.getByLabelText('Ajustes, pestaña 3 de 3'));
    await act(async () => fakePort.open([omeprazole, iron]));
    expect(await screen.findByText('Hoy · jue 24 dic — 0 de 2')).toBeOnTheScreen();
    await pressButton('Cerrar');
    expect(screen).toHavePathname('/');
    expect(screen.getByText('Jueves, 24 de diciembre')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ver la semana' })).toBeOnTheScreen();
  });

  it('si es el que ha abierto la app, también abre el grupo', async () => {
    const { repository, iron } = await setup();
    fakePort.launchedBy = [iron];
    await renderApp(repository);
    expect(await screen.findByText('Hoy · jue 24 dic — 0 de 2')).toBeOnTheScreen();
    await pressButton('Cerrar');
    expect(screen.getByLabelText('Medicamentos, grupo, jueves 24, 0 de 2 hechos')).toBeOnTheScreen();
  });

  it('cierra el panel que hubiera abierto en Ajustes', async () => {
    const { repository, iron } = await setup();
    await renderApp(repository);
    await fireEvent.press(screen.getByLabelText('Ajustes, pestaña 3 de 3'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Tema: Sistema' }));
    expect(screen.getByRole('radio', { name: 'Oscuro' })).toBeOnTheScreen();
    await act(async () => fakePort.open([iron]));
    expect(await screen.findByText('Hoy · jue 24 dic — 0 de 2')).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Oscuro', includeHiddenElements: true })).toBeNull();
  });

  it('si es de un hábito suelto o de varios sitios, solo abre Hoy', async () => {
    const { repository, reading, omeprazole } = await setup();
    await renderApp(repository, '/settings');
    await fireEvent.press(screen.getByLabelText('Hoy, pestaña 1 de 3'));
    await fireEvent.press(screen.getByLabelText('Estadísticas, pestaña 2 de 3'));
    await act(async () => fakePort.open([reading, omeprazole]));
    expect(screen).toHavePathname('/');
    expect(screen.queryByRole('button', { name: 'Cerrar' })).toBeNull();
  });
});
