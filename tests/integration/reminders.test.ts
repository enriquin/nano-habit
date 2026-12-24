import { toDay } from '@/domain/day';
import type { Reminder } from '@/domain/reminders';
import { crashReporter } from '@/platform/crashReporter';
import { ReminderSync } from '@/platform/reminderSync';

import { openTestRepository } from '../helpers/database';
import { draft } from '../helpers/habits';
import { FakePort } from '../helpers/reminders';

const TODAY = '2026-12-24';
const now = () => new Date(2026, 11, 24, 12);

async function setup() {
  const { repository } = await openTestRepository();
  const port = new FakePort();
  const sync = new ReminderSync(repository, port, now);
  repository.subscribe(sync.refresh);
  return { repository, port, sync };
}

const summary = (reminders: Reminder[]) => reminders.map(({ kind, at }) => `${kind} ${toDay(at)}`);

it('marcar hoy cancela el aviso de esta noche y desmarcar lo devuelve', async () => {
  const { repository, port, sync } = await setup();
  const id = repository.createHabit(draft(), TODAY);
  await sync.refresh();
  expect(summary(port.scheduled)[0]).toBe('night 2026-12-24');

  repository.toggleMark(id, TODAY);
  await sync.refresh();
  expect(summary(port.scheduled)[0]).toBe('night 2026-12-25');

  repository.toggleMark(id, TODAY);
  await sync.refresh();
  expect(summary(port.scheduled)[0]).toBe('night 2026-12-24');
});

it('pide permiso al crear el primer hábito, no antes, y solo una vez', async () => {
  const { repository, port, sync } = await setup();
  port.status = 'undetermined';
  await sync.refresh();
  expect(port.requests).toBe(0);

  const id = repository.createHabit(draft(), TODAY);
  await sync.refresh();
  repository.toggleMark(id, TODAY);
  await sync.refresh();
  expect(port.requests).toBe(1);
  expect(port.scheduled.length).toBeGreaterThan(0);
});

it('sin permiso no programa nada ni insiste', async () => {
  const { repository, port, sync } = await setup();
  port.status = 'undetermined';
  port.answer = 'denied';
  repository.createHabit(draft(), TODAY);
  await sync.refresh();
  await sync.refresh();
  expect(port.requests).toBe(1);
  expect(port.scheduled).toEqual([]);
});

it('archivar el último hábito o apagar los avisos los cancela', async () => {
  const { repository, port, sync } = await setup();
  const id = repository.createHabit(draft(), TODAY);
  repository.updateSettings({ nightEnabled: false, morningEnabled: false });
  await sync.refresh();
  expect(port.scheduled).toEqual([]);

  repository.updateSettings({ nightEnabled: true });
  await sync.refresh();
  expect(port.scheduled.length).toBeGreaterThan(0);
  repository.archiveHabit(id, TODAY);
  await sync.refresh();
  expect(port.scheduled).toEqual([]);
});

it('agrupa una ráfaga de cambios y acaba con el estado final', async () => {
  const { repository, port, sync } = await setup();
  const id = repository.createHabit(draft(), TODAY);
  await sync.refresh();
  const before = port.replacements;

  for (let i = 0; i < 9; i++) repository.toggleMark(id, TODAY);
  await sync.refresh();
  expect(port.replacements - before).toBeLessThanOrEqual(2);
  expect(summary(port.scheduled)[0]).toBe('night 2026-12-25');
});

it('se recupera de un fallo del sistema en el siguiente cambio', async () => {
  const { repository, port, sync } = await setup();
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const replaceAll = port.replaceAll;
  port.replaceAll = async () => {
    throw new Error('fallo del sistema');
  };
  repository.createHabit(draft(), TODAY);
  await sync.refresh();
  expect(warn).toHaveBeenCalled();
  expect(crashReporter.report).toHaveBeenCalledWith(new Error('fallo del sistema'));

  port.replaceAll = replaceAll;
  await sync.refresh();
  expect(port.scheduled.length).toBeGreaterThan(0);
  warn.mockRestore();
});
