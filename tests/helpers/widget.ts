import type { WidgetPort } from '@/platform/widget/port';
import type { WidgetView } from '@/ui/widget/view';

/** Pantalla de inicio falsa. `drawn` guarda cada dibujo, del más antiguo al más reciente. */
class FakeWidgetPort implements WidgetPort {
  drawn: WidgetView[] = [];
  redraw = async (view: WidgetView) => {
    this.drawn.push(view);
  };
}

export const fakeWidgets = new FakeWidgetPort();
