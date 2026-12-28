import { AppRegistry } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { openRepository } from '@/data/client';
import { toDay } from '@/domain/day';
import { drawWidget } from '@/ui/widget/HabitsWidget';
import { MARK_ACTION, widgetView } from '@/ui/widget/view';

import { crashReporter } from '../crashReporter';
import { startCrashReports } from '../useCrashReports';

import { GroupWindow } from './GroupWindow';
import { handleMark } from './tap';

/** Se registra al cargar el código: Android puede arrancarlo solo para el widget, sin abrir la app. */
export function registerWidget() {
  AppRegistry.registerComponent('GroupWindow', () => GroupWindow);

  registerWidgetTaskHandler(async ({ widgetAction, widgetInfo, clickAction, clickActionData, renderWidget }) => {
    if (widgetAction === 'WIDGET_DELETED') return;
    try {
      await startCrashReports();
      const repository = await openRepository();
      if (widgetAction === 'WIDGET_CLICK') {
        if (clickAction === MARK_ACTION) await handleMark(repository, clickActionData);
        return;
      }
      const { width, height, screenInfo } = widgetInfo;
      renderWidget(drawWidget(widgetView(repository, toDay(new Date())), { width, height, fontScale: screenInfo.fontScale }));
    } catch (error) {
      console.warn('Ha fallado el widget', error);
      crashReporter.report(error);
    }
  });
}
