import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { useFonts } from 'expo-font';
import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { openRepository } from '@/data/client';
import { RepositoryContext, useQuery, useRepository } from '@/data/hooks';
import type { Repository } from '@/data/repository';
import { GroupPanel } from '@/ui/GroupPanel';
import { ThemeProvider } from '@/ui/ThemeProvider';

import { crashReporter } from '../crashReporter';
import { refreshReminders } from '../reminderSync';

import { useWidgetSync } from './useWidgetSync';

/** Cierra solo esta ventana: es la que está delante. */
const close = () => BackHandler.exitApp();

/** Panel de un grupo sobre la pantalla de inicio. Va fuera de las rutas de la app, así que monta lo que necesita. */
export function GroupWindow({ group }: { group?: string }) {
  const [loaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  const [repository, setRepository] = useState<Repository>();

  useEffect(() => {
    openRepository().then(setRepository, (error) => {
      crashReporter.report(error);
      close();
    });
  }, []);

  if (!repository || !(loaded || fontError)) return null;
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <RepositoryContext value={repository}>
        <Panel groupId={Number(group)} />
      </RepositoryContext>
    </SafeAreaProvider>
  );
}

function Panel({ groupId }: { groupId: number }) {
  const repository = useRepository();
  // El permiso de los avisos lo pide la app: aquí el diálogo taparía el panel.
  useEffect(() => repository.subscribe(() => void refreshReminders(repository)), [repository]);
  useWidgetSync();
  const { theme } = useQuery((r) => r.settings());
  return (
    <ThemeProvider preference={theme}>
      <GroupPanel groupId={groupId} onClose={close} />
    </ThemeProvider>
  );
}
