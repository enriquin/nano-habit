import { MAX_NAME_LENGTH, type Habit } from './habit';

export type GroupDraft = { name: string; icon: string; color: string };

/** Solo sirve para presentar los hábitos juntos: rachas, avisos y contadores siguen siendo de cada hábito. */
export type Group = GroupDraft & { id: number };

export const isValidGroupName = (name: string) => name.trim().length > 0 && name.trim().length <= MAX_NAME_LENGTH;

/** Grupo que contiene todos esos hábitos, o `null` si alguno va suelto o están en varios. */
export function commonGroup(habits: Habit[], ids: number[]): number | null {
  const found = new Set(habits.filter(({ id }) => ids.includes(id)).map(({ groupId }) => groupId));
  return found.size === 1 ? [...found][0] : null;
}

/** Lo que ocupa un sitio en Hoy: un hábito suelto o un grupo con sus hábitos. */
export type Slot = { kind: 'habit'; habit: Habit } | { kind: 'group'; group: Group; habits: Habit[] };

/**
 * Reparte los hábitos, ya ordenados, en sueltos y grupos. Un grupo va donde su primer hábito, así que su
 * orden no se guarda aparte. Los que no tienen hábitos no salen.
 */
export function slotsOf(habits: Habit[], groups: Group[]): Slot[] {
  const slots: Slot[] = [];
  const placed = new Map<number, Habit[]>();
  for (const habit of habits) {
    const group = groups.find(({ id }) => id === habit.groupId);
    if (!group) {
      slots.push({ kind: 'habit', habit });
      continue;
    }
    const members = placed.get(group.id);
    if (members) {
      members.push(habit);
      continue;
    }
    const first = [habit];
    placed.set(group.id, first);
    slots.push({ kind: 'group', group, habits: first });
  }
  return slots;
}

/** El mismo reparto, solo con identificadores, para cambiarlo sin tocar los hábitos. */
export type LayoutItem = { kind: 'habit'; id: number } | { kind: 'group'; id: number; habits: number[] };
export type Layout = LayoutItem[];

/** Con los grupos sin hábitos al final, para poder editarlos o meter algo en ellos. */
export function layoutOf(habits: Habit[], groups: Group[]): Layout {
  const slots = slotsOf(habits, groups);
  const used = new Set(slots.map((slot) => (slot.kind === 'group' ? slot.group.id : null)));
  return [
    ...slots.map((slot): LayoutItem =>
      slot.kind === 'habit'
        ? { kind: 'habit', id: slot.habit.id }
        : { kind: 'group', id: slot.group.id, habits: slot.habits.map(({ id }) => id) },
    ),
    ...groups.filter(({ id }) => !used.has(id)).map(({ id }): LayoutItem => ({ kind: 'group', id, habits: [] })),
  ];
}

export type Placement = { id: number; groupId: number | null };

export const flatten = (layout: Layout): Placement[] =>
  layout.flatMap((item): Placement[] =>
    item.kind === 'habit' ? [{ id: item.id, groupId: null }] : item.habits.map((id) => ({ id, groupId: item.id })),
  );

/** Grupo en el que está el hábito, o `null` si va suelto. */
export const groupOf = (layout: Layout, habitId: number): number | null =>
  flatten(layout).find(({ id }) => id === habitId)?.groupId ?? null;

export const withoutHabits = (layout: Layout, ids: number[]): Layout =>
  layout.flatMap((item): Layout => {
    if (item.kind === 'habit') return ids.includes(item.id) ? [] : [item];
    return [{ ...item, habits: item.habits.filter((id) => !ids.includes(id)) }];
  });

export type Move = 'up' | 'down' | 'first' | 'last';

function moved<T>(list: T[], from: number, move: Move): T[] {
  const to = { up: from - 1, down: from + 1, first: 0, last: list.length - 1 }[move];
  if (from < 0 || to < 0 || to >= list.length) return list;
  const next = list.filter((_, i) => i !== from);
  next.splice(to, 0, list[from]);
  return next;
}

/** Mueve un hábito o un grupo dentro de su nivel. */
export function moveItem(layout: Layout, kind: LayoutItem['kind'], id: number, move: Move): Layout {
  const index = layout.findIndex((item) => item.kind === kind && item.id === id);
  if (index >= 0) return moved(layout, index, move);
  return layout.map((item) => (item.kind === 'group' ? { ...item, habits: moved(item.habits, item.habits.indexOf(id), move) } : item));
}

/**
 * Deja en el grupo solo esos hábitos. Los que ya estaban conservan su orden, los nuevos van al final y los
 * que salen quedan sueltos justo detrás. Si el grupo es nuevo, ocupa el sitio de su primer hábito.
 */
export function setMembers(layout: Layout, groupId: number, ids: number[]): Layout {
  const isGroup = (item: LayoutItem) => item.kind === 'group' && item.id === groupId;
  const current = layout.find(isGroup);
  const before = current?.kind === 'group' ? current.habits : [];
  const members = [...before.filter((id) => ids.includes(id)), ...ids.filter((id) => !before.includes(id))];
  const group: LayoutItem = { kind: 'group', id: groupId, habits: members };
  const released = before.filter((id) => !ids.includes(id)).map((id): LayoutItem => ({ kind: 'habit', id }));

  // Un hueco marca el sitio antes de sacar los hábitos de donde estén.
  const first = layout.findIndex((item) => (item.kind === 'habit' ? ids.includes(item.id) : item.habits.some((id) => ids.includes(id))));
  const at = current ? layout.findIndex(isGroup) : first < 0 ? layout.length : first;
  const head = withoutHabits(layout.slice(0, at), ids);
  const tail = withoutHabits(layout.slice(current ? at + 1 : at), ids);
  return [...head, group, ...released, ...tail];
}

/** Quita el grupo y deja sus hábitos sueltos en el mismo sitio. */
export const dissolve = (layout: Layout, groupId: number): Layout =>
  layout.flatMap((item): Layout =>
    item.kind === 'group' && item.id === groupId ? item.habits.map((id) => ({ kind: 'habit', id })) : [item],
  );
