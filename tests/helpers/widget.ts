import type { WidgetPort } from '@/platform/widget/port';
import { toDay } from '@/domain/day';
import { widgetView, type WidgetView } from '@/ui/widget/view';

/** Pantalla de inicio falsa. `drawn` guarda cada dibujo, del más antiguo al más reciente. */
class FakeWidgetPort implements WidgetPort {
  drawn: WidgetView[] = [];
  redraw: WidgetPort['redraw'] = async (repository) => {
    this.drawn.push(widgetView(repository, toDay(new Date())));
  };
}

export const fakeWidgets = new FakeWidgetPort();
