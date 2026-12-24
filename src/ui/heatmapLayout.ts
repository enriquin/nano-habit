import type { HeatCell } from '@/domain/stats';

export const CELL_HEIGHT = 14;
export const CELL_GAP = 4;
export const CELL_RADIUS = 4;
export const HEATMAP_HEIGHT = CELL_HEIGHT * 7 + CELL_GAP * 6;

export type HeatmapProps = { cells: HeatCell[]; palette: string[] };

/** Rectángulo de cada celda no futura: una columna por semana y una fila por día. */
export function layoutCells(cells: HeatCell[], width: number) {
  const weeks = Math.ceil(cells.length / 7);
  const cellWidth = Math.max(0, (width - CELL_GAP * (weeks - 1)) / weeks);
  return cells.flatMap(({ day, level }, i) =>
    level === null
      ? []
      : [{ day, level, x: Math.floor(i / 7) * (cellWidth + CELL_GAP), y: (i % 7) * (CELL_HEIGHT + CELL_GAP), width: cellWidth }],
  );
}
