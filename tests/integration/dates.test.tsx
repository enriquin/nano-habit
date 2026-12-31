import { act, fireEvent, screen } from 'expo-router/testing-library';

import { todayProps } from '@/ui/widget/today';
import { widgetView } from '@/ui/widget/view';

import { renderApp } from '../helpers/app';
import { openTestRepository } from '../helpers/database';
import { draft } from '../helpers/habits';

jest.mock('@/platform/haptics', () => ({ markFeedback: jest.fn() }));

// Jueves 24 de diciembre de 2026, a mediodía.
const TODAY = '2026-12-24';
beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 12) });
});
afterEach(() => {
  jest.useRealTimers();
});

const press = (label: string | RegExp) => fireEvent.press(screen.getByLabelText(label));
const pressButton = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

it('crea un hábito con inicio y fin, y hasta entonces sale en Próximos', async () => {
  const { repository } = await openTestRepository();
  await renderApp(repository);
  await pressButton('Crear mi primer hábito');
  await fireEvent.changeText(await screen.findByLabelText('Nombre'), 'Guitarra');
  await pressButton('Continuar');

  await press('Empieza: Hoy');
  expect(screen.getByLabelText('Miércoles, 23 de diciembre')).toBeDisabled();
  await pressButton('Mes siguiente');
  await press('Lunes, 11 de enero');
  await pressButton('Guardar');

  await press('Termina: Nunca');
  expect(screen.getByText('Enero de 2027')).toBeOnTheScreen();
  expect(screen.getByLabelText('Domingo, 10 de enero')).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  await press('Domingo, 31 de enero');
  expect(screen.getByText('El domingo 31 de enero será el último día que cuente.')).toBeOnTheScreen();
  await pressButton('Guardar');

  expect(screen.getByText('Guitarra · todos los días · del 11 ene al 31 ene de 2027')).toBeOnTheScreen();
  await pressButton('Crear hábito');

  expect(await screen.findByLabelText('Guitarra: Empieza el 11 ene 2027')).toBeOnTheScreen();
  expect(screen.queryByText('Todavía no tienes hábitos')).toBeNull();
  expect(screen.queryByLabelText(/Guitarra, jueves 24/)).toBeNull();
  expect(repository.activeHabits()).toMatchObject([{ createdAt: '2027-01-11', endsOn: '2027-01-31' }]);

  // Mientras no empieza, se puede volver a «hoy».
  await press('Guitarra: Empieza el 11 ene 2027');
  await pressButton('Continuar');
  await press('Empieza: 11 ene 2027');
  await pressButton('Hoy');
  await pressButton('Guardar cambios');
  expect(await screen.findByLabelText('Guitarra, jueves 24, pendiente')).toBeOnTheScreen();
  expect(repository.activeHabits()).toMatchObject([{ createdAt: TODAY, endsOn: '2027-01-31' }]);
});

it('sin tocar las fechas, empieza hoy y no termina; y ya empezado no cambia su inicio', async () => {
  const { repository } = await openTestRepository();
  const id = repository.createHabit(draft(), '2026-12-01');
  await renderApp(repository, `/habit/${id}`);
  await pressButton('Continuar');
  expect(screen.getByLabelText('Empezó: 1 dic 2026')).toBeDisabled();
  expect(screen.getByText('Lectura · todos los días')).toBeOnTheScreen();
  await pressButton('Guardar cambios');
  expect(repository.habit(id)).toMatchObject({ createdAt: '2026-12-01', endsOn: null, pauses: [] });
});

it('si la fecha de fin pasa con el alta abierta, no deja guardarla', async () => {
  const { repository } = await openTestRepository();
  await renderApp(repository, '/habit/new');
  await fireEvent.changeText(await screen.findByLabelText('Nombre'), 'Guitarra');
  await pressButton('Continuar');
  await press('Termina: Nunca');
  await press('Jueves, 24 de diciembre');
  await pressButton('Guardar');
  expect(screen.getByRole('button', { name: 'Crear hábito' })).toBeEnabled();
  await act(async () => jest.advanceTimersByTime(12 * 3600 * 1000 + 1000));
  expect(screen.getByText('La fecha de fin ya ha pasado. Elige otra.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Crear hábito' })).toBeDisabled();
});

it('uno ya terminado se puede editar sin cambiar su fin', async () => {
  const { repository } = await openTestRepository();
  const id = repository.createHabit(draft({ endsOn: '2026-12-21' }), '2026-12-01');
  await renderApp(repository, `/habit/${id}`);
  await pressButton('Continuar');
  expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
});

it('al viajar al oeste, uno creado y marcado hoy sigue en Hoy y en el widget', async () => {
  const { repository } = await openTestRepository();
  const id = repository.createHabit(draft(), '2026-12-25');
  repository.toggleMark(id, '2026-12-25');
  await renderApp(repository);
  expect(screen.queryByText('Próximos')).toBeNull();
  expect(screen.getByLabelText(/Lectura, viernes 25, hecho/)).toBeEnabled();
  expect(widgetView(repository, TODAY).cells).toHaveLength(1);
});

describe('al terminar', () => {
  async function ended() {
    const { repository } = await openTestRepository();
    const id = repository.createHabit(draft({ endsOn: '2026-12-21' }), '2026-12-01');
    repository.toggleMark(id, '2026-12-20');
    await renderApp(repository);
    expect(screen.getByText('«Lectura» ha terminado')).toBeOnTheScreen();
    return { repository, id };
  }

  it('sigue en Hoy para marcar los últimos días, pero ya no se pide', async () => {
    const { repository, id } = await ended();
    expect(screen.getByText('Hoy no te toca ningún hábito')).toBeOnTheScreen();
    expect(screen.getByLabelText('Lectura, jueves 24, ya terminó')).toBeDisabled();
    await press('Lectura, lunes 21, pendiente');
    expect(repository.streaks(TODAY).get(id)).toEqual({ current: 2, best: 2 });
  });

  it('se puede archivar, y al restaurarlo no vuelve a preguntar ni tiene fallos', async () => {
    const { repository, id } = await ended();
    await pressButton('Archivar');
    expect(screen.queryByText('«Lectura» ha terminado')).toBeNull();
    expect(repository.archivedHabits()).toMatchObject([{ id, archivedAt: '2026-12-22' }]);
    repository.restoreHabit(id, '2026-12-30');
    expect(repository.habit(id)).toMatchObject({ archivedAt: null, endsOn: null, pauses: [{ from: '2026-12-22', to: '2026-12-30' }] });
  });

  it('se puede alargar hasta otro día o sin fin', async () => {
    const { repository, id } = await ended();
    await pressButton('Alargar');
    expect(screen.getByLabelText('Miércoles, 23 de diciembre')).toBeDisabled();
    await press('Jueves, 31 de diciembre');
    await pressButton('Guardar');
    expect(screen.queryByText('«Lectura» ha terminado')).toBeNull();
    expect(await screen.findByLabelText('Lectura, jueves 24, pendiente')).toBeOnTheScreen();
    expect(repository.habit(id)).toMatchObject({ endsOn: '2026-12-31', pauses: [{ from: '2026-12-22', to: TODAY }] });
  });

  it('sin fecha de fin deja de terminar', async () => {
    const { repository, id } = await ended();
    await pressButton('Alargar');
    await pressButton('Sin fecha de fin');
    expect(repository.habit(id)?.endsOn).toBeNull();
    expect(screen.queryByText('«Lectura» ha terminado')).toBeNull();
  });
});

it('los widgets solo enseñan los que están en curso', async () => {
  const { repository } = await openTestRepository();
  repository.createHabit(draft({ name: 'Terminado', endsOn: '2026-12-23' }), '2026-12-01');
  repository.createHabit(draft({ name: 'Próximo' }), '2026-12-28');
  expect(widgetView(repository, TODAY)).toMatchObject({ cells: [], idle: true });
  expect(todayProps(repository, TODAY, '')).toMatchObject({ state: 'free', items: [] });
  // El de iPhone prepara los días siguientes: ese día ya sale.
  expect(todayProps(repository, '2026-12-28', '')).toMatchObject({ state: 'pending', items: [{ name: 'Próximo' }] });
});
