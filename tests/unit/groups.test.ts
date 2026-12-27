import { commonGroup, dissolve, flatten, layoutOf, moveItem, setMembers, slotsOf, type Layout } from '@/domain/groups';
import { closedGroupAt, dragGroup, dragHabit } from '@/ui/arrangeDrag';

import { habit } from '../helpers/habits';

const group = (id: number) => ({ id, name: `G${id}`, icon: 'pill', color: '#FF8FA3' });
const loose = (id: number) => ({ kind: 'habit' as const, id });
const grouped = (id: number, ...habits: number[]) => ({ kind: 'group' as const, id, habits });
/** '1 [2 3] 4' */
const show = (layout: Layout) => layout.map((item) => (item.kind === 'habit' ? item.id : `[${item.habits.join(' ')}]`)).join(' ');

const layout: Layout = [loose(1), grouped(9, 2, 3, 4), loose(5), loose(6)];
const open = new Set<number>();
const closed = new Set([9]);

it('un grupo va donde su primer hábito y reúne los que estén sueltos por la lista', () => {
  const habits = [habit({ id: 1 }), habit({ id: 2, groupId: 9 }), habit({ id: 3 }), habit({ id: 4, groupId: 9 })];
  expect(show(layoutOf(habits, [group(8), group(9)]))).toBe('1 [2 4] 3 []');
  // En Hoy no salen los vacíos, y un grupo que no existe no esconde sus hábitos.
  expect(slotsOf(habits, [group(8), group(9)])).toHaveLength(3);
  expect(slotsOf(habits, [])).toHaveLength(4);
});

it('mueve hábitos y grupos dentro de su nivel, sin pasarse de los extremos', () => {
  expect(show(moveItem(layout, 'group', 9, 'up'))).toBe('[2 3 4] 1 5 6');
  expect(show(moveItem(layout, 'habit', 3, 'last'))).toBe('1 [2 4 3] 5 6');
  expect(show(moveItem(layout, 'habit', 2, 'up'))).toBe('1 [2 3 4] 5 6');
  expect(show(moveItem(layout, 'habit', 6, 'first'))).toBe('6 1 [2 3 4] 5');
});

it('cambia los hábitos de un grupo sin perder ninguno', () => {
  expect(show(setMembers(layout, 9, [3, 5]))).toBe('1 [3 5] 2 4 6');
  expect(show(setMembers(layout, 7, [6, 3]))).toBe('1 [6 3] [2 4] 5');
  expect(show(setMembers(layout, 7, [5, 6]))).toBe('1 [2 3 4] [5 6]');
  expect(show(dissolve(layout, 9))).toBe('1 2 3 4 5 6');
});

it('solo hay grupo común si todos los hábitos están en el mismo', () => {
  const habits = [habit({ id: 1 }), habit({ id: 2, groupId: 9 }), habit({ id: 3, groupId: 9 }), habit({ id: 4, groupId: 8 })];
  expect(commonGroup(habits, [2, 3])).toBe(9);
  expect(commonGroup(habits, [1, 2])).toBeNull();
  expect(commonGroup(habits, [2, 4])).toBeNull();
  expect(commonGroup(habits, [])).toBeNull();
});

describe('arrastrar', () => {
  // Filas: 0 = 1, 1 = grupo, 2, 3 y 4 = hábitos 2, 3 y 4, 5 = 5, 6 = 6.
  const drag = (id: number, top: number, from = layout) => show(dragHabit(from, open, id, top));

  it('saca el último del grupo al bajarlo un poco, y vuelve a entrar al subirlo', () => {
    expect(drag(4, 4)).toBe('1 [2 3 4] 5 6');
    expect(drag(4, 4.2)).toBe('1 [2 3 4] 5 6');
    expect(drag(4, 4.3)).toBe('1 [2 3] 4 5 6');
    const out = dragHabit(layout, open, 4, 4.3);
    expect(show(dragHabit(out, open, 4, 4))).toBe('1 [2 3] 4 5 6');
    expect(show(dragHabit(out, open, 4, 3.7))).toBe('1 [2 3 4] 5 6');
  });

  it('saca por arriba, mete entre otros y llega a los extremos', () => {
    expect(drag(2, 1.2)).toBe('1 2 [3 4] 5 6');
    expect(drag(6, 2.1)).toBe('1 [6 2 3 4] 5');
    expect(drag(3, -5)).toBe('3 1 [2 4] 5 6');
    expect(drag(3, 99)).toBe('1 [2 4] 5 6 3');
  });

  it('en un grupo cerrado no entra nada, y uno que se queda vacío sigue ahí', () => {
    expect(show(dragHabit(layout, closed, 6, 2))).toBe('1 [2 3 4] 6 5');
    const one: Layout = [grouped(9, 1), loose(2)];
    expect(drag(1, 1.5, one)).toBe('[] 2 1');
    expect(drag(1, 1.3, one)).toBe('[] 1 2');
    // Para meter algo en uno vacío basta con ponerlo debajo.
    const empty: Layout = [loose(1), loose(2), grouped(9)];
    expect(drag(1, 1.6, empty)).toBe('2 [1]');
    expect(drag(1, 2.4, empty)).toBe('2 [1]');
    expect(drag(1, 2.6, empty)).toBe('2 [] 1');
  });

  it('reconoce el grupo plegado sobre el que se para un hábito', () => {
    expect(closedGroupAt(layout, closed, 5, 1.4)).toBe(9);
    expect(closedGroupAt(layout, closed, 5, 3)).toBeNull();
    expect(closedGroupAt(layout, open, 5, 1)).toBeNull();
  });

  it('un grupo se mueve entero y nunca entra en otro', () => {
    expect(show(dragGroup(layout, open, 9, 0.3))).toBe('[2 3 4] 1 5 6');
    expect(show(dragGroup(layout, open, 9, 1.8))).toBe('1 5 [2 3 4] 6');
    const two: Layout = [grouped(8, 1, 2), grouped(9, 3), loose(4)];
    expect(show(dragGroup(two, open, 9, 1))).toBe('[3] [1 2] 4');
    expect(show(dragGroup(two, open, 9, 2))).toBe('[1 2] [3] 4');
  });

  it('nunca pierde ni repite hábitos', () => {
    let current = layout;
    let seed = 7;
    const next = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let i = 0; i < 2000; i++) {
      const top = next(900) / 100 - 1;
      current = next(4) === 0 ? dragGroup(current, open, 9, top) : dragHabit(current, open, 1 + next(6), top);
      expect(flatten(current).map(({ id }) => id).sort()).toEqual([1, 2, 3, 4, 5, 6]);
    }
  });
});
