import { BACKUP_VERSION, BackupError, parseBackup, toCsv, toJson, type BackupData } from '@/domain/backup';
import { defaultSettings } from '@/domain/settings';

import { parseBackup as parseWith100 } from '../fixtures/lector-1.0.0';
import { habit } from '../helpers/habits';

const data: BackupData = {
  groups: [{ id: 3, name: 'Deporte', icon: 'dumbbell', color: '#FFA24C' }],
  habits: [
    habit({ id: 1, name: 'Leer; "mucho"', reminderTime: '08:30', endsOn: '2027-06-30' }),
    habit({ id: 7, name: 'Correr', groupId: 3, scheduleType: 'days', scheduleDays: [1, 3], recoverable: false, archivedAt: '2026-12-20', pauses: [{ from: '2026-12-03', to: '2026-12-10' }] }),
  ],
  entries: [
    { habitId: 7, day: '2026-12-02', value: 1, note: null, covers: '2026-11-30' },
    { habitId: 1, day: '2026-12-02', value: 1.5, note: 'línea 1\nlínea 2', covers: null },
    { habitId: 1, day: '2026-12-01', value: 1, note: null, covers: null },
  ],
  settings: { ...defaultSettings, theme: 'dark' },
};
const now = new Date('2026-12-24T12:00:00Z');

/** Exporta los datos, los altera y devuelve el error que da al leerlos. */
function errorAfter(change: (raw: any) => void): string {
  const raw = JSON.parse(toJson(data, now));
  change(raw);
  try {
    parseBackup(JSON.stringify(raw));
  } catch (error) {
    if (error instanceof BackupError) return error.message;
    throw error;
  }
  return 'sin error';
}

it('lo exportado se puede volver a leer igual', () => {
  expect(parseBackup(toJson(data, now))).toEqual(data);
});

it.each(['', 'hola', '[]', 'null', '{}', '{"app":"otra","version":1}'])('rechaza %j', (text) => {
  expect(() => parseBackup(text)).toThrow(BackupError);
});

it.each<[string, (raw: any) => void]>([
  ['versión futura', (raw) => (raw.version = BACKUP_VERSION + 1)],
  ['sin marcas', (raw) => delete raw.entries],
  ['hábito repetido', (raw) => (raw.habits[1].id = 1)],
  ['nombre vacío', (raw) => (raw.habits[0].name = ' ')],
  ['color inválido', (raw) => (raw.habits[0].color = 'red')],
  ['frecuencia desconocida', (raw) => (raw.habits[0].scheduleType = 'yearly')],
  ['días concretos sin días', (raw) => (raw.habits[1].scheduleDays = [])],
  ['día de la semana imposible', (raw) => (raw.habits[1].scheduleDays = [7])],
  ['hora imposible', (raw) => (raw.habits[0].reminderTime = '25:00')],
  ['pausa al revés', (raw) => (raw.habits[1].pauses = [{ from: '2026-12-10', to: '2026-12-03' }])],
  ['pausas que no son una lista', (raw) => (raw.habits[1].pauses = 'no')],
  ['fecha imposible', (raw) => (raw.entries[0].day = '2026-02-30')],
  ['marca sin hábito', (raw) => (raw.entries[0].habitId = 99)],
  ['marca repetida', (raw) => raw.entries.push(raw.entries[0])],
  ['grupo repetido', (raw) => raw.groups.push(raw.groups[0])],
  ['grupo sin nombre', (raw) => (raw.groups[0].name = '')],
  ['valor no numérico', (raw) => (raw.entries[0].value = '1')],
])('rechaza una copia con %s', (_, change) => {
  expect(errorAfter(change)).not.toBe('sin error');
});

it('lee las copias de la versión 1, con otro nombre para las veces', () => {
  const raw = JSON.parse(toJson(data, now));
  raw.version = 1;
  for (const item of raw.habits) {
    item.timesPerWeek = item.timesPerPeriod;
    delete item.timesPerPeriod;
    delete item.reminderTime;
    delete item.pauses;
    delete item.endsOn;
    delete item.recoverable;
  }
  // Entonces los hábitos no tenían hora propia ni pausas.
  expect(parseBackup(JSON.stringify(raw))).toEqual({
    ...data,
    habits: data.habits.map((item) => ({ ...item, reminderTime: null, pauses: [], endsOn: null, recoverable: true })),
  });
});

it('lee las copias de la versión 3, sin pausas', () => {
  const raw = JSON.parse(toJson(data, now));
  raw.version = 3;
  for (const item of raw.habits) delete item.pauses;
  expect(parseBackup(JSON.stringify(raw))).toEqual({ ...data, habits: data.habits.map((item) => ({ ...item, pauses: [] })) });
});

it('lee las copias de la 1.0.0, sin grupos', () => {
  const raw = JSON.parse(toJson(data, now));
  delete raw.groups;
  for (const item of raw.habits) delete item.groupId;
  expect(parseBackup(JSON.stringify(raw))).toEqual({
    ...data,
    groups: [],
    habits: data.habits.map((item) => ({ ...item, groupId: null })),
  });
});

it('lee las copias de la 1.2.0, sin días recuperados', () => {
  const raw = JSON.parse(toJson(data, now));
  for (const item of raw.entries) delete item.covers;
  expect(parseBackup(JSON.stringify(raw))).toEqual({ ...data, entries: data.entries.map((item) => ({ ...item, covers: null })) });
});

it.each(['2026-02-30', '2026-12-02', '2026-12-05', 7])('si el día recuperado no vale (%s), conserva la marca', (covers) => {
  const raw = JSON.parse(toJson(data, now));
  raw.entries[0].covers = covers;
  expect(parseBackup(JSON.stringify(raw)).entries[0]).toEqual({ ...data.entries[0], covers: null });
});

it('lee las copias de la 1.2.0, sin fecha de fin', () => {
  const raw = JSON.parse(toJson(data, now));
  for (const item of raw.habits) delete item.endsOn;
  expect(parseBackup(JSON.stringify(raw))).toEqual({ ...data, habits: data.habits.map((item) => ({ ...item, endsOn: null })) });
});

it.each(['2026-02-30', '2026-11-30', 7])('si la fecha de fin no vale (%s), conserva el hábito sin ella', (endsOn) => {
  const raw = JSON.parse(toJson(data, now));
  raw.habits[0].endsOn = endsOn;
  expect(parseBackup(JSON.stringify(raw)).habits[0]).toEqual({ ...data.habits[0], endsOn: null });
});

it.each([undefined, null, 'no', 0])('si la copia no dice si se puede recuperar (%s), como las de la 1.3.0, se puede', (recoverable) => {
  const raw = JSON.parse(toJson(data, now));
  for (const item of raw.habits) item.recoverable = recoverable;
  expect(parseBackup(JSON.stringify(raw))).toEqual({ ...data, habits: data.habits.map((item) => ({ ...item, recoverable: true })) });
});

it('un hábito que aún no ha empezado conserva su inicio, también al leerlo con la 1.0.0', () => {
  const file = toJson({ ...data, habits: [habit({ createdAt: '2027-01-11' })], entries: [] }, now);
  expect(parseBackup(file).habits[0].createdAt).toBe('2027-01-11');
  expect(parseWith100(file).habits[0].createdAt).toBe('2027-01-11');
});

it('un hábito cuyo grupo no está en la copia queda suelto', () => {
  const raw = JSON.parse(toJson(data, now));
  raw.groups = [];
  expect(parseBackup(JSON.stringify(raw)).habits.map(({ groupId }) => groupId)).toEqual([null, null]);
});

it('unos ajustes que faltan o no valen no impiden importar', () => {
  const raw = JSON.parse(toJson(data, now));
  delete raw.settings;
  const { todayView: _, ...expected } = defaultSettings;
  expect(parseBackup(JSON.stringify(raw)).settings).toEqual(expected);
});

it('la 1.0.0 puede leer lo que exporta esta versión, con todos los hábitos y marcas', () => {
  const raw = JSON.parse(toJson({ ...data, settings: { ...data.settings, todayView: 'icons' } }, now));
  // Un campo que la 1.0.0 no conoce, como los que se añadan más adelante, no le impide importar.
  raw.campoNuevo = [{ id: 1 }];
  raw.habits[0].campoNuevo = 1;
  const { habits, entries } = parseWith100(JSON.stringify(raw));
  expect({ habits, entries }).toEqual({
    habits: data.habits.map(({ groupId: _, endsOn: __, recoverable: ___, ...item }) => item),
    entries: data.entries.map(({ covers: _, ...item }) => item),
  });
});

it('el CSV va ordenado y escapa separadores, comillas y saltos de línea', () => {
  expect(toCsv(data)).toBe(
    '\uFEFFFecha;Hábito;Valor;Nota\r\n' +
      '2026-12-01;"Leer; ""mucho""";1;\r\n' +
      '2026-12-02;"Leer; ""mucho""";1,5;"línea 1\nlínea 2"\r\n' +
      '2026-12-02;Correr;1;\r\n',
  );
});
