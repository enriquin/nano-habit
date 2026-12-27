import { useEffect, useRef, useState, type ComponentProps, type ComponentRef } from 'react';
import type { GestureResponderEvent, ScrollView } from 'react-native';

import type { Layout } from '@/domain/groups';

import { closedGroupAt, dragGroup, dragHabit, rowsOf, type ArrangeRow } from './arrangeDrag';

/** Distancia al borde en la que la lista se desplaza sola, y cuánto en cada paso. */
const EDGE = 70;
const SCROLL_STEP = 8;
/** Movimiento a partir del cual es un arrastre: un toque en el asa no debe desplazar ni mover nada. */
const SLOP = 6;
/** Tiempo encima de un grupo plegado para que se despliegue. */
const UNFOLD_MS = 500;

export type Drag = {
  row: ArrangeRow;
  /** Posición del hábito o grupo que se arrastra, en puntos desde el principio de la lista. */
  top: number;
  layout: Layout;
  /** Orden en que se pintan las filas. No cambia al arrastrar: recolocar la vista tocada cortaría el gesto. */
  order: string[];
};

type Options = { layout: Layout; closed: ReadonlySet<number>; step: number; onDrop: (layout: Layout) => void; onUnfold: (groupId: number) => void };

/**
 * Arrastre con el sistema táctil de React Native. Las filas miden todas `step`, así que el sitio sale de una
 * división, sin medir vistas.
 */
export function useArrangeDrag({ layout, closed, step, onDrop, onUnfold }: Options) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const current = useRef<Drag | null>(null);
  const scrollView = useRef<ComponentRef<typeof ScrollView>>(null);
  const scroll = useRef({ offset: 0, content: 0, top: 0, height: 0 });
  const finger = useRef({ startY: 0, startTop: 0, startOffset: 0, y: 0, moved: false });
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);

  const hover = useRef<{ id: number | null; since: number }>({ id: null, since: 0 });
  /** El temporizador del gesto vive más que un renderizado: necesita lo plegado en cada momento. */
  const folded = useRef(closed);
  useEffect(() => {
    folded.current = closed;
  }, [closed]);

  useEffect(() => () => clearInterval(timer.current), []);

  function show(next: Drag | null) {
    current.current = next;
    setDrag(next);
  }

  function follow() {
    const active = current.current;
    if (!active) return;
    const { startY, startTop, startOffset, y } = finger.current;
    const top = startTop + y - startY + scroll.current.offset - startOffset;
    const { kind, id } = active.row;
    const next = (kind === 'group' ? dragGroup : dragHabit)(active.layout, folded.current, id, top / step);
    show({ ...active, top, layout: next });
  }

  /** Al parar un hábito sobre un grupo plegado, se abre para poder soltarlo dentro. */
  function unfold() {
    const active = current.current;
    if (!active || active.row.kind !== 'habit') return;
    const id = closedGroupAt(active.layout, folded.current, active.row.id, active.top / step);
    if (id !== hover.current.id) hover.current = { id, since: Date.now() };
    else if (id !== null && Date.now() - hover.current.since >= UNFOLD_MS) {
      hover.current = { id: null, since: 0 };
      onUnfold(id);
    }
  }

  function tick() {
    if (!finger.current.moved) return;
    unfold();
    autoScroll();
  }

  function autoScroll() {
    const { offset, content, top, height } = scroll.current;
    const { y } = finger.current;
    const direction = y < top + EDGE ? -1 : y > top + height - EDGE ? 1 : 0;
    const next = Math.min(Math.max(offset + direction * SCROLL_STEP, 0), Math.max(content - height, 0));
    if (next === offset) return;
    scroll.current.offset = next;
    scrollView.current?.scrollTo({ y: next, animated: false });
    follow();
  }

  function finish(save: boolean) {
    clearInterval(timer.current);
    const active = current.current;
    show(null);
    if (save && active) onDrop(active.layout);
  }

  const gripProps = (row: ArrangeRow) => ({
    onStartShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: ({ nativeEvent: { pageY } }: GestureResponderEvent) => {
      const rows = rowsOf(layout, closed);
      const top = rows.findIndex(({ key }) => key === row.key) * step;
      finger.current = { startY: pageY, startTop: top, startOffset: scroll.current.offset, y: pageY, moved: false };
      hover.current = { id: null, since: 0 };
      scrollView.current?.measureInWindow((_x, y, _width, height) => {
        scroll.current.top = y;
        scroll.current.height = height;
      });
      show({ row, top, layout, order: rows.map(({ key }) => key) });
      clearInterval(timer.current);
      timer.current = setInterval(tick, 16);
      // Impide que el desplazamiento nativo de Android se quede con el gesto.
      return true;
    },
    onResponderMove: ({ nativeEvent: { pageY } }: GestureResponderEvent) => {
      finger.current.y = pageY;
      finger.current.moved ||= Math.abs(pageY - finger.current.startY) >= SLOP;
      if (finger.current.moved) follow();
    },
    onResponderRelease: () => finish(true),
    onResponderTerminate: () => finish(false),
  });

  const scrollProps: ComponentProps<typeof ScrollView> = {
    ref: scrollView,
    scrollEnabled: drag === null,
    scrollEventThrottle: 16,
    onScroll: ({ nativeEvent }) => {
      scroll.current.offset = nativeEvent.contentOffset.y;
    },
    onContentSizeChange: (_width, height) => {
      scroll.current.content = height;
    },
    onLayout: ({ nativeEvent }) => {
      scroll.current.height = nativeEvent.layout.height;
    },
  };

  return { drag, gripProps, scrollProps };
}
