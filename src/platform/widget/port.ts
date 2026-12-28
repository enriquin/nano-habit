import type { WidgetView } from '@/ui/widget/view';

/** Lo que la app necesita de los widgets del sistema. */
export interface WidgetPort {
  /** Vuelve a dibujar los que haya en la pantalla de inicio. */
  redraw(view: WidgetView): Promise<void>;
}
