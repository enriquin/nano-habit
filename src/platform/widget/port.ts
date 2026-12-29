import type { Repository } from '@/data/repository';

/** Lo que la app necesita de los widgets del sistema. */
export interface WidgetPort {
  /** Vuelve a dibujar los que haya puestos, con lo que haya ahora en los datos. */
  redraw(repository: Repository): Promise<void>;
}
