import { requestWidgetUpdate } from 'react-native-android-widget';

import { toDay } from '@/domain/day';
import { drawWidget } from '@/ui/widget/HabitsWidget';
import { widgetView } from '@/ui/widget/view';

import type { WidgetPort } from './port';

/** El de `app.json`. Si cambiara, los que ya estén puestos dejarían de funcionar. */
export const WIDGET_NAME = 'Habitos';

export const widgetPort: WidgetPort = {
  redraw: async (repository) => {
    const view = widgetView(repository, toDay(new Date()));
    await requestWidgetUpdate({
      widgetName: WIDGET_NAME,
      renderWidget: ({ width, height, screenInfo }) => drawWidget(view, { width, height, fontScale: screenInfo.fontScale }),
    });
  },
};
