export type WidgetSize = { width: number; height: number; fontScale: number };

export const PADDING = 14;
/** Lo que Android recomienda como mínimo para acertar con el dedo. */
const MIN_ROW = 48;
const MAX_ROW = 56;
/** Lo que asoma de la siguiente fila, y tope para que no asome casi entera cuando hay pocas. */
const PEEK = 0.5;
const MAX_ROW_PEEK = 64;

/** Reparto de las filas en el espacio que da el inicio, que varía mucho de un móvil a otro. */
export function widgetLayout({ width, height, fontScale }: WidgetSize, cells: number) {
  // A partir de aquí la letra ya no cabría: el resto lo cubre la app.
  const scale = Math.min(Math.max(fontScale, 0.85), 1.4);
  const inner = width - 2 * PADDING;
  const headerHeight = Math.ceil(19 * scale) + 22;

  // Muy bajo, manda lo que se toca: la cabecera se quita.
  const header = height - PADDING - headerHeight >= MIN_ROW * (1 + PEEK);
  const space = height - PADDING - (header ? headerHeight : 0);
  const base = { scale, inner, header };
  if (cells * MIN_ROW <= space - PADDING) {
    const rowHeight = Math.min(MAX_ROW, Math.floor((space - PADDING) / Math.max(1, cells)));
    return { ...base, rowHeight, listHeight: cells * rowHeight, bottom: PADDING, hidden: 0 };
  }
  // Si no caben, la lista llega hasta el borde y deja una fila a medias: así se nota que se desliza.
  const whole = Math.floor(space / MIN_ROW - PEEK);
  if (whole >= 1) {
    const rowHeight = Math.min(MAX_ROW_PEEK, Math.floor(space / (whole + PEEK)));
    return { ...base, rowHeight, listHeight: space, bottom: 0, hidden: cells - whole };
  }
  const rowHeight = Math.min(MAX_ROW, space - PADDING);
  return { ...base, rowHeight, listHeight: rowHeight, bottom: PADDING, hidden: cells - 1 };
}
