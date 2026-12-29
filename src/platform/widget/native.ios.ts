import { File } from 'expo-file-system';
import { widgetsDirectory } from 'expo-widgets';

import { todayTimeline } from '@/ui/widget/today';

import { iconImages } from './iconImages';
import type { WidgetPort } from './port';
import { todayWidget } from './TodayWidget';

let icons: Promise<string> | null = null;

/** El widget no ve los archivos de la app: las imágenes se copian una vez por arranque a la carpeta que comparten. */
async function shareIcons(): Promise<string> {
  const folder = widgetsDirectory.replace(/\/$/, '');
  await Promise.all(Object.entries(iconImages).map(([name, data]) => new File(`${folder}/${name}.png`).write(data, { encoding: 'base64' })));
  return folder;
}

export const widgetPort: WidgetPort = {
  redraw: async (repository) => {
    icons ??= shareIcons();
    // Sin iconos el widget sigue sirviendo; se vuelve a intentar en el siguiente dibujo.
    const folder = await icons.catch((error) => {
      icons = null;
      console.warn('No se han podido copiar los iconos del widget', error);
      return '';
    });
    todayWidget.updateTimeline(todayTimeline(repository, new Date(), folder));
  },
};
