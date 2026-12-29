import { fireEvent, screen } from '@testing-library/react-native';

import { inkFor, palettes } from '@/ui/theme';
import { habitIcons } from '@/ui/icons';
import { iconImages } from '@/platform/widget/iconImages';
import { MAX_ITEMS, TIMELINE_DAYS, todayProps, todayTimeline, type TodayProps } from '@/ui/widget/today';

import { renderApp } from '../helpers/app';
import { openTestRepository } from '../helpers/database';
import { draft } from '../helpers/habits';

const mockCreated: { name: string; layout: string }[] = [];
jest.mock('expo-widgets', () => ({ createWidget: (name: string, layout: string) => mockCreated.push({ name, layout }) }));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

// Jueves 24 de diciembre de 2026, a mediodía.
const TODAY = '2026-12-24';
const NOW = new Date(2026, 11, 24, 12);
beforeEach(() => jest.useFakeTimers({ now: NOW }));
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function setup() {
  const { repository } = await openTestRepository();
  const [reading, omeprazole, iron] = [draft(), draft({ name: 'Omeprazol' }), draft({ name: 'Hierro' })].map((item) => repository.createHabit(item, '2026-12-01'));
  repository.createHabit(draft({ name: 'Ejercicio', scheduleType: 'days', scheduleDays: [1] }), '2026-12-01');
  const group = repository.createGroup({ name: 'Medicamentos', icon: 'pill', color: '#FF8FA3' }, [omeprazole, iron]);
  return { repository, reading, omeprazole, iron, group };
}

describe('los datos', () => {
  it('lista solo lo que falta, y un grupo ocupa una fila', async () => {
    const { repository, reading, omeprazole, group } = await setup();
    expect(todayProps(repository, TODAY, '').items.map(({ name }) => name)).toEqual(['Lectura', 'Medicamentos']);
    repository.toggleMark(reading, TODAY);
    repository.toggleMark(omeprazole, TODAY);
    expect(todayProps(repository, TODAY, '')).toMatchObject({
      state: 'pending', done: 2, total: 3, more: 0,
      items: [{ name: 'Medicamentos', count: '1 de 2', url: `nanohabit://group/${group}`, ink: { light: inkFor('#FF8FA3', 'light'), dark: '#FF8FA3' } }],
    });
  });

  it('distingue el día completo, el libre y no tener hábitos', async () => {
    const { repository, reading, omeprazole, iron } = await setup();
    for (const id of [reading, omeprazole, iron]) repository.toggleMark(id, TODAY);
    expect(todayProps(repository, TODAY, '')).toMatchObject({ state: 'complete', done: 3, items: [], streak: '1 día en racha' });

    const { repository: other } = await openTestRepository();
    expect(todayProps(other, TODAY, '').state).toBe('none');
    other.createHabit(draft({ scheduleType: 'days', scheduleDays: [1] }), '2026-12-01');
    expect(todayProps(other, TODAY, '').state).toBe('free');
  });

  it('no pide un hábito semanal que ya ha llegado a su mínimo', async () => {
    const { repository } = await openTestRepository();
    const swim = repository.createHabit(draft({ scheduleType: 'weekly', timesPerPeriod: 1 }), '2026-12-01');
    expect(todayProps(repository, TODAY, '').items).toHaveLength(1);
    repository.toggleMark(swim, '2026-12-22');
    expect(todayProps(repository, TODAY, '')).toMatchObject({ state: 'free', items: [] });
  });

  it('cuenta en «y N más» los hábitos sin nombrar, también los del grupo', async () => {
    const { repository, omeprazole } = await setup();
    expect(todayProps(repository, TODAY, '')).toMatchObject({ done: 0, total: 3, more: 1, items: { length: 2 } });
    for (let i = 0; i < 2; i++) repository.createHabit(draft({ name: `Hábito ${i}` }), '2026-12-01');
    expect(todayProps(repository, TODAY, '')).toMatchObject({ done: 0, total: 5, more: 2, items: { length: MAX_ITEMS } });
    repository.toggleMark(omeprazole, TODAY);
    expect(todayProps(repository, TODAY, '')).toMatchObject({ done: 1, total: 5, more: 1, items: { length: MAX_ITEMS } });
  });

  it('dice cuántos no caben', async () => {
    const { repository } = await openTestRepository();
    for (let i = 0; i < MAX_ITEMS + 2; i++) repository.createHabit(draft({ name: `Hábito ${i}` }), '2026-12-01');
    expect(todayProps(repository, TODAY, '')).toMatchObject({ more: 2, items: { length: MAX_ITEMS } });
  });

  it('prepara los días siguientes desde su medianoche y al final pide abrir la app', async () => {
    const { repository, reading, omeprazole, iron } = await setup();
    for (const id of [reading, omeprazole, iron]) repository.toggleMark(id, TODAY);
    const entries = todayTimeline(repository, NOW, 'file:///iconos');
    expect(entries).toHaveLength(TIMELINE_DAYS + 1);
    expect(entries[0]).toMatchObject({ date: NOW, props: { state: 'complete' } });
    expect(entries[1]).toMatchObject({ date: new Date(2026, 11, 25), props: { state: 'pending', done: 0, total: 3, streak: '1 día en racha' } });
    // Dos días después, sin marcas el 25, la racha ya no sigue.
    expect(entries[2].props.streak).toBe('');
    // El lunes también toca Ejercicio.
    expect(entries[4]).toMatchObject({ date: new Date(2026, 11, 28), props: { total: 4 } });
    expect(entries[TIMELINE_DAYS]).toMatchObject({ date: new Date(2027, 0, 7), props: { state: 'stale', items: [] } });
  });
});

it('hay una imagen para cada icono', () => {
  expect(Object.keys(iconImages).sort()).toEqual([...Object.keys(habitIcons), 'check'].sort());
});

describe('el dibujo', () => {
  type Node = { type: string; props: Record<string, unknown> & { children?: unknown } };

  /** Lo ejecuta como iOS: a partir de su texto, y solo con lo que la librería sabe dibujar en un widget. */
  function draw(props: Partial<TodayProps>, environment: Record<string, unknown>) {
    if (mockCreated.length === 0) jest.requireActual('@/platform/widget/TodayWidget');
    const jsx = (type: string, props: Node['props']) => ({ type, props });
    const scope: Record<string, unknown> = { ...jest.requireActual('@expo/ui/swift-ui/modifiers'), _jsx: jsx, _jsxs: jsx, _jsxDEV: jsx };
    for (const name of ['Gauge', 'HStack', 'Image', 'Link', 'ProgressView', 'Spacer', 'Text', 'VStack', 'ZStack']) scope[name] = name;
    const names = Object.keys(scope).filter((name) => /^\w+$/.test(name) && name !== 'default');
    const layout = new Function(...names, `return (${mockCreated[0].layout})`)(...names.map((name) => scope[name]));
    const all: TodayProps = { theme: 'system', state: 'pending', done: 7, total: 10, streak: '3 días en racha', items: [], more: 0, icons: 'file:///iconos', ...props };
    return layout(all, { colorScheme: 'light', widgetRenderingMode: 'fullColor', ...environment }) as Node;
  }

  const nodes = (node: unknown): Node[] =>
    Array.isArray(node) ? node.flatMap(nodes) : node && typeof node === 'object' && 'type' in node ? [node as Node, ...nodes((node as Node).props.children)] : [];
  const textOf = (node: Node) => nodes(node).filter(({ type }) => type === 'Text').map(({ props }) => props.children);

  const items = [
    { name: 'Lectura', icon: 'book', ink: { light: '#637927', dark: '#C6F24E' } },
    { name: 'Medicamentos', icon: 'pill', ink: { light: '#804852', dark: '#FF8FA3' }, count: '1 de 2', url: 'nanohabit://group/9' },
  ];

  it('en mediano enseña lo que falta, y solo el grupo tiene su propio enlace', () => {
    const drawn = draw({ items, more: 2 }, { widgetFamily: 'systemMedium' });
    expect(textOf(drawn)).toEqual(['Hoy', '7', 'de 10', '3 días en racha', 'Lectura', '(1/2) Medicamentos', 'y 2 más']);
    expect(nodes(drawn).filter(({ type }) => type === 'Link').map(({ props }) => props.destination)).toEqual(['nanohabit://group/9']);
    expect(JSON.stringify(drawn)).toContain('file:///iconos/book.png');
  });

  it('en pequeño solo pone el resumen', () => {
    expect(textOf(draw({ items }, { widgetFamily: 'systemSmall' }))).toEqual(['Hoy', '7', 'de 10', '3 días en racha']);
  });

  it.each(['systemSmall', 'systemMedium'])('el día completo cambia el fondo en %s', (widgetFamily) => {
    const drawn = draw({ state: 'complete', done: 10 }, { widgetFamily });
    expect(textOf(drawn)).toEqual(['Día completo', '10 de 10 hoy', '3 días en racha']);
    expect(JSON.stringify(drawn)).toContain('"container":"widget"');
    expect(JSON.stringify(drawn.props.modifiers)).toContain(palettes.light.accent);
  });

  it('en la pantalla de bloqueo pone el anillo o el resumen', () => {
    const ring = draw({ items }, { widgetFamily: 'accessoryCircular', widgetRenderingMode: 'vibrant' });
    expect(textOf(ring)).toEqual(['7/10']);
    // La librería no dibuja en un widget lo que se ponga dentro de Gauge.
    const gauge = nodes(ring).find(({ type }) => type === 'Gauge')!;
    expect(Object.keys(gauge.props).sort()).toEqual(['max', 'min', 'modifiers', 'value']);
    const line = { widgetFamily: 'accessoryRectangular', widgetRenderingMode: 'vibrant' };
    expect(textOf(draw({ items }, line))).toEqual(['7 de 10 hoy', 'Falta: Lectura, Medicamentos']);
    expect(textOf(draw({ state: 'complete' }, line))).toEqual(['Día completo', '3 días en racha']);
  });

  it('usa los colores del tema elegido, y los oscuros si iOS le quita el fondo', () => {
    const colorsIn = (props: Partial<TodayProps>, environment: Record<string, unknown> = {}) => JSON.stringify(draw(props, { widgetFamily: 'systemSmall', ...environment }));
    for (const scheme of ['light', 'dark'] as const) {
      const { background, text, textMuted, accent } = palettes[scheme];
      for (const drawn of [colorsIn({ theme: scheme }), colorsIn({}, { colorScheme: scheme })]) for (const color of [background, text, textMuted, accent]) expect(drawn).toContain(color);
    }
    const complete = colorsIn({ state: 'complete' }, { showsContainerBackground: false });
    expect(complete).toContain(palettes.dark.text);
  });
});

it('el enlace de un grupo abre su panel con Hoy debajo', async () => {
  const { repository, group } = await setup();
  await renderApp(repository, `/group/${group}`);
  expect(screen.getByText('Medicamentos')).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Hoy', includeHiddenElements: true })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: /cerrar/i }));
  expect(screen.getByRole('header', { name: 'Hoy' })).toBeOnTheScreen();
});
