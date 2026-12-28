import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking } from 'react-native';

import { useQuery, useRepository } from '@/data/hooks';
import { BackupError, parseBackup, toCsv, toJson } from '@/domain/backup';
import { orderedWeekdays, toDay, weekdayNames } from '@/domain/day';
import type { Settings, ThemePreference } from '@/domain/settings';
import { pickTextFile, shareFile } from '@/platform/files';
import { reminderPort } from '@/platform/notifications';
import { answerCrashReports, useCrashReports } from '@/platform/useCrashReports';
import { useExactReminders, useReminderPermission } from '@/platform/useReminders';
import { Screen } from '@/ui/Screen';
import { Row, Section, SwitchRow } from '@/ui/SettingsList';
import { Sheet, type SheetContent } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { TimeSheet } from '@/ui/TimeSheet';

const themes: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

const firstWeekdays = [
  { value: 1, label: 'Lunes' },
  { value: 6, label: 'Sábado' },
  { value: 0, label: 'Domingo' },
];

const privacyPolicyUrl = 'https://www.intnovaction.com/nano-habits/politica-privacidad/';

type ReminderTime = 'nightTime' | 'morningTime';

/** Horas que admite cada aviso: así el de la mañana nunca llega después que el de la noche. */
const reminderTimes: Record<ReminderTime, { title: string; hours: readonly [number, number] }> = {
  nightTime: { title: 'Hora del recordatorio de la noche', hours: [12, 23] },
  morningTime: { title: 'Hora del aviso de la mañana', hours: [0, 11] },
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function SettingsScreen() {
  const router = useRouter();
  const repository = useRepository();
  const permission = useReminderPermission();
  const exact = useExactReminders();
  const crashReports = useCrashReports();
  const { settings, archived } = useQuery((r) => ({ settings: r.settings(), archived: r.archivedHabits().length }));
  const [sheet, setSheet] = useState<SheetContent | null>(null);
  const [editingTime, setEditingTime] = useState<ReminderTime | null>(null);

  // Al pulsar un aviso se va a Hoy: un panel abierto se quedaría encima.
  useFocusEffect(
    useCallback(
      () => () => {
        setSheet(null);
        setEditingTime(null);
      },
      [],
    ),
  );

  const lastWeekday = orderedWeekdays(settings.firstWeekday)[6];

  function choose<K extends keyof Settings>(key: K, title: string, options: { value: Settings[K]; label: string }[]) {
    setSheet({
      title,
      options: options.map(({ value, label }) => ({
        label,
        selected: value === settings[key],
        onPress: () => repository.updateSettings({ [key]: value }),
      })),
    });
  }

  const inform = (title: string, message: string) => setSheet({ title, message, dismissLabel: 'Entendido' });

  async function openExactReminders() {
    try {
      await reminderPort.requestExact();
    } catch (error) {
      console.warn(error);
      inform('No se ha podido abrir el ajuste', 'Busca «Alarmas y recordatorios» en los ajustes de Android y permite Nano Habits.');
    }
  }

  async function openPrivacyPolicy() {
    try {
      await Linking.openURL(privacyPolicyUrl);
    } catch (error) {
      console.warn(error);
      inform('No se ha podido abrir la política de privacidad', `Puedes leerla en ${privacyPolicyUrl}`);
    }
  }

  async function exportData(format: 'json' | 'csv') {
    try {
      const data = repository.exportData();
      const now = new Date();
      const name = `nano-habit-${toDay(now)}.${format}`;
      await shareFile(
        format === 'json'
          ? { name, contents: toJson(data, now), mimeType: 'application/json', uti: 'public.json' }
          : { name, contents: toCsv(data), mimeType: 'text/csv', uti: 'public.comma-separated-values-text' },
      );
    } catch (error) {
      console.warn(error);
      inform('No se ha podido exportar', 'Inténtalo de nuevo. Tus datos siguen intactos.');
    }
  }

  async function importData() {
    try {
      const text = await pickTextFile();
      if (text === null) return;
      const backup = parseBackup(text);
      const summary = `${count(backup.habits.length, 'hábito', 'hábitos')} y ${count(backup.entries.length, 'marca', 'marcas')}`;
      setSheet({
        title: '¿Sustituir tus datos?',
        message: `La copia tiene ${summary}. Reemplazará todo lo que hay ahora en la app, y no se puede deshacer.`,
        options: [
          {
            label: 'Sustituir mis datos',
            destructive: true,
            onPress: () => {
              try {
                repository.importData(backup);
                inform('Datos importados', `Se han recuperado ${summary}.`);
              } catch (error) {
                console.warn(error);
                inform('No se ha podido importar', 'Tus datos siguen como estaban.');
              }
            },
          },
        ],
      });
    } catch (error) {
      const reason = error instanceof BackupError ? error.message : 'No se ha podido leer el archivo.';
      inform('No se ha podido importar', `${reason} Tus datos siguen como estaban.`);
    }
  }

  return (
    <Screen>
      <Text variant="title">Ajustes</Text>

      <Section title="Tu perfil">
        <Row label="Tu nombre" value={settings.userName || 'Sin nombre'} onPress={() => router.push('/name')} />
      </Section>

      <Section
        title="Avisos"
        note={`Los hábitos diarios avisan los días que tocan. Los semanales, solo el ${weekdayNames[lastWeekday]}, y los mensuales, el último día del mes. Los que tienen recordatorio propio avisan a su hora.`}>
        {permission === 'denied' && (
          <Row label="Las notificaciones están bloqueadas" value="Permitir" onPress={() => Linking.openSettings()} />
        )}
        {permission === 'granted' && exact === false && (
          <Row label="Los avisos pueden retrasarse hasta una hora" value="Corregir" onPress={openExactReminders} />
        )}
        <SwitchRow
          label="Recordatorio de la noche"
          time={settings.nightTime}
          detail="Si ese día no has marcado nada"
          value={settings.nightEnabled}
          onChange={(nightEnabled) => repository.updateSettings({ nightEnabled })}
          onPressTime={() => setEditingTime('nightTime')}
        />
        <SwitchRow
          label="Aviso de la mañana"
          time={settings.morningTime}
          detail="Si se te pasó un hábito o llevas días sin marcar"
          value={settings.morningEnabled}
          onChange={(morningEnabled) => repository.updateSettings({ morningEnabled })}
          onPressTime={() => setEditingTime('morningTime')}
        />
      </Section>

      <Section title="Apariencia">
        <Row
          label="Tema"
          value={themes.find(({ value }) => value === settings.theme)?.label}
          onPress={() => choose('theme', 'Tema', themes)}
        />
        <Row
          label="Primer día de la semana"
          value={firstWeekdays.find(({ value }) => value === settings.firstWeekday)?.label}
          onPress={() => choose('firstWeekday', 'Primer día de la semana', firstWeekdays)}
        />
        <Row label="Ordenar y agrupar" onPress={() => router.push('/order')} />
      </Section>

      <Section title="Datos">
        <Row
          label="Copia de seguridad del sistema"
          value="Automática"
          onPress={() =>
            inform(
              'Copia de seguridad del sistema',
              'Tus hábitos entran en la copia de iCloud o de Google si la tienes activada en el móvil, y vuelven al reinstalar la app. El sistema decide cuándo se hace: para tener una copia que puedas comprobar, usa Exportar datos.',
            )
          }
        />
        <Row
          label="Exportar datos"
          value="JSON o CSV"
          onPress={() =>
            setSheet({
              title: 'Exportar datos',
              message: 'El JSON es una copia completa que puedes volver a importar. El CSV es para abrirlo en una hoja de cálculo.',
              options: [
                { label: 'Copia completa (JSON)', onPress: () => exportData('json') },
                { label: 'Hoja de cálculo (CSV)', onPress: () => exportData('csv') },
              ],
            })
          }
        />
        <Row label="Importar datos" onPress={importData} />
        <Row label="Hábitos archivados" value={String(archived)} onPress={() => router.push('/archived')} />
      </Section>

      <Section title="Privacidad">
        <SwitchRow
          label="Enviar informes de fallos"
          detail="Sin tus hábitos ni datos de uso"
          value={crashReports === true}
          onChange={answerCrashReports}
        />
        <Row label="Política de privacidad" onPress={openPrivacyPolicy} />
      </Section>

      <Text variant="caption" color="textMuted" style={{ textAlign: 'center' }}>
        Sin cuentas ni servidores nuestros · v{Constants.expoConfig?.version}
      </Text>

      <Sheet content={sheet} onClose={() => setSheet(null)} />
      {editingTime && (
        <TimeSheet
          {...reminderTimes[editingTime]}
          time={settings[editingTime]}
          onSave={(time) => repository.updateSettings({ [editingTime]: time })}
          onClose={() => setEditingTime(null)}
        />
      )}
    </Screen>
  );
}
