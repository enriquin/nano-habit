import { toDay } from '@/domain/day';
import type { Habit, Marks } from '@/domain/habit';
import { describeTonight, LAST_TIMED_BODY, PLAN_DAYS, planReminders, REMINDER_DAYS } from '@/domain/reminders';
import { defaultSettings, type Settings } from '@/domain/settings';

import { habit, marksOf } from '../helpers/habits';

const at = (hours: number, minutes = 0) => new Date(2026, 11, 24, hours, minutes); // jueves 24
const none = marksOf({});
const IOS = 60;
const ANDROID = 400;

function plan(options: { habits?: Habit[]; marks?: Marks; now?: Date; settings?: Partial<Settings> } = {}) {
  const { habits = [habit({ createdAt: '2026-12-24' })], marks = none, now = at(12), settings } = options;
  return planReminders({ habits, marks, now, settings: { ...defaultSettings, ...settings } }, IOS).map(
    ({ at: date, title }) => `${toDay(date).slice(5)} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')} ${title}`,
  );
}

it('hoy por la noche, y desde mañana cuenta los días sin marcar', () => {
  expect(plan().slice(0, 5)).toEqual([
    '12-24 22:00 Hoy te falta marcar',
    '12-25 09:00 Ayer se te pasó Lectura',
    '12-25 22:00 Hoy te falta marcar',
    '12-26 09:00 Llevas 2 días sin marcar',
    '12-26 22:00 Hoy te falta marcar',
  ]);
});

it('al marcar hoy desaparece el de las 22:00 y la cuenta empieza un día después', () => {
  expect(plan({ marks: marksOf({ 1: ['2026-12-24'] }) }).slice(0, 2)).toEqual([
    '12-25 22:00 Hoy te falta marcar',
    '12-26 09:00 Ayer se te pasó Lectura',
  ]);
});

it('basta con marcar un hábito de varios', () => {
  const habits = [habit({ id: 1 }), habit({ id: 2 })];
  expect(plan({ habits, marks: marksOf({ 2: ['2026-12-24'] }) })[0]).toBe('12-25 22:00 Hoy te falta marcar');
});

it('no programa nada en el pasado', () => {
  const habits = [habit({ createdAt: '2026-12-20' })];
  expect(plan({ habits, now: at(8, 59) })[0]).toBe('12-24 09:00 Llevas 4 días sin marcar');
  expect(plan({ habits, now: at(9) })[0]).toBe('12-24 22:00 Hoy te falta marcar');
  expect(plan({ habits, now: at(22) })[0]).toBe('12-25 09:00 Llevas 5 días sin marcar');
  expect(plan({ habits, now: at(23, 30) })[0]).toBe('12-25 09:00 Llevas 5 días sin marcar');
});

it('cuenta desde la última marca, aunque sea de un hábito archivado', () => {
  const habits = [habit({ id: 1, createdAt: '2026-12-01' }), habit({ id: 2, archivedAt: '2026-12-23' })];
  expect(plan({ habits, marks: marksOf({ 2: ['2026-12-22'] }), now: at(8) })[0]).toBe('12-24 09:00 Llevas 1 día sin marcar');
});

it('los días en que no toca nada ni avisan ni cuentan', () => {
  const habits = [habit({ createdAt: '2026-12-23', scheduleType: 'days', scheduleDays: [1, 3, 5] })];
  expect(plan({ habits }).slice(0, 5)).toEqual([
    '12-25 09:00 La última vez se te pasó Lectura',
    '12-25 22:00 Hoy te falta marcar',
    '12-28 09:00 Llevas 2 días sin marcar',
    '12-28 22:00 Hoy te falta marcar',
    '12-30 09:00 Llevas 3 días sin marcar',
  ]);
});

it('un hábito semanal solo avisa el último día de la semana', () => {
  const habits = [habit({ scheduleType: 'weekly', timesPerPeriod: 2 })];
  expect(plan({ habits }).slice(0, 4)).toEqual([
    '12-27 09:00 Hoy termina la semana',
    '12-27 22:00 Hoy te falta marcar',
    '01-03 09:00 Hoy termina la semana',
    '01-03 22:00 Hoy te falta marcar',
  ]);
  expect(plan({ habits, settings: { firstWeekday: 0 } })[0]).toBe('12-26 09:00 Hoy termina la semana');
});

it('un hábito semanal ya cumplido no avisa hasta que termina la semana siguiente', () => {
  const habits = [habit({ scheduleType: 'weekly', timesPerPeriod: 2 })];
  expect(plan({ habits, marks: marksOf({ 1: ['2026-12-21', '2026-12-22'] }) })[0]).toBe('01-03 09:00 Hoy termina la semana');
});

it('un hábito mensual solo avisa el último día del mes, aunque falte mucho', () => {
  const habits = [habit({ scheduleType: 'monthly', timesPerPeriod: 1 })];
  expect(plan({ habits, now: new Date(2026, 11, 1) })).toEqual([
    '12-31 09:00 Hoy termina el mes',
    '12-31 22:00 Hoy te falta marcar',
    '01-31 09:00 Hoy termina el mes',
    '01-31 22:00 Hoy te falta marcar',
  ]);
  expect(plan({ habits, marks: marksOf({ 1: ['2026-12-10'] }) })[0]).toBe('01-31 09:00 Hoy termina el mes');
});

it('cada aviso lleva solo los hábitos que nombra', () => {
  const habits = [
    habit({ id: 1, name: 'Leer' }),
    habit({ id: 2, name: 'Correr', scheduleType: 'weekly', timesPerPeriod: 1 }),
  ];
  // Domingo, con la lectura al día: por la mañana solo se avisa de la semana.
  const [morning, night] = planReminders(
    { habits, marks: marksOf({ 1: ['2026-12-26'] }), now: new Date(2026, 11, 27, 8), settings: defaultSettings },
    IOS,
  );
  expect(morning).toMatchObject({ body: 'Te falta: Correr', habitIds: [2] });
  expect(night).toMatchObject({ body: 'Leer, Correr', habitIds: [1, 2] });
});

it('mezcla frecuencias: cada día avisa solo de lo que corresponde', () => {
  const habits = [
    habit({ id: 1, name: 'Leer', createdAt: '2026-12-26' }),
    habit({ id: 2, name: 'Correr', scheduleType: 'weekly', timesPerPeriod: 1 }),
    habit({ id: 3, name: 'Ahorrar', scheduleType: 'monthly', timesPerPeriod: 1 }),
  ];
  const text = (day: string, marks = none) =>
    planReminders({ habits, marks, now: new Date(2026, 11, 26, 12), settings: defaultSettings }, IOS)
      .filter(({ at: date }) => toDay(date) === day)
      .map(({ title, body }) => `${title} | ${body}`);

  expect(text('2026-12-26')).toEqual(['Hoy te falta marcar | Leer']);
  expect(text('2026-12-27')).toEqual([
    'Ayer se te pasó Leer | Hoy termina la semana y te falta: Correr',
    'Hoy te falta marcar | Leer, Correr',
  ]);
  expect(text('2026-12-31')).toEqual([
    'Llevas 5 días sin marcar | Hoy termina el mes y te falta: Ahorrar',
    'Hoy te falta marcar | Leer, Ahorrar',
  ]);
  // Marcar el diario no se lleva por delante el único aviso de la semana.
  expect(text('2026-12-27', marksOf({ 1: ['2026-12-27'] }))).toEqual([
    'Hoy termina la semana | Te falta: Correr',
    'Hoy te falta marcar | Correr',
  ]);
});

it('si la semana y el mes terminan a la vez, lo dice en un solo aviso', () => {
  const habits = [
    habit({ id: 1, scheduleType: 'weekly', timesPerPeriod: 1 }),
    habit({ id: 2, scheduleType: 'monthly', timesPerPeriod: 1 }),
  ];
  // El 31 de enero de 2027 es domingo.
  expect(plan({ habits, now: new Date(2027, 0, 31, 8) }).slice(0, 2)).toEqual([
    '01-31 09:00 Hoy terminan la semana y el mes',
    '01-31 22:00 Hoy te falta marcar',
  ]);
});

it('respeta los ajustes', () => {
  expect(plan({ settings: { nightEnabled: false } }).every((line) => /Llevas|se te pasó/.test(line))).toBe(true);
  expect(plan({ settings: { morningEnabled: false } }).every((line) => line.includes('falta'))).toBe(true);
  expect(plan({ settings: { nightEnabled: false, morningEnabled: false } })).toEqual([]);
  expect(plan({ settings: { nightTime: '20:30' } })[0]).toBe('12-24 20:30 Hoy te falta marcar');
});

it('sin hábitos activos no avisa', () => {
  expect(plan({ habits: [] })).toEqual([]);
  expect(plan({ habits: [habit({ archivedAt: '2026-12-20' })] })).toEqual([]);
});

it('mantiene la hora local cuando cambia la hora', () => {
  expect(new Date(2026, 2, 28).getTimezoneOffset()).not.toBe(new Date(2026, 2, 30).getTimezoneOffset());
  const lines = plan({ habits: [habit({ createdAt: '2026-03-01' })], now: new Date(2026, 2, 27, 0) });
  expect(lines.slice(0, 8).map((line) => line.slice(0, 11))).toEqual([
    '03-27 09:00', '03-27 22:00', '03-28 09:00', '03-28 22:00', '03-29 09:00', '03-29 22:00', '03-30 09:00', '03-30 22:00',
  ]);
});

it('nunca llega a los 64 avisos pendientes que admite iOS', () => {
  const daily = habit({ createdAt: '2026-01-01' });
  expect(plan({ habits: [daily], now: at(0) })).toHaveLength(REMINDER_DAYS * 2);

  const habits = [
    daily,
    habit({ id: 2, scheduleType: 'weekly', timesPerPeriod: 1 }),
    habit({ id: 3, scheduleType: 'monthly', timesPerPeriod: 1 }),
  ];
  for (let day = 0; day < 31; day++) {
    const reminders = planReminders({ habits, marks: none, now: new Date(2026, 11, 24 + day), settings: defaultSettings }, IOS);
    expect(reminders.length).toBeLessThanOrEqual(46);
  }

  // Con muchas horas distintas se quedan las más próximas, en orden.
  const timed = Array.from({ length: 6 }, (_, i) => habit({ id: 10 + i, reminderTime: `1${i}:00` }));
  const reminders = planReminders({ habits: [...habits, ...timed], marks: none, now: at(0), settings: defaultSettings }, IOS);
  expect(reminders).toHaveLength(IOS);
  expect(toDay(reminders.at(-1)!.at) < '2027-01-03').toBe(true);
});

describe('no fallar dos veces', () => {
  const read = habit({ id: 1, name: 'Leer' });
  const run = habit({ id: 2, name: 'Correr' });
  const RUN_DAYS = ['2026-12-21', '2026-12-22', '2026-12-23'];
  const morning = (habits: Habit[], marks: Marks, now = at(8)) =>
    planReminders({ habits, marks, now, settings: defaultSettings }, IOS).find(({ at: date }) => date.getTime() === at(9).getTime() && now < date);

  it('avisa del primer fallo de un hábito aunque se marcaran los demás', () => {
    expect(morning([read, run], marksOf({ 1: ['2026-12-21', '2026-12-22'], 2: RUN_DAYS }))).toMatchObject({
      title: 'Ayer se te pasó Leer',
      body: 'Hoy es el día importante: no lo dejes pasar.',
      habitIds: [1],
    });
  });

  it('no insiste tras el segundo fallo, y vuelve a avisar si se retoma y se falla otra vez', () => {
    expect(morning([read, run], marksOf({ 1: ['2026-12-21'], 2: RUN_DAYS }))).toBeUndefined();
    expect(morning([read, run], marksOf({ 1: ['2026-12-20', '2026-12-22'], 2: RUN_DAYS }))?.title).toBe('Ayer se te pasó Leer');
  });

  it('desaparece al marcarlo hoy, o al corregir ayer', () => {
    const until22 = ['2026-12-21', '2026-12-22'];
    expect(morning([read, run], marksOf({ 1: [...until22, '2026-12-24'], 2: RUN_DAYS }))).toBeUndefined();
    expect(morning([read, run], marksOf({ 1: [...until22, '2026-12-23'], 2: RUN_DAYS }))).toBeUndefined();
  });

  it('si fallan varios, van juntos', () => {
    const water = habit({ id: 3, name: 'Agua' });
    const marks = marksOf({ 1: ['2026-12-22'], 2: ['2026-12-22'], 3: RUN_DAYS });
    expect(morning([read, run, water], marks)).toMatchObject({ title: 'Ayer se te pasaron Leer, Correr', habitIds: [1, 2] });
  });

  it('en días concretos espera al siguiente que toca', () => {
    const lj = habit({ id: 1, name: 'Leer', scheduleType: 'days', scheduleDays: [1, 4] });
    const lines = (now: Date) => plan({ habits: [lj, run], marks: marksOf({ 1: ['2026-12-17'], 2: RUN_DAYS }), now }).filter((line) => line.includes('Leer'));
    // Falló el lunes 21: ni martes ni miércoles, sino el jueves 24.
    expect(lines(new Date(2026, 11, 22, 8))[0]).toBe('12-24 09:00 La última vez se te pasó Leer');
  });

  it('lo que pasó antes de archivarlo no cuenta al restaurarlo', () => {
    const restored = { ...read, pauses: [{ from: '2026-12-10', to: '2026-12-24' }] };
    expect(morning([restored, run], marksOf({ 1: ['2026-12-08'], 2: RUN_DAYS }))).toBeUndefined();
  });

  it('con hora propia lo dice en su aviso, sin añadir otro', () => {
    const timed = { ...read, reminderTime: '20:00' };
    const marks = marksOf({ 1: ['2026-12-22'], 2: RUN_DAYS });
    expect(morning([timed, run], marks)).toBeUndefined();
    const own = planReminders({ habits: [timed, run], marks, now: at(8), settings: defaultSettings }, IOS).filter(({ kind }) => kind === 'habit');
    expect(own.slice(0, 2).map(({ title, body }) => `${title} | ${body}`)).toEqual([
      'Leer | Ayer se te pasó Leer. Hoy es el día importante: no lo dejes pasar.',
      'Leer | Es la hora. Márcalo cuando lo hagas.',
    ]);
  });
});

describe('hábitos con hora propia', () => {
  const pills = habit({ id: 5, name: 'Medicación', scheduleType: 'days', scheduleDays: [1, 4], reminderTime: '14:30' });

  it('avisa a su hora los días elegidos, sin entrar en los avisos generales', () => {
    expect(plan({ habits: [pills] }).slice(0, 3)).toEqual(['12-24 14:30 Medicación', '12-28 14:30 Medicación', '12-31 14:30 Medicación']);
    expect(plan({ habits: [pills], settings: { nightEnabled: false, morningEnabled: false } })[0]).toBe('12-24 14:30 Medicación');
  });

  it('al marcarlo se cancela solo el suyo, y el de la noche sigue', () => {
    const habits = [habit({ createdAt: '2026-12-24' }), pills];
    const lines = plan({ habits, marks: marksOf({ 5: ['2026-12-24'] }) });
    expect(lines[0]).toBe('12-24 22:00 Hoy te falta marcar');
    expect(lines).toContain('12-28 14:30 Medicación');
  });

  it('marcar otro hábito no lo cancela', () => {
    expect(plan({ habits: [habit(), pills], marks: marksOf({ 1: ['2026-12-24'] }) })[0]).toBe('12-24 14:30 Medicación');
  });

  it('los que coinciden en la hora van en un solo aviso', () => {
    const other = habit({ id: 6, name: 'Agua', reminderTime: '14:30' });
    expect(plan({ habits: [pills, other] }).slice(0, 2)).toEqual(['12-24 14:30 Medicación, Agua', '12-25 14:30 Agua']);
  });

  it('en Android llegan a los 62 días aunque haya varias horas, y el último lo dice', () => {
    const twice = ['08:00', '20:00'].map((reminderTime, i) => habit({ id: 10 + i, reminderTime }));
    const monthly = habit({ id: 3, scheduleType: 'monthly', timesPerPeriod: 1 });
    const reminders = planReminders({ habits: [habit(), monthly, ...twice], marks: none, now: at(0), settings: defaultSettings }, ANDROID);
    const timed = reminders.filter(({ kind }) => kind === 'habit');

    expect(timed).toHaveLength(PLAN_DAYS * 2);
    expect(toDay(timed.at(-1)!.at)).toBe('2027-02-23');
    expect(timed.filter(({ body }) => body === LAST_TIMED_BODY)).toEqual([timed.at(-1)]);
    expect(reminders.filter(({ title }) => title === 'Hoy termina el mes').map(({ at: date }) => toDay(date))).toContain('2027-01-31');
  });

  it('uno semanal avisa a su hora el último día de la semana', () => {
    const weekly = habit({ name: 'Correr', scheduleType: 'weekly', timesPerPeriod: 1, reminderTime: '10:00' });
    expect(plan({ habits: [weekly] })[0]).toBe('12-27 10:00 Correr');
  });
});

describe('tarjeta de Hoy', () => {
  const tonight = (options: { marks?: Marks; now?: Date; settings?: Partial<Settings>; allowed?: boolean; exact?: boolean; habits?: Habit[] } = {}) =>
    describeTonight({
      habits: options.habits ?? [habit({ id: 1, name: 'Leer' }), habit({ id: 2, name: 'Correr' })],
      marks: options.marks ?? none,
      now: options.now ?? at(12),
      settings: { ...defaultSettings, ...options.settings },
      allowed: options.allowed ?? true,
      exact: options.exact ?? true,
    });

  it('dice lo que falta y si habrá aviso', () => {
    expect(tonight()).toEqual({ title: 'Te falta: Leer, Correr', detail: 'Si no marcas nada, te aviso a las 22:00' });
    expect(tonight({ marks: marksOf({ 1: ['2026-12-24'] }) })).toEqual({
      title: 'Te falta: Correr',
      detail: 'Ya has marcado algo, así que esta noche no te aviso',
    });
    expect(tonight({ marks: marksOf({ 1: ['2026-12-24'], 2: ['2026-12-24'] }) })?.title).toBe('Día completo');
  });

  it('no promete un aviso que no va a llegar', () => {
    expect(tonight({ exact: false })?.detail).toMatch(/hacia las 22:00/);
    expect(tonight({ settings: { nightEnabled: false } })?.detail).toMatch(/desactivado/);
    expect(tonight({ allowed: false })?.detail).toMatch(/Permite las notificaciones/);
    expect(tonight({ now: at(22, 1) })?.detail).toMatch(/antes de medianoche/);
  });

  it('con semanales y mensuales dice qué día llegará el aviso', () => {
    const weekly = habit({ name: 'Correr', scheduleType: 'weekly', timesPerPeriod: 1 });
    const monthly = habit({ id: 2, name: 'Ahorrar', scheduleType: 'monthly', timesPerPeriod: 1 });
    expect(tonight({ habits: [weekly] })).toEqual({ title: 'Te falta: Correr', detail: 'Si no llegas al mínimo, te aviso el domingo a las 22:00' });
    expect(tonight({ habits: [monthly], now: new Date(2026, 11, 25, 12) })?.detail).toBe('Si no llegas al mínimo, te aviso el jueves a las 22:00');
    expect(tonight({ habits: [weekly], now: new Date(2026, 11, 27, 12) })?.detail).toBe('Hoy termina la semana: si no lo marcas, te aviso a las 22:00');
  });

  it('anuncia la hora propia y, después, lo que hará la noche', () => {
    const pills = habit({ id: 5, name: 'Medicación', reminderTime: '14:30' });
    expect(tonight({ habits: [pills] })?.detail).toBe('Medicación: te aviso a las 14:30');
    expect(tonight({ habits: [pills], now: at(15) })?.detail).toBe('Todavía puedes marcarlo antes de medianoche');
    expect(tonight({ habits: [pills], allowed: false })?.detail).toMatch(/Permite las notificaciones/);
    expect(tonight({ habits: [pills, habit({ id: 1 })] })?.detail).toBe(
      'Medicación: te aviso a las 14:30. Si no marcas nada, te aviso a las 22:00',
    );
  });

  it('el último día avisa de lo semanal aunque ya se haya marcado otra cosa', () => {
    const habits = [habit({ id: 1, name: 'Leer' }), habit({ id: 2, name: 'Correr', scheduleType: 'weekly', timesPerPeriod: 1 })];
    expect(tonight({ habits, marks: marksOf({ 1: ['2026-12-27'] }), now: new Date(2026, 11, 27, 12) })).toEqual({
      title: 'Te falta: Correr',
      detail: 'Hoy termina la semana: si no lo marcas, te aviso a las 22:00',
    });
  });

  it('calla si hoy no toca nada', () => {
    expect(tonight({ habits: [habit({ scheduleType: 'days', scheduleDays: [1] })] })).toBeNull();
  });
});
