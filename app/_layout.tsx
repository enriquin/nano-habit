// Cada peso desde su archivo: el índice del paquete metería en la app los 18.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { useFonts } from 'expo-font';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { openRepository } from '@/data/client';
import { RepositoryContext, useQuery, useRepository } from '@/data/hooks';
import type { Repository } from '@/data/repository';
import { crashReporter } from '@/platform/crashReporter';
import { startCrashReports } from '@/platform/useCrashReports';
import { useReleaseNotes } from '@/platform/useReleaseNotes';
import { useReminderSync } from '@/platform/useReminders';
import { useTimeZoneReload } from '@/platform/useTimeZoneReload';
import { useWidgetSync } from '@/platform/widget/useWidgetSync';
import { ErrorScreen } from '@/ui/ErrorScreen';
import { useTheme } from '@/ui/theme';
import { NameForm } from '@/ui/NameForm';
import { ReleaseNotes } from '@/ui/ReleaseNotes';
import { ThemeProvider } from '@/ui/ThemeProvider';

/** Al entrar por un enlace, como el del widget de iPhone a un grupo, Hoy queda debajo del panel. */
export const unstable_settings = { anchor: '(tabs)' };

SplashScreen.preventAutoHideAsync();
startCrashReports();

export default function RootLayout() {
  const [loaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, SpaceGrotesk_700Bold });
  const [repository, setRepository] = useState<Repository>();
  const [openError, setOpenError] = useState<Error>();

  useEffect(() => {
    openRepository().then(setRepository, setOpenError);
  }, []);

  // Si las fuentes fallan, la app sigue con las del sistema.
  const ready = (loaded || fontError !== null) && repository !== undefined;

  useEffect(() => {
    if (ready || openError) SplashScreen.hideAsync();
  }, [ready, openError]);

  // Sin base de datos no hay app: que lo recoja la pantalla de error.
  if (openError) throw openError;
  if (!ready) return null;

  return (
    <RepositoryContext value={repository}>
      <Navigation />
    </RepositoryContext>
  );
}

/** La pantalla de error recoge el fallo, así que hay que informar de él aquí. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    // Si ha fallado al arrancar, la pantalla de carga sigue puesta.
    SplashScreen.hideAsync();
    crashReporter.report(error);
  }, [error]);
  return <ErrorScreen error={error} onRetry={retry} />;
}

/** Deja la base de datos lista para la copia del sistema cada vez que la app pasa a segundo plano. */
function useCheckpoint() {
  const repository = useRepository();
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') repository.checkpoint();
    });
    return () => subscription.remove();
  }, [repository]);
}

function Navigation() {
  useCheckpoint();
  useTimeZoneReload();
  useReminderSync();
  useWidgetSync();
  const { theme } = useQuery((repository) => repository.settings());
  return (
    <ThemeProvider preference={theme}>
      <Routes />
    </ThemeProvider>
  );
}

function Routes() {
  const { colors, scheme } = useTheme();
  const repository = useRepository();
  const { userName } = useQuery((r) => r.settings());
  const { notes, dismiss } = useReleaseNotes(userName === null);
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {userName === null ? (
        <NameForm submitLabel="Empezar" onSubmit={(name) => repository.updateSettings({ userName: name })} />
      ) : (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="habit/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="habit/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen
            name="group/[id]/index"
            options={{ presentation: 'transparentModal', animation: 'slide_from_bottom', contentStyle: { backgroundColor: 'transparent' } }}
          />
          <Stack.Screen name="group/[id]/edit" options={{ presentation: 'modal' }} />
          <Stack.Screen name="group/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="name" options={{ presentation: 'modal' }} />
        </Stack>
      )}
      <ReleaseNotes notes={notes} onClose={dismiss} />
    </>
  );
}
