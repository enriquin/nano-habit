import { drawWidget } from '@/ui/widget/HabitsWidget';
import { PADDING, widgetLayout } from '@/ui/widget/layout';
import type { WidgetCell, WidgetView } from '@/ui/widget/view';

// La misma conversión que hace la librería antes de dibujar: falla si un componente no le vale.
const { buildWidgetTree } = jest.requireActual('../../node_modules/react-native-android-widget/src/api/build-widget-tree');

const cell = (changes: Partial<WidgetCell> = {}): WidgetCell => ({
  name: 'Lectura', icon: 'book', color: '#C6F24E', label: 'Lectura, jueves 24, pendiente', look: 'pending',
  tap: { action: 'MARK', data: { habitId: 1 } }, ...changes,
});
const view = (changes: Partial<WidgetView> = {}): WidgetView => ({ theme: 'dark', done: 1, total: 4, streak: '3 días en racha', cells: [cell()], ...changes });
const SIZE = { width: 360, height: 200, fontScale: 1 };
const draw = (v: WidgetView, size = SIZE) => JSON.stringify(buildWidgetTree(drawWidget(v, size)));

const cells = (length: number) => Array.from({ length }, () => cell());

it.each([
  [250, 110, 1], [320, 110, 1.3], [344, 180, 1], [344, 400, 1.4], [800, 300, 2], [180, 110, 1], [360, 104, 1], [360, 60, 1], [360, 224, 1],
])('en %i × %i con letra %f la lista cabe, y asoma media fila si hay sitio', (width, height, fontScale) => {
  const { rowHeight, listHeight, bottom, header, scale } = widgetLayout({ width, height, fontScale }, 12);
  const partial = (listHeight % rowHeight) / rowHeight;
  if (bottom === 0) {
    expect(partial).toBeGreaterThanOrEqual(0.45);
    expect(partial).toBeLessThanOrEqual(0.8);
    expect(rowHeight).toBeGreaterThanOrEqual(48);
  } else expect(partial).toBe(0);
  // La librería recorta la fila que no cabe entera en la lista, y la última lleva el margen.
  expect(rowHeight + (bottom === 0 ? PADDING : 0)).toBeLessThanOrEqual(listHeight);
  expect(listHeight + (header ? 19 * scale + 21 : 0)).toBeLessThanOrEqual(height - PADDING - bottom);
});

it('solo se desliza si no caben todos, y dice cuántos quedan', () => {
  const size = { ...SIZE, height: 344 };
  expect(widgetLayout(size, 5)).toMatchObject({ header: true, hidden: 0 });
  expect(widgetLayout(size, 30)).toMatchObject({ bottom: 0, hidden: 25 });
  expect(draw(view({ cells: cells(5) }), size)).not.toMatch(/ListWidget|al deslizar/);
  const many = draw(view({ cells: cells(30) }), size);
  for (const text of ['ListWidget', '+25', '25 más al deslizar']) expect(many).toContain(text);
});

it('si el inicio le deja muy poco alto quita la cabecera, y el fondo abre la app', () => {
  const size = { ...SIZE, height: 104 };
  expect(widgetLayout(size, 30)).toMatchObject({ header: false, hidden: 29 });
  const low = draw(view({ cells: cells(1) }), size);
  expect(low).not.toContain('1 de 4 hoy');
  expect(low).toContain('Abre Nano Habits');
  // Aunque quepan todos: si no, el toque del fondo se quedaría con los de las filas.
  expect(low).toContain('ListWidget');
});

it('dibuja los dos temas con el del sistema, y solo el elegido si lo hay', () => {
  const both = drawWidget(view({ theme: 'system' }), SIZE) as { light: unknown; dark: unknown };
  expect(JSON.stringify(buildWidgetTree(both.light))).toContain('#F5F6F4');
  expect(JSON.stringify(buildWidgetTree(both.dark))).toContain('#101214');
  expect(draw(view({ theme: 'light' }))).toContain('#F5F6F4');
});

it('lo que hoy no toca no responde al toque, y sin hábitos invita a crear uno', () => {
  expect(draw(view({ cells: [cell({ look: 'off', tap: undefined })] }))).not.toContain('MARK');
  expect(draw(view({ cells: [cell({ look: 'off', tap: undefined })] }))).toContain('No toca');
  expect(draw(view({ cells: [] }))).toMatch(/OPEN_APP.*Todavía no tienes hábitos/);
});
