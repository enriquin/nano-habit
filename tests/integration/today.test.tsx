import { act, fireEvent, screen } from 'expo-router/testing-library';

import { renderApp } from '../helpers/app';
import { openTestRepository } from '../helpers/database';
import { draft } from '../helpers/habits';
import { fakePort } from '../helpers/reminders';

// Jueves 24 de diciembre de 2026, a mediodía.
beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 12) });
});

afterEach(() => {
  jest.useRealTimers();
});

const press = (label: string | RegExp) => fireEvent.press(screen.getByLabelText(label));
const pressButton = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

it('crea un hábito con el wizard, lo marca y sigue ahí al reiniciar', async () => {
  const { repository } = await openTestRepository();
  await renderApp(repository);

  await pressButton('Crear mi primer hábito');
  expect(await screen.findByText('Paso 1 de 2')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();

  await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Guitarra');
  await press('Música');
  await press('Azul');
  await pressButton('Continuar');

  await press(/^Días concretos/);
  await press('miércoles');
  await press('jueves');
  expect(screen.getByText('Guitarra · L, J, V')).toBeOnTheScreen();
  await pressButton('Crear hábito');

  expect(await screen.findByText('0 de 1 hábito hoy')).toBeOnTheScreen();
  await press('Guitarra, jueves 24, pendiente');
  expect(screen.getByText('1 de 1 hábito hoy')).toBeOnTheScreen();
  expect(repository.activeHabits()).toMatchObject([
    { name: 'Guitarra', icon: 'music', color: '#6CB8FF', scheduleDays: [1, 4, 5], createdAt: '2026-12-24' },
  ]);

  await screen.unmount();
  await renderApp(repository);
  expect(screen.getByLabelText('Guitarra, jueves 24, hecho')).toBeOnTheScreen();
});

it('deja corregir días pasados, pero no marcar futuros ni días que no tocan', async () => {
  const { repository } = await openTestRepository();
  const id = repository.createHabit(draft({ scheduleType: 'days', scheduleDays: [1, 4, 5] }), '2026-12-24');
  await renderApp(repository);

  expect(screen.getByLabelText('Lectura, viernes 25, día futuro')).toBeDisabled();
  expect(screen.getByLabelText('Lectura, martes 22, no toca')).toBeDisabled();
  await press('Lectura, lunes 21, pendiente');
  expect(repository.marks().get(id)).toEqual(new Set(['2026-12-21']));
});

it('edita y archiva un hábito desde su tarjeta', async () => {
  const { repository } = await openTestRepository();
  const id = repository.createHabit(draft(), '2026-12-24');
  await renderApp(repository);

  await press(/^Lectura, todos los días/);
  await fireEvent.changeText(await screen.findByLabelText('Nombre'), 'Leer');
  await pressButton('Continuar');
  await pressButton('Paso anterior');
  await pressButton('Continuar');
  await pressButton('Guardar cambios');
  expect(repository.habit(id)?.name).toBe('Leer');

  await fireEvent.press(await screen.findByLabelText(/^Leer, todos los días/));
  await fireEvent.press(await screen.findByRole('button', { name: 'Archivar hábito' }));
  expect(await screen.findByText('Todavía no tienes hábitos')).toBeOnTheScreen();
  expect(repository.archivedHabits()).toHaveLength(1);
});

it('cambia de día a medianoche', async () => {
  const { repository } = await openTestRepository();
  repository.createHabit(draft(), '2026-12-24');
  await renderApp(repository);
  expect(screen.getByText('Jueves, 24 de diciembre')).toBeOnTheScreen();

  await act(async () => {
    jest.advanceTimersByTime(12 * 3_600_000 + 1000);
  });
  expect(screen.getByText('Viernes, 25 de diciembre')).toBeOnTheScreen();
  expect(screen.getByLabelText('Lectura, viernes 25, pendiente')).toBeEnabled();
});

it('crea un hábito mensual y sigue lo que lleva el mes', async () => {
  const { repository } = await openTestRepository();
  await renderApp(repository, '/habit/new');
  await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Voluntariado');
  await pressButton('Continuar');
  await press(/^Mensual/);
  await pressButton('Más veces');
  expect(screen.getByText('Voluntariado · al menos 2 veces al mes')).toBeOnTheScreen();
  await pressButton('Crear hábito');

  expect(await screen.findByText('0 de 2 este mes · Racha 0 meses')).toBeOnTheScreen();
  await press('Voluntariado, martes 22, pendiente');
  await press('Voluntariado, jueves 24, pendiente');
  expect(screen.getByText('2 de 2 este mes · Racha 1 mes')).toBeOnTheScreen();
});

it('al pasar de mensual a semanal el mínimo se ajusta a lo que cabe', async () => {
  const { repository } = await openTestRepository();
  const id = repository.createHabit(draft({ scheduleType: 'monthly', timesPerPeriod: 15 }), '2026-12-24');
  await renderApp(repository, `/habit/${id}`);
  await pressButton('Continuar');
  await press(/^Semanal/);
  expect(screen.getByText('Lectura · al menos 6 veces por semana')).toBeOnTheScreen();
});

it('marcar en la app reprograma los avisos y actualiza la tarjeta', async () => {
  const { repository } = await openTestRepository();
  repository.createHabit(draft(), '2026-12-24');
  await renderApp(repository);
  expect(await screen.findByText('Si no marcas nada, te aviso a las 22:00')).toBeOnTheScreen();
  expect(fakePort.scheduled[0].at).toEqual(new Date(2026, 11, 24, 22));

  await press('Lectura, jueves 24, pendiente');
  expect(screen.getByText('Día completo')).toBeOnTheScreen();
  expect(fakePort.scheduled[0].at).toEqual(new Date(2026, 11, 25, 22));
});
