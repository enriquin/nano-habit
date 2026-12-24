import { fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { parseBackup, toJson } from '@/domain/backup';
import { crashReporter } from '@/platform/crashReporter';
import { deviceState } from '@/platform/deviceState';
import { startCrashReports } from '@/platform/useCrashReports';

import { renderApp } from '../helpers/app';
import { openTestRepository } from '../helpers/database';
import { draft } from '../helpers/habits';
import { fakePort } from '../helpers/reminders';

const TODAY = '2026-12-24';
const QUESTION = '¿Nos avisas si algo falla?';
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 12) });
  deviceState.set({ crashReports: undefined });
  fakePort.punctual = true;
  jest.clearAllMocks();
});

afterEach(() => jest.useRealTimers());

async function setup(url = '/') {
  const { repository } = await openTestRepository();
  repository.createHabit(draft(), TODAY);
  await renderApp(repository, url);
  return repository;
}

it('no activa nada hasta que el usuario contesta', async () => {
  await startCrashReports();
  await setup();
  expect(screen.getByText(QUESTION)).toBeOnTheScreen();
  expect(crashReporter.setConsent).not.toHaveBeenCalled();
});

it.each([
  ['Sí, enviar', true],
  ['No, gracias', false],
])('«%s» se aplica, se recuerda y no se vuelve a preguntar', async (answer, granted) => {
  await setup();
  await press(answer);
  await waitFor(() => expect(screen.queryByText(QUESTION)).toBeNull());
  expect(deviceState.get().crashReports).toBe(granted);

  await startCrashReports();
  expect(jest.mocked(crashReporter.setConsent).mock.calls).toEqual([[granted], [granted]]);
});

it('si el sistema no guarda el permiso, no consta como aceptado', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.mocked(crashReporter.setConsent).mockRejectedValueOnce(new Error('disco lleno'));
  await setup();
  await press('Sí, enviar');
  await waitFor(() => expect(warn).toHaveBeenCalled());
  expect(deviceState.get().crashReports).toBeUndefined();
  warn.mockRestore();
});

it('se puede cambiar en Ajustes', async () => {
  deviceState.set({ crashReports: true });
  await setup('/settings');
  const toggle = screen.getByRole('switch', { name: 'Enviar informes de fallos' });
  expect(toggle).toBeChecked();
  await fireEvent(toggle, 'valueChange', false);
  expect(crashReporter.setConsent).toHaveBeenCalledWith(false);
  expect(deviceState.get().crashReports).toBe(false);
});

it('la respuesta no viaja en la copia', async () => {
  deviceState.set({ crashReports: true });
  const repository = await setup();
  const json = toJson(repository.exportData(), new Date());
  expect(json).not.toContain('crashReports');
  expect(parseBackup(json).settings).not.toHaveProperty('crashReports');
});

it('si Android puede retrasar los avisos, lo dice y ofrece corregirlo', async () => {
  fakePort.punctual = false;
  await setup('/settings');
  const requestExact = jest.spyOn(fakePort, 'requestExact');
  await fireEvent.press(await screen.findByRole('button', { name: /pueden retrasarse/ }));
  expect(requestExact).toHaveBeenCalled();
});

it('la tarjeta de Hoy no promete una hora que Android no garantiza', async () => {
  fakePort.punctual = false;
  await setup();
  expect(await screen.findByText(/te aviso hacia las 22:00/)).toBeOnTheScreen();
});
