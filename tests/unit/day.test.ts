import {
  addDays, atTime, diffDays, formatLongDay, isValidDay, orderedWeekdays, startOfWeek, toDay, weekdayOf, weekOf,
  formatMonth, isWeekend, monthOf,
} from '@/domain/day';

describe('toDay', () => {
  it('usa la fecha local, también junto a la medianoche', () => {
    expect(toDay(new Date(2026, 11, 24, 0, 0, 1))).toBe('2026-12-24');
    expect(toDay(new Date(2026, 11, 24, 23, 59, 59))).toBe('2026-12-24');
  });

  it('atTime es su inversa', () => {
    const date = atTime('2026-12-24', '22:05');
    expect(toDay(date)).toBe('2026-12-24');
    expect([date.getHours(), date.getMinutes()]).toEqual([22, 5]);
  });
});

describe('aritmética de días', () => {
  it.each([
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-03-01', -1, '2027-02-28'],
    ['2028-02-28', 1, '2028-02-29'],
    // Cambios de hora en España: 29 de marzo y 25 de octubre de 2026.
    ['2026-03-28', 1, '2026-03-29'],
    ['2026-03-29', 1, '2026-03-30'],
    ['2026-10-25', 1, '2026-10-26'],
    ['2026-10-26', -1, '2026-10-25'],
  ])('%s %i días → %s', (day, amount, expected) => {
    expect(addDays(day, amount)).toBe(expected);
    expect(diffDays(day, expected)).toBe(amount);
  });

  it('recorre un año entero sin saltarse ni repetir días', () => {
    const days = Array.from({ length: 366 }, (_, i) => addDays('2026-01-01', i));
    expect(new Set(days).size).toBe(366);
    expect(days.at(-1)).toBe('2027-01-01');
    days.forEach((day) => expect(toDay(atTime(day, '09:00'))).toBe(day));
  });
});

it('reconoce el fin de semana', () => {
  const days = ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28'];
  expect(days.map(isWeekend)).toEqual([false, true, true, false]);
});

describe('meses', () => {
  it.each([['2026-12-24', 31], ['2027-02-28', 28], ['2028-02-10', 29], ['2026-11-30', 30]])('%s está en un mes de %i días', (day, length) => {
    const days = monthOf(day);
    expect(days).toHaveLength(length);
    expect(days[0]).toBe(`${day.slice(0, 7)}-01`);
    expect(days[length - 1]).toBe(`${day.slice(0, 7)}-${length}`);
  });

  it('se escribe con el año', () => {
    expect(formatMonth('2026-12-24')).toBe('Diciembre de 2026');
  });
});

describe('semanas', () => {
  it('empieza en el día elegido', () => {
    expect(weekdayOf('2026-12-24')).toBe(4);
    expect(startOfWeek('2026-12-24', 1)).toBe('2026-12-21');
    expect(startOfWeek('2026-12-24', 0)).toBe('2026-12-20');
    expect(startOfWeek('2026-12-27', 1)).toBe('2026-12-21');
    expect(startOfWeek('2026-12-27', 0)).toBe('2026-12-27');
  });

  it('tiene siete días seguidos', () => {
    expect(weekOf('2026-12-31', 1)).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ]);
    expect(orderedWeekdays(1)).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });
});

it('valida el formato y que la fecha exista', () => {
  expect(isValidDay('2028-02-29')).toBe(true);
  for (const value of ['2026-02-29', '2026-13-01', '2026-1-1', '24/12/2026', '', null, 20261224]) {
    expect(isValidDay(value)).toBe(false);
  }
});

it('escribe la fecha en español', () => {
  expect(formatLongDay('2026-12-24')).toBe('Jueves, 24 de diciembre');
  expect(formatLongDay('2026-03-04')).toBe('Miércoles, 4 de marzo');
});
