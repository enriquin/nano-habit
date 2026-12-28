import type { Repository } from '@/data/repository';
import { toDay } from '@/domain/day';
import { widgetView } from '@/ui/widget/view';

import { crashReporter } from '../crashReporter';

import { widgetPort } from './native';

let pending: Promise<void> | null = null;

/** Pone al día los widgets. Los cambios seguidos se agrupan en un solo dibujo, con lo último que haya. */
export function refreshWidgets(repository: Repository): Promise<void> {
  pending ??= Promise.resolve().then(async () => {
    // A partir de aquí, un cambio nuevo necesita otro dibujo.
    pending = null;
    try {
      await widgetPort.redraw(widgetView(repository, toDay(new Date())));
    } catch (error) {
      // Un widget sin actualizar no debe impedir usar la app.
      console.warn('No se ha podido actualizar el widget', error);
      crashReporter.report(error);
    }
  });
  return pending;
}
