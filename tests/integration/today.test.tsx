import { act, fireEvent, screen } from 'expo-router/testing-library';

import { markFeedback } from '@/platform/haptics';

import { renderApp } from '../helpers/app';
import { openTestRepository } from '../helpers/database';
import { draft } from '../helpers/habits';
import { fakePort } from '../helpers/reminders';

jest.mock('@/platform/haptics', () => ({ markFeedback: jest.fn() }));

// Jueves 24 de diciembre de 2026, a mediodía.
beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 12) });
});

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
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
  await press('Lectura, lunes 21, antes de empezar');
  expect(repository.marks().get(id)).toEqual(new Set(['2026-12-21']));
});

describe('flechas de día', () => {
  const back = () => pressButton('Día anterior');

  it('permiten corregir hasta hace siete días, y no más atrás', async () => {
    const { repository } = await openTestRepository();
    const id = repository.createHabit(draft(), '2026-12-01');
    repository.toggleMark(id, '2026-12-14');
    await renderApp(repository);
    expect(screen.getByRole('button', { name: 'Día siguiente' })).toBeDisabled();

    await back();
    expect(screen.getByText('Ayer · mié 23 dic')).toBeOnTheScreen();
    expect(screen.getByText('Miércoles, 23 de diciembre')).toBeOnTheScreen();
    expect(screen.getByText('0 de 1 hábito ese día')).toBeOnTheScreen();
    // El aviso es de hoy: se oculta, pero sigue ocupando su sitio para que la lista no salte.
    expect(screen.queryByText('Si no marcas nada, te aviso a las 22:00')).toBeNull();
    expect(screen.getByText('Si no marcas nada, te aviso a las 22:00', { includeHiddenElements: true })).not.toBeVisible();
    await press('Lectura, miércoles 23, pendiente');
    expect(screen.getByText('1 de 1 hábito ese día')).toBeOnTheScreen();
    // La racha sigue siendo la de hoy.
    expect(screen.getByLabelText('Lectura, todos los días. Llevas 1 día en racha')).toBeOnTheScreen();

    for (let i = 0; i < 6; i++) await back();
    expect(screen.getByText('Hace 7 días · jue 17 dic')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Día anterior' })).toBeDisabled();
    await press('Lectura, jueves 17, pendiente');
    expect(repository.marks().get(id)).toEqual(new Set(['2026-12-14', '2026-12-17', '2026-12-23']));
    expect(screen.getByLabelText('Lectura, miércoles 16, sin marcar, ya no se puede cambiar')).toBeDisabled();
    expect(screen.getByLabelText('Lectura, lunes 14, hecho, ya no se puede cambiar')).toBeDisabled();

    await pressButton('Hace 7 días, jueves, 17 de diciembre. Volver a hoy');
    expect(screen.getByText('0 de 1 hábito hoy')).toBeOnTheScreen();
  });

  it('dicen de qué mes es la cuenta y vuelven a hoy a medianoche', async () => {
    jest.setSystemTime(new Date(2026, 11, 1, 12));
    const { repository } = await openTestRepository();
    const id = repository.createHabit(draft({ scheduleType: 'monthly', timesPerPeriod: 2 }), '2026-11-01');
    repository.toggleMark(id, '2026-11-10');
    await renderApp(repository);
    expect(screen.getByText(/^Nada este mes/)).toBeOnTheScreen();
    await back();
    expect(screen.getByText(/^1 de 2 en noviembre/)).toBeOnTheScreen();

    await act(async () => {
      jest.advanceTimersByTime(12 * 3_600_000 + 1000);
    });
    expect(screen.getByText('Miércoles, 2 de diciembre')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Día siguiente' })).toBeDisabled();
  });

  it('no aparecen si aún no hay hábitos', async () => {
    const { repository } = await openTestRepository();
    await renderApp(repository);
    expect(screen.queryByRole('button', { name: 'Día anterior' })).toBeNull();
  });
});

describe('vista de iconos', () => {
  it('marca el día que se está viendo, vibra y se recuerda al reiniciar', async () => {
    const { repository } = await openTestRepository();
    const id = repository.createHabit(draft(), '2026-12-01');
    await renderApp(repository);
    await press('Lectura, martes 22, pendiente');
    expect(markFeedback).toHaveBeenLastCalledWith(true);

    await pressButton('Ver solo los iconos');
    expect(screen.queryByLabelText('Lectura, martes 22, hecho')).toBeNull();
    await press('Lectura, jueves 24, pendiente');
    expect(screen.getByText('1 de 1 hábito hoy')).toBeOnTheScreen();
    await press('Lectura, jueves 24, hecho');
    expect(markFeedback).toHaveBeenLastCalledWith(false);
    await pressButton('Día anterior');
    await press('Lectura, miércoles 23, pendiente');
    expect(markFeedback).toHaveBeenCalledTimes(4);
    expect(repository.marks().get(id)).toEqual(new Set(['2026-12-22', '2026-12-23']));

    await screen.unmount();
    await renderApp(repository);
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    await pressButton('Ver la semana');
    expect(screen.getAllByRole('checkbox')).toHaveLength(7);
    expect(repository.settings().todayView).toBe('week');
  });

  it('un hábito que no toca no se puede marcar, pero sí editar con una pulsación larga', async () => {
    const { repository } = await openTestRepository();
    repository.updateSettings({ todayView: 'icons' });
    const id = repository.createHabit(draft({ scheduleType: 'days', scheduleDays: [1] }), '2026-12-22');
    await renderApp(repository);
    const tile = screen.getByLabelText('Lectura, jueves 24, no toca');
    expect(tile).toBeDisabled();
    await fireEvent.press(tile);
    expect(repository.marks().get(id)).toBeUndefined();
    await fireEvent(tile, 'longPress');
    expect(await screen.findByLabelText('Nombre')).toBeOnTheScreen();
  });

  it('no se ofrece si aún no hay hábitos', async () => {
    const { repository } = await openTestRepository();
    await renderApp(repository);
    expect(screen.queryByRole('button', { name: 'Ver solo los iconos' })).toBeNull();
  });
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
  await pressButton('No archivar');
  expect(repository.archivedHabits()).toHaveLength(0);
  await pressButton('Archivar hábito');
  expect(screen.getByText('¿Archivar «Leer»?')).toBeOnTheScreen();
  await pressButton('Archivar');
  expect(await screen.findByText('Todavía no tienes hábitos')).toBeOnTheScreen();
  expect(repository.archivedHabits()).toHaveLength(1);
});

it('la tarjeta deja de anunciar un aviso cuando pasa su hora', async () => {
  const { repository } = await openTestRepository();
  repository.createHabit(draft({ reminderTime: '12:05' }), '2026-12-24');
  await renderApp(repository);
  expect(await screen.findByText('Lectura: te aviso a las 12:05')).toBeOnTheScreen();
  for (let minute = 0; minute < 6; minute++) await act(async () => jest.advanceTimersByTime(60_000));
  expect(screen.getByText('Todavía puedes marcarlo antes de medianoche')).toBeOnTheScreen();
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

  expect(await screen.findByText('Nada este mes · Aún sin racha')).toBeOnTheScreen();
  await press('Voluntariado, martes 22, antes de empezar');
  await press('Voluntariado, jueves 24, pendiente');
  expect(screen.getByText('2 de 2 este mes · Llevas 1 mes en racha')).toBeOnTheScreen();
});

it('un hábito semanal dice cuánto lleva la semana que se está viendo', async () => {
  const { repository } = await openTestRepository();
  const id = repository.createHabit(draft({ scheduleType: 'weekly', timesPerPeriod: 3 }), '2026-12-01');
  for (const day of ['2026-12-19', '2026-12-20', '2026-12-22']) repository.toggleMark(id, day);
  await renderApp(repository);
  expect(screen.getByText('1 de 3 esta semana · Aún sin racha')).toBeOnTheScreen();
  await press('Lectura, jueves 24, pendiente');
  expect(screen.getByText('2 de 3 esta semana · Aún sin racha')).toBeOnTheScreen();
  // Del jueves al domingo anterior.
  for (let i = 0; i < 4; i++) await pressButton('Día anterior');
  expect(screen.getByText('2 de 3 esa semana · Aún sin racha')).toBeOnTheScreen();
});

it('los días que pasó archivado se pueden marcar, pero no se dan por pendientes', async () => {
  const { repository } = await openTestRepository();
  const id = repository.createHabit(draft(), '2026-12-01');
  repository.archiveHabit(id, '2026-12-22');
  repository.restoreHabit(id, '2026-12-24');
  await renderApp(repository);
  expect(screen.getByLabelText('Lectura, lunes 21, pendiente')).toBeEnabled();
  await press('Lectura, miércoles 23, archivado');
  expect(screen.getByLabelText('Lectura, miércoles 23, hecho')).toBeOnTheScreen();
});

it('al editar un hábito se puede activar, conservar y quitar su recordatorio', async () => {
  const { repository } = await openTestRepository();
  const id = repository.createHabit(draft(), '2026-12-24');
  await renderApp(repository);
  const toggle = (on: boolean) => fireEvent(screen.getByRole('switch', { name: 'Recordatorio' }), 'valueChange', on);

  await press(/^Lectura, todos los días/);
  await fireEvent.press(await screen.findByRole('button', { name: 'Continuar' }));
  await toggle(true);
  await pressButton('Guardar cambios');
  expect(repository.habit(id)?.reminderTime).toBe('09:00');

  await fireEvent.press(await screen.findByLabelText(/^Lectura, todos los días, a las 09:00/));
  await fireEvent.press(await screen.findByRole('button', { name: 'Continuar' }));
  await pressButton('Guardar cambios');
  expect(repository.habit(id)?.reminderTime).toBe('09:00');

  await fireEvent.press(await screen.findByLabelText(/^Lectura, todos los días, a las 09:00/));
  await fireEvent.press(await screen.findByRole('button', { name: 'Continuar' }));
  await toggle(false);
  await pressButton('Guardar cambios');
  expect(repository.habit(id)?.reminderTime).toBeNull();
});

it('crea un hábito con recordatorio a su hora y programa el aviso', async () => {
  const { repository } = await openTestRepository();
  await renderApp(repository, '/habit/new');
  await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Medicación');
  await press('Píldora');
  await pressButton('Continuar');
  await press(/^Días concretos/);
  await fireEvent(screen.getByRole('switch', { name: 'Recordatorio' }), 'valueChange', true);
  await press(/^Recordatorio a las 09:00/);
  await press('Las 08');
  await pressButton('Guardar');
  expect(screen.getByText('Medicación · L, X, V, a las 08:00')).toBeOnTheScreen();
  await pressButton('Crear hábito');

  expect(await screen.findByText('Hoy no te toca ningún hábito')).toBeOnTheScreen();
  expect(repository.activeHabits()).toMatchObject([{ icon: 'pill', reminderTime: '08:00' }]);
  await act(async () => {});
  expect(fakePort.scheduled[0]).toMatchObject({ kind: 'habit', title: 'Medicación', at: new Date(2026, 11, 25, 8) });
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

describe('primer arranque', () => {
  it('pide el nombre una sola vez y saluda con él', async () => {
    const { repository } = await openTestRepository();
    await renderApp(repository, '/', { welcome: true });
    expect(screen.getByRole('header', { name: '¿Cómo te llamas?' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Empezar' })).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Tu nombre'), 'Fernando');
    await pressButton('Empezar');
    expect(await screen.findByRole('header', { name: 'Hola Fernando' })).toBeOnTheScreen();

    await screen.unmount();
    await renderApp(repository, '/', { welcome: true });
    expect(screen.getByRole('header', { name: 'Hola Fernando' })).toBeOnTheScreen();
  });

  it('se puede seguir sin nombre y no insiste', async () => {
    const { repository } = await openTestRepository();
    await renderApp(repository, '/', { welcome: true });
    await pressButton('Seguir sin nombre');
    expect(await screen.findByRole('header', { name: 'Hoy' })).toBeOnTheScreen();
    expect(repository.settings().userName).toBe('');
  });
});

describe('recuperar un día', () => {
  /** Lunes, martes y jueves; hoy es miércoles 23 y el martes se falló. */
  async function setup() {
    jest.setSystemTime(new Date(2026, 11, 23, 12));
    const { repository } = await openTestRepository();
    const id = repository.createHabit(draft({ scheduleType: 'days', scheduleDays: [1, 2, 4] }), '2026-12-21');
    repository.toggleMark(id, '2026-12-21');
    return { repository, id };
  }
  const OFFERED = 'Lectura, miércoles 23, no toca, puedes recuperar el martes';

  it('pide confirmación, conserva la racha y se puede deshacer', async () => {
    const { repository, id } = await setup();
    await renderApp(repository);
    expect(screen.getByText('Has cumplido 1 de 2 días. Puedes recuperar el martes hoy')).toBeOnTheScreen();

    await press(OFFERED);
    expect(screen.getByText('¿Recuperar el martes 22?')).toBeOnTheScreen();
    expect(screen.getByText('Se marcará hoy, miércoles 23, y el martes contará como cumplido.')).toBeOnTheScreen();
    await pressButton('Cancelar');
    expect(repository.marks().get(id)).toEqual(new Set(['2026-12-21']));

    await press(OFFERED);
    await pressButton('Recuperar');
    expect(markFeedback).toHaveBeenLastCalledWith(true);
    expect(repository.marks().get(id)).toEqual(new Set(['2026-12-21', '2026-12-23']));
    expect(screen.getByLabelText('Lectura, martes 22, recuperado el miércoles')).toBeOnTheScreen();
    expect(screen.getByLabelText(/Llevas 2 días en racha$/)).toBeOnTheScreen();

    // Quitarla no pregunta, y el martes vuelve a ser un fallo.
    await press('Lectura, miércoles 23, hecho');
    expect(screen.queryByText('¿Recuperar el martes 22?')).toBeNull();
    expect(screen.getByLabelText('Lectura, martes 22, pendiente')).toBeOnTheScreen();
  });

  it('un día normal se sigue marcando sin preguntar', async () => {
    const { repository } = await setup();
    await renderApp(repository);
    await press('Lectura, martes 22, pendiente');
    expect(screen.getByLabelText('Lectura, martes 22, hecho')).toBeOnTheScreen();
    expect(screen.getByLabelText('Lectura, miércoles 23, no toca')).toBeDisabled();
  });

  it('se puede quitar al editar el hábito, sin perder lo ya recuperado', async () => {
    const { repository, id } = await setup();
    repository.toggleMark(id, '2026-12-23', '2026-12-22');
    await renderApp(repository, `/habit/${id}`);
    await pressButton('Continuar');
    await fireEvent(screen.getByRole('switch', { name: 'Recuperar días fallados' }), 'valueChange', false);
    await pressButton('Guardar cambios');
    expect(repository.habit(id)?.recoverable).toBe(false);
    expect(await screen.findByLabelText('Lectura, martes 22, recuperado el miércoles')).toBeOnTheScreen();

    // Al quitar la marca, el martes vuelve a ser un fallo y ya no se ofrece.
    await press('Lectura, miércoles 23, hecho');
    expect(screen.getByLabelText('Lectura, martes 22, pendiente')).toBeOnTheScreen();
    expect(screen.getByLabelText('Lectura, miércoles 23, no toca')).toBeDisabled();
    expect(screen.queryByText(/Puedes recuperar/)).toBeNull();
  });

  it('solo se pregunta en los hábitos de días concretos, y de entrada se puede', async () => {
    const { repository } = await openTestRepository();
    await renderApp(repository, '/habit/new');
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Piscina');
    await pressButton('Continuar');
    expect(screen.queryByRole('switch', { name: 'Recuperar días fallados' })).toBeNull();
    await press(/^Días concretos/);
    expect(screen.getByRole('switch', { name: 'Recuperar días fallados' })).toBeChecked();
    await fireEvent(screen.getByRole('switch', { name: 'Recuperar días fallados' }), 'valueChange', false);
    await pressButton('Crear hábito');
    expect(repository.activeHabits()).toMatchObject([{ name: 'Piscina', recoverable: false }]);
  });

  it('también en la vista de iconos', async () => {
    const { repository, id } = await setup();
    repository.updateSettings({ todayView: 'icons' });
    await renderApp(repository);
    expect(screen.getByText('Recuperar martes')).toBeOnTheScreen();
    await press(OFFERED);
    await pressButton('Recuperar');
    expect(repository.marks().covered.get(id)).toEqual(new Map([['2026-12-22', '2026-12-23']]));
    await pressButton('Día anterior');
    expect(screen.getByText('Recuperado')).toBeOnTheScreen();
    expect(screen.getByText('1 de 1 hábito ese día')).toBeOnTheScreen();
  });

  it('y en el panel de un grupo, sin entrar en «marcar los que faltan»', async () => {
    const { repository, id } = await setup();
    const daily = repository.createHabit(draft({ name: 'Hierro' }), '2026-12-23');
    const other = repository.createHabit(draft({ name: 'Calcio' }), '2026-12-23');
    repository.createGroup({ name: 'Rutina', icon: 'pill', color: '#FF8FA3' }, [id, daily, other]);
    await renderApp(repository);
    await fireEvent.press(screen.getAllByLabelText('Rutina, grupo, miércoles 23, 0 de 2 hechos')[0]);
    expect(await screen.findByText('Puedes recuperar el martes')).toBeOnTheScreen();
    await pressButton('Marcar los 2 que faltan');
    expect(repository.marks().get(id)).toEqual(new Set(['2026-12-21']));
    await press(OFFERED);
    await pressButton('Recuperar');
    expect(repository.marks().covered.get(id)?.get('2026-12-22')).toBe('2026-12-23');

    await pressButton('Cerrar');
    await pressButton('Día anterior');
    await fireEvent.press((await screen.findAllByLabelText(/^Rutina, grupo, martes 22/))[0]);
    expect(await screen.findByText('Recuperado el miércoles')).toBeOnTheScreen();
  });

  it('la confirmación se cierra al pulsar un aviso', async () => {
    const { repository, id } = await setup();
    const daily = repository.createHabit(draft({ name: 'Hierro' }), '2026-12-23');
    repository.createGroup({ name: 'Rutina', icon: 'pill', color: '#FF8FA3' }, [daily]);
    await renderApp(repository);
    for (const opened of [id, daily]) {
      await press(OFFERED);
      expect(screen.getByText('¿Recuperar el martes 22?')).toBeOnTheScreen();
      await act(async () => fakePort.open([opened]));
      expect(screen.queryByText('¿Recuperar el martes 22?', { includeHiddenElements: true })).toBeNull();
    }
    expect(await screen.findByText('Hoy · mié 23 dic — 0 de 1')).toBeOnTheScreen();
  });
});
