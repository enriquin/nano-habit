import { fireEvent, screen } from 'expo-router/testing-library';

import { addDays } from '@/domain/day';

import { renderApp } from '../helpers/app';
import { openTestRepository } from '../helpers/database';
import { draft } from '../helpers/habits';

const TODAY = '2026-12-24';

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 12) });
});

afterEach(() => {
  jest.useRealTimers();
});

it('muestra rachas y porcentajes, y cambia con el periodo', async () => {
  const { repository } = await openTestRepository();
  const reading = repository.createHabit(draft(), addDays(TODAY, -9));
  const sport = repository.createHabit(draft({ name: 'Ejercicio' }), addDays(TODAY, -9));
  // Lectura: 6 de 9 días hasta ayer, los 3 últimos seguidos. Ejercicio: nada.
  for (const back of [9, 8, 7, 3, 2, 1]) repository.toggleMark(reading, addDays(TODAY, -back));

  await renderApp(repository, '/stats');
  expect(screen.getByLabelText('Racha actual: 3 días')).toBeOnTheScreen();
  expect(screen.getByLabelText('Mejor racha: 3 días')).toBeOnTheScreen();
  expect(screen.getByLabelText('Cumplimiento: 33 %')).toBeOnTheScreen();
  expect(screen.getByText('67 %')).toBeOnTheScreen();
  expect(screen.getByText('Racha 3 · mejor 3 días')).toBeOnTheScreen();
  expect(screen.getByLabelText('Mapa de calor de las últimas 16 semanas: 6 días con actividad')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('radio', { name: 'Semana' }));
  expect(screen.getByLabelText('Cumplimiento: 50 %')).toBeOnTheScreen();
  expect(screen.getByText('100 %')).toBeOnTheScreen();

  // Pasar por la vista Grid no cambia el periodo elegido.
  await fireEvent.press(screen.getByRole('radio', { name: 'Grid' }));
  expect(screen.queryByRole('radio', { name: 'Semana' })).toBeNull();
  await fireEvent.press(screen.getByRole('radio', { name: 'Resumen' }));
  expect(screen.getByRole('radio', { name: 'Semana' })).toBeChecked();

  // Un hábito archivado sale de la lista.
  await fireEvent.press(screen.getByLabelText('Hoy, pestaña 1 de 3'));
  // La racha general y la de Lectura.
  expect(await screen.findAllByText('Llevas 3 días en racha')).toHaveLength(2);
  repository.archiveHabit(sport, TODAY);
  await fireEvent.press(await screen.findByLabelText('Estadísticas, pestaña 2 de 3'));
  expect(await screen.findByText('Lectura')).toBeOnTheScreen();
  expect(screen.queryByText('Ejercicio')).toBeNull();
});

it('reúne los hábitos de un grupo, con su cumplimiento conjunto y en el orden de Hoy', async () => {
  const { repository } = await openTestRepository();
  const [iron, reading, calcium] = ['Hierro', 'Lectura', 'Calcio'].map((name) => repository.createHabit(draft({ name }), addDays(TODAY, -4)));
  repository.createGroup({ name: 'Medicamentos', icon: 'pill', color: '#6CB8FF' }, [iron, calcium]);
  // De 4 días hasta ayer: Calcio 4, Lectura 3 y Hierro 1. El grupo, 5 de 8.
  for (const back of [4, 3, 2, 1]) repository.toggleMark(calcium, addDays(TODAY, -back));
  for (const back of [3, 2, 1]) repository.toggleMark(reading, addDays(TODAY, -back));
  repository.toggleMark(iron, addDays(TODAY, -1));

  await renderApp(repository, '/stats');
  expect(screen.getByLabelText('Medicamentos, grupo: 63 %')).toBeOnTheScreen();
  const names = () => screen.getAllByText(/^(Lectura|Medicamentos|Calcio|Hierro)$/).map((node) => node.props.children);
  // Aunque Calcio y Lectura se cumplan más, el orden no depende del cumplimiento ni del periodo.
  const order = ['Medicamentos', 'Hierro', 'Calcio', 'Lectura'];
  expect(names()).toEqual(order);
  for (const period of ['Semana', '4 semanas']) {
    await fireEvent.press(screen.getByRole('radio', { name: period }));
    expect(names()).toEqual(order);
  }

  await fireEvent.press(screen.getByRole('radio', { name: 'Grid' }));
  expect(screen.getByLabelText('Medicamentos, grupo')).toBeOnTheScreen();
  expect(names()).toEqual(order);
  expect(screen.getByLabelText('miércoles 23: Hierro, Calcio, Lectura')).toBeOnTheScreen();
  expect(screen.getByLabelText('martes 22: Calcio, Lectura')).toBeOnTheScreen();
});

it('sin hábitos explica qué aparecerá', async () => {
  const { repository } = await openTestRepository();
  await renderApp(repository, '/stats');
  expect(screen.getByText('Aún no hay nada que contar')).toBeOnTheScreen();
});

it('la vista Grid muestra los días en filas y los hábitos en columnas', async () => {
  const { repository } = await openTestRepository();
  const reading = repository.createHabit(draft(), '2026-08-15');
  const monthly = repository.createHabit(draft({ name: 'Voluntariado', scheduleType: 'monthly', timesPerPeriod: 1 }), '2026-08-15');
  repository.toggleMark(reading, '2026-12-23');
  repository.toggleMark(monthly, '2026-12-23');
  repository.toggleMark(reading, '2026-12-24');

  await renderApp(repository, '/stats');
  expect(screen.getByText('Racha 1 · mejor 1 mes')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('radio', { name: 'Grid' }));

  expect(screen.getByLabelText('jueves 24: Lectura')).toBeOnTheScreen();
  expect(screen.getByLabelText('miércoles 23: Lectura, Voluntariado')).toBeOnTheScreen();
  expect(screen.getByLabelText('martes 22: nada marcado')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Cumplimiento: 67 %')).toBeNull();

  expect(screen.queryByText('Octubre de 2026')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Ver más meses' }));
  expect(screen.getByText('Agosto de 2026')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Ver más meses' })).toBeNull();
});
