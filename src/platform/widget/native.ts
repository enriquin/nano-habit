import type { WidgetPort } from './port';

/** En la web no hay widgets. */
export const widgetPort: WidgetPort = { redraw: async () => {} };
