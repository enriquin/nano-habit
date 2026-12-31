/**
 * Fechas de calendario locales en texto 'YYYY-MM-DD'.
 *
 * `toDay` es el único punto que convierte un instante en un día. A partir de ahí toda la
 * aritmética se hace en UTC sobre año, mes y día, así que ni los cambios de hora ni los
 * viajes mueven una marca de día. El formato permite comparar con `<` y `>`.
 */
export type Day = string;

/** 0 = domingo … 6 = sábado, igual que `Date.getDay()` y `strftime('%w')`. */
export type Weekday = number;

const MS_PER_DAY = 86_400_000;

/** Días hacia atrás, sin contar hoy, en los que se pueden corregir las marcas. */
export const EDITABLE_DAYS = 7;

export const weekdayNames = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const weekdayLetters = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const monthNames = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

const pad = (n: number, length = 2) => String(n).padStart(length, '0');
const toUtc = (day: Day) => Date.parse(`${day}T00:00:00Z`);

function fromUtc(ms: number): Day {
  const date = new Date(ms);
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function toDay(now: Date): Day {
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Instante local en que el reloj marca `time` ('HH:MM') ese día. */
export function atTime(day: Day, time: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(year, month - 1, date, hours, minutes);
}

/** Hora local 'HH:MM'. */
export const isValidTime = (value: unknown): value is string =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export function isValidDay(value: unknown): value is Day {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(toUtc(value)) && fromUtc(toUtc(value)) === value;
}

export const addDays = (day: Day, amount: number): Day => fromUtc(toUtc(day) + amount * MS_PER_DAY);

/** Días que van de `from` a `to`; negativo si `to` es anterior. */
export const diffDays = (from: Day, to: Day): number => Math.round((toUtc(to) - toUtc(from)) / MS_PER_DAY);

export const firstEditableDay = (today: Day): Day => addDays(today, -EDITABLE_DAYS);

/** 'Hoy', 'Ayer' o 'Hace 3 días' */
export function describeDay(day: Day, today: Day): string {
  const back = diffDays(day, today);
  return back === 0 ? 'Hoy' : back === 1 ? 'Ayer' : `Hace ${back} días`;
}

export const weekdayOf = (day: Day): Weekday => new Date(toUtc(day)).getUTCDay();

export const isWeekend = (day: Day): boolean => [0, 6].includes(weekdayOf(day));

export const startOfWeek = (day: Day, firstWeekday: Weekday): Day =>
  addDays(day, -((weekdayOf(day) - firstWeekday + 7) % 7));

export const weekOf = (day: Day, firstWeekday: Weekday): Day[] => {
  const start = startOfWeek(day, firstWeekday);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
};

export const startOfMonth = (day: Day): Day => `${day.slice(0, 7)}-01`;

/** Todos los días del mes de `day`. */
export function monthOf(day: Day): Day[] {
  const start = startOfMonth(day);
  const length = diffDays(start, startOfMonth(addDays(start, 31)));
  return Array.from({ length }, (_, i) => addDays(start, i));
}

/** Los siete días de la semana en el orden en que se muestran. */
export const orderedWeekdays = (firstWeekday: Weekday): Weekday[] =>
  Array.from({ length: 7 }, (_, i) => (firstWeekday + i) % 7);

export const dayOfMonth = (day: Day): number => Number(day.slice(8));

export const monthName = (day: Day) => monthNames[Number(day.slice(5, 7)) - 1];

export const shortMonth = (day: Day): string => monthName(day).slice(0, 3);

/** '30 jun' */
export const shortDate = (day: Day): string => `${dayOfMonth(day)} ${shortMonth(day)}`;

/** ' de 2027', o nada si es el mismo año que `reference`. */
export const describeYear = (day: Day, reference: Day): string => (day.slice(0, 4) === reference.slice(0, 4) ? '' : ` de ${day.slice(0, 4)}`);

/** '30 jun 2027' */
export const formatDate = (day: Day): string => `${shortDate(day)} ${day.slice(0, 4)}`;

const capitalize = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`;

/** 'Diciembre de 2026' */
export const formatMonth = (day: Day): string => `${capitalize(monthName(day))} de ${day.slice(0, 4)}`;

/** 'jue 24 dic' */
export const formatShortDay = (day: Day): string =>
  `${weekdayNames[weekdayOf(day)].slice(0, 3)} ${dayOfMonth(day)} ${shortMonth(day)}`;

/** 'jueves 24 de diciembre', dentro de una frase */
export const spellDay = (day: Day): string => `${weekdayNames[weekdayOf(day)]} ${dayOfMonth(day)} de ${monthName(day)}`;

/** 'Jueves, 24 de diciembre' */
export function formatLongDay(day: Day): string {
  return `${capitalize(weekdayNames[weekdayOf(day)])}, ${dayOfMonth(day)} de ${monthName(day)}`;
}
