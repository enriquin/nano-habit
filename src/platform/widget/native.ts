import type { WidgetPort } from './port';

/** El widget solo existe en Android. */
export const widgetPort: WidgetPort = { redraw: async () => {} };
