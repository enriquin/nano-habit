import { requestWidgetUpdate } from 'react-native-android-widget';

import { drawWidget } from '@/ui/widget/HabitsWidget';

import type { WidgetPort } from './port';

/** El de `app.json`. Si cambiara, los que ya estén puestos dejarían de funcionar. */
export const WIDGET_NAME = 'Habitos';

export const widgetPort: WidgetPort = {
  redraw: (view) =>
    requestWidgetUpdate({
      widgetName: WIDGET_NAME,
      renderWidget: ({ width, height, screenInfo }) => drawWidget(view, { width, height, fontScale: screenInfo.fontScale }),
    }),
};
