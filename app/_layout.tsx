import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { openRepository } from '@/data/client';
import { RepositoryContext, useQuery } from '@/data/hooks';
import type { Repository } from '@/data/repository';
import { useReminderSync } from '@/platform/useReminders';
import { useTheme } from '@/ui/theme';
import { ThemeProvider } from '@/ui/ThemeProvider';

SplashScreen.preventAutoHideAsync();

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

  // Sin base de datos no hay app: que lo recoja la pantalla de error de Expo Router.
  if (openError) throw openError;
  if (!ready) return null;

  return (
    <RepositoryContext value={repository}>
      <Navigation />
    </RepositoryContext>
  );
}

export { ErrorBoundary } from 'expo-router';

function Navigation() {
  useReminderSync();
  const { theme } = useQuery((repository) => repository.settings());
  return (
    <ThemeProvider preference={theme}>
      <Routes />
    </ThemeProvider>
  );
}

function Routes() {
  const { colors, scheme } = useTheme();
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="habit/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="habit/[id]" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}
