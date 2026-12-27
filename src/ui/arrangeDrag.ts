import { groupOf, withoutHabits, type Layout, type LayoutItem } from '@/domain/groups';

/** Fila de la pantalla de ordenar. Todas miden lo mismo, así que su sitio sale de su posición. */
export type ArrangeRow = { key: string; kind: LayoutItem['kind']; id: number; groupId: number | null };

export const rowKey = (kind: LayoutItem['kind'], id: number) => `${kind}-${id}`;

const blockOf = (item: LayoutItem, closed: ReadonlySet<number>): ArrangeRow[] => [
  { key: rowKey(item.kind, item.id), kind: item.kind, id: item.id, groupId: null },
  ...(item.kind === 'group' && !closed.has(item.id)
    ? item.habits.map((id): ArrangeRow => ({ key: rowKey('habit', id), kind: 'habit', id, groupId: item.id }))
    : []),
];

export const rowsOf = (layout: Layout, closed: ReadonlySet<number>): ArrangeRow[] => layout.flatMap((item) => blockOf(item, closed));

/**
 * Dónde queda un hábito al arrastrarlo hasta `top`, medido en filas. Entre dos hábitos de un grupo abierto
 * entra en él. Justo detrás del último hay duda: sigue donde estaba hasta alejarse un cuarto de fila. En uno
 * vacío basta con ponerse debajo.
 */
export function dragHabit(layout: Layout, closed: ReadonlySet<number>, id: number, top: number): Layout {
  const from = groupOf(layout, id);
  const rest = withoutHabits(layout, [id]);
  const rows = rowsOf(rest, closed);
  const index = Math.min(Math.max(Math.round(top), 0), rows.length);
  const loose: LayoutItem = { kind: 'habit', id };
  if (index === 0) return [loose, ...rest];

  const previous = rows[index - 1];
  const owner = previous.kind === 'group' && !closed.has(previous.id) ? previous.id : previous.groupId;
  return rest.flatMap((item): Layout => {
    if (item.kind === 'group' && item.id === owner) {
      const at = previous.kind === 'group' ? 0 : item.habits.indexOf(previous.id) + 1;
      const offset = top - index;
      const inside = at < item.habits.length || (from === owner ? offset <= 0.25 : item.habits.length === 0 ? offset <= 0.5 : offset < -0.25);
      return inside ? [{ ...item, habits: [...item.habits.slice(0, at), id, ...item.habits.slice(at)] }] : [item, loose];
    }
    return owner === null && item.kind === previous.kind && item.id === previous.id ? [item, loose] : [item];
  });
}

/** Grupo plegado sobre el que está el hábito arrastrado, para desplegarlo. */
export function closedGroupAt(layout: Layout, closed: ReadonlySet<number>, id: number, top: number): number | null {
  const over = rowsOf(layout, closed).find((row, i) => row.kind === 'group' && closed.has(row.id) && Math.abs(i - top) < 0.8);
  return over && groupOf(layout, id) !== over.id ? over.id : null;
}

/** Un grupo se arrastra entero y solo cambia de sitio entre lo que está suelto. */
export function dragGroup(layout: Layout, closed: ReadonlySet<number>, id: number, top: number): Layout {
  const isDragged = (item: LayoutItem) => item.kind === 'group' && item.id === id;
  const dragged = layout.filter(isDragged);
  const rest = layout.filter((item) => !isDragged(item));
  let best = 0;
  let offset = 0;
  let distance = Math.abs(top);
  rest.forEach((item, i) => {
    offset += blockOf(item, closed).length;
    if (Math.abs(top - offset) < distance) {
      distance = Math.abs(top - offset);
      best = i + 1;
    }
  });
  return [...rest.slice(0, best), ...dragged, ...rest.slice(best)];
}
