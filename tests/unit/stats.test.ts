import { addDays } from '@/domain/day';
import { bestWeekday, compliance, describeHabitStreak, heatmap, historyGrid, monthRange, rate, sumCompliance } from '@/domain/stats';
import { habitStreak } from '@/domain/streaks';
import { layoutCells } from '@/ui/heatmapLayout';

import { habit, marksOf } from '../helpers/habits';

const TODAY = '2026-12-24'; // jueves
const measure = (h: ReturnType<typeof habit>, days: string[], weeks = 1) => compliance(h, marksOf({ 1: days }), TODAY, 1, weeks);

describe('racha rota', () => {
  const describe21 = (h: ReturnType<typeof habit>, days: string[]) => {
    const marks = marksOf({ 1: days });
    return describeHabitStreak(h, marks, habitStreak(h, marks, TODAY, 1), TODAY, 1);
  };
  /** Todos los días anteriores a hoy, de `from` a `count` días atrás, menos los que se indiquen. */
  const daysBack = (count: number, except: number[] = []) =>
    Array.from({ length: count }, (_, i) => i + 1).filter((n) => !except.includes(n)).map((n) => addDays(TODAY, -n));

  it('dice cuánto se ha cumplido de 21 días', () => {
    const old = habit({ createdAt: '2026-10-01' });
    // Racha de 60, un fallo, cinco días cumplidos y otro fallo ayer.
    expect(describe21(old, daysBack(67, [1, 7]))).toBe('Has cumplido 19 de 21 días. Retómalo hoy');
    // Al salir el primero de los 21 días, deja de contar.
    expect(describe21(old, daysBack(67, [1, 22]))).toBe('Has cumplido 20 de 21 días. Retómalo hoy');
  });

  it('en un hábito nuevo cuenta solo desde que se creó', () => {
    expect(describe21(habit({ createdAt: addDays(TODAY, -10) }), daysBack(10, [1]))).toBe('Has cumplido 9 de 10 días. Retómalo hoy');
  });

  it('en días concretos cuenta los previstos, y pide retomarlo el siguiente que toca', () => {
    const marks = ['2026-12-18', '2026-12-21'];
    const lxv = { scheduleType: 'days', scheduleDays: [1, 3, 5], createdAt: '2026-12-16' } as const;
    expect(describe21(habit({ ...lxv, scheduleDays: [...lxv.scheduleDays] }), marks)).toBe('Has cumplido 2 de 4 días. Puedes recuperar el miércoles hoy');
    // Un miércoles que se deja sin recuperar: el lunes ya toca, así que hoy no hay nada que ofrecer.
    const mj = habit({ ...lxv, scheduleDays: [1, 3, 4] });
    expect(describe21(mj, marks)).toMatch(/Retómalo hoy$/);
    expect(describe21(habit({ ...lxv, scheduleDays: [1, 3, 4, 5] }), marks)).toBe('Has cumplido 2 de 5 días. Retómalo hoy');
  });

  it('no enseña un cero, ni cambia los que siguen en racha o los nuevos', () => {
    const old = habit({ createdAt: '2026-10-01' });
    expect(describe21(old, ['2026-10-01'])).toBe('Sin racha ahora. Retómalo hoy');
    expect(describe21(old, daysBack(3))).toBe('Llevas 3 días en racha');
    expect(describe21(old, [])).toBe('Aún sin racha');
  });

  it('en semanales cuenta semanas, sin la que está en curso', () => {
    const weekly = habit({ scheduleType: 'weekly', timesPerPeriod: 2, createdAt: '2026-06-01' });
    // Lunes y martes de cada una de las 15 semanas anteriores, menos la última.
    const weeks = Array.from({ length: 14 }, (_, i) => addDays('2026-12-07', -7 * i)).flatMap((monday) => [monday, addDays(monday, 1)]);
    expect(describe21(weekly, weeks)).toBe('Has cumplido 11 de 12 semanas');
    // Una semana a medias no llega al mínimo, y la de ahora no cuenta ni a favor ni en contra.
    expect(describe21(weekly, [...weeks, '2026-12-14', '2026-12-21'])).toBe('Has cumplido 11 de 12 semanas');
    expect(describe21(weekly, [...weeks, '2026-12-21', '2026-12-22'])).toBe('Llevas 1 semana en racha');
  });

  it('en semanales no cuenta como fallo la semana en que se creó o estuvo archivado', () => {
    // Creado el jueves 26 de noviembre: esa semana no cuenta. Cumple la siguiente y falla las dos últimas.
    const weekly = habit({ scheduleType: 'weekly', timesPerPeriod: 1, createdAt: '2026-11-26' });
    expect(describe21(weekly, ['2026-12-02'])).toBe('Has cumplido 1 de 3 semanas');
    const paused = { ...weekly, pauses: [{ from: '2026-12-08', to: '2026-12-10' }] };
    expect(describe21(paused, ['2026-12-02'])).toBe('Has cumplido 1 de 2 semanas');
  });

  it('en mensuales cuenta meses', () => {
    const monthly = habit({ scheduleType: 'monthly', timesPerPeriod: 1, createdAt: '2026-08-10' });
    // Agosto no se vivió entero ni se cumplió; septiembre y octubre sí se cumplen, y noviembre falla.
    expect(describe21(monthly, ['2026-09-05', '2026-10-31'])).toBe('Has cumplido 2 de 3 meses');
  });
});

describe('cumplimiento', () => {
  it('hoy solo cuenta si está hecho', () => {
    expect(measure(habit(), ['2026-12-21', '2026-12-22'])).toEqual({ done: 2, expected: 3 });
    expect(measure(habit(), ['2026-12-21', '2026-12-22', '2026-12-24'])).toEqual({ done: 3, expected: 4 });
  });

  it('empieza a contar al crear el hábito', () => {
    expect(measure(habit({ createdAt: '2026-12-23' }), [], 16)).toEqual({ done: 0, expected: 1 });
  });

  it('marcar días anteriores a la creación suma, pero no crea fallos', () => {
    const daily = habit({ createdAt: '2026-12-22' });
    const done = ['2026-12-22', '2026-12-23', '2026-12-24'];
    expect(measure(daily, done, 16)).toEqual({ done: 3, expected: 3 });
    expect(measure(daily, ['2026-12-17', ...done], 16)).toEqual({ done: 4, expected: 4 });

    const weekly = habit({ scheduleType: 'weekly', timesPerPeriod: 3, createdAt: '2026-12-22' });
    expect(measure(weekly, ['2026-12-17', ...done], 16)).toEqual({ done: 4, expected: 4 });
  });

  it('en días concretos ignora los que no tocan', () => {
    const lxv = habit({ scheduleType: 'days', scheduleDays: [1, 3, 5] });
    expect(measure(lxv, ['2026-12-21', '2026-12-22'])).toEqual({ done: 1, expected: 2 });
  });

  it('en semanales no pasa del objetivo ni penaliza lo que aún cabe en la semana', () => {
    const weekly = habit({ scheduleType: 'weekly', timesPerPeriod: 3, createdAt: '2026-12-14' });
    expect(measure(weekly, ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-21'], 4)).toEqual({ done: 4, expected: 4 });
    expect(measure(weekly, ['2026-12-14'], 4)).toEqual({ done: 1, expected: 3 });
  });

  it('en semanales prorratea la semana en que se creó', () => {
    const weekly = habit({ scheduleType: 'weekly', timesPerPeriod: 5, createdAt: '2026-12-19' });
    expect(measure(weekly, ['2026-12-19', '2026-12-20'], 4)).toMatchObject({ done: 2 });
    // Dos días posibles la semana pasada; en la actual ya se han perdido tres de siete.
    expect(measure(weekly, ['2026-12-19', '2026-12-20'], 4).expected).toBe(2 + 1);
  });

  it('en mensuales mide los meses que tocan el periodo', () => {
    const monthly = habit({ scheduleType: 'monthly', timesPerPeriod: 2, createdAt: '2026-10-01' });
    // Diciembre aún se puede cumplir: solo cuenta lo hecho.
    expect(measure(monthly, ['2026-12-02'], 1)).toEqual({ done: 1, expected: 1 });
    // Las 4 semanas empiezan el 30 de noviembre, así que ese mes entra entero.
    expect(measure(monthly, ['2026-11-03', '2026-12-02'], 4)).toEqual({ done: 2, expected: 3 });
    // Marcar de más un mes no compensa otro. Septiembre es anterior al hábito.
    expect(measure(monthly, ['2026-10-01', '2026-10-02', '2026-10-03'], 16)).toEqual({ done: 2, expected: 4 });
  });

  it('en mensuales, lo que ya no cabe en el mes cuenta como fallado', () => {
    const monthly = habit({ scheduleType: 'monthly', timesPerPeriod: 10 });
    // Del 24 al 31 quedan 8 días: 2 ya no caben.
    expect(measure(monthly, [], 1)).toEqual({ done: 0, expected: 2 });
  });

  it('sin nada previsto no hay porcentaje', () => {
    expect(rate(measure(habit({ createdAt: TODAY }), []))).toBeNull();
    expect(rate(sumCompliance([{ done: 1, expected: 2 }, { done: 2, expected: 2 }]))).toBe(0.75);
    expect(rate(sumCompliance([]))).toBeNull();
  });
});

describe('mapa de calor', () => {
  const habits = [habit({ id: 1 }), habit({ id: 2 }), habit({ id: 3 })];
  const marks = marksOf({ 1: ['2026-12-21', '2026-12-22', '2026-12-23'], 2: ['2026-12-22', '2026-12-23'], 3: ['2026-12-23'] });

  it('tiene una celda por día y deja vacíos los futuros', () => {
    const cells = heatmap(habits, marks, TODAY, 1, 16);
    expect(cells).toHaveLength(112);
    expect(cells[0].day).toBe('2026-09-07');
    expect(cells.slice(-7).map(({ level }) => level)).toEqual([1, 2, 3, 0, null, null, null]);
    expect(monthRange(cells)).toBe('sep – dic');
  });

  it('se reparte en columnas de siete sin salirse del ancho', () => {
    const rects = layoutCells(heatmap(habits, marks, TODAY, 1, 16), 300);
    expect(rects).toHaveLength(109);
    expect(rects[7]).toMatchObject({ y: 0 });
    const last = rects[rects.length - 1];
    expect(last.x + last.width).toBeCloseTo(300);
  });
});

it('el mejor día es el que más marcas acumula en el periodo', () => {
  const marks = marksOf({ 1: ['2026-12-15', '2026-12-22', '2026-12-23', '2020-01-01'] });
  expect(bestWeekday([habit()], marks, TODAY, 1, 16)).toBe(2);
  expect(bestWeekday([habit()], marksOf({}), TODAY, 1, 16)).toBeNull();
});

describe('tabla de días por hábitos', () => {
  it('agrupa por meses, de lo más reciente al primer día de uso', () => {
    const months = historyGrid([habit({ createdAt: '2026-10-30' })], marksOf({}), TODAY);
    expect(months.map((rows) => [rows[0].day, rows[rows.length - 1].day, rows.length])).toEqual([
      ['2026-12-24', '2026-12-01', 24],
      ['2026-11-30', '2026-11-01', 30],
      ['2026-10-31', '2026-10-30', 2],
    ]);
  });

  it('llega hasta una marca anterior a la creación sin dar por fallados los días intermedios', () => {
    const [rows] = historyGrid([habit({ createdAt: '2026-12-23' })], marksOf({ 1: ['2026-12-21'] }), TODAY);
    expect(rows.map(({ cells }) => cells[0])).toEqual(['open', 'open', 'off', 'done']);
  });

  it('distingue lo hecho, lo que quedó sin hacer y lo que no tocaba', () => {
    const habits = [
      habit({ id: 1, createdAt: '2026-12-21' }),
      habit({ id: 2, createdAt: '2026-12-21', scheduleType: 'days', scheduleDays: [1, 3, 5] }),
      habit({ id: 3, createdAt: '2026-12-23', scheduleType: 'monthly', timesPerPeriod: 1 }),
    ];
    const [rows] = historyGrid(habits, marksOf({ 1: ['2026-12-22', '2026-12-23'], 2: ['2026-12-22', '2026-12-23'] }), TODAY);
    expect(rows).toEqual([
      { day: '2026-12-24', cells: ['open', 'off', 'open'] },
      { day: '2026-12-23', cells: ['done', 'done', 'open'] },
      { day: '2026-12-22', cells: ['done', 'done', 'off'] },
      { day: '2026-12-21', cells: ['open', 'open', 'off'] },
    ]);
  });

  it('sin hábitos está vacía', () => {
    expect(historyGrid([], marksOf({}), TODAY)).toEqual([]);
  });
});
