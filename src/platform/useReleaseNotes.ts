import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { FIRST_VERSION, releasesSince, type ReleaseNote } from '@/domain/releases';

import { deviceState } from './deviceState';

function markSeen(version: string) {
  try {
    deviceState.set({ seenVersion: version });
  } catch (error) {
    console.warn('No se ha podido guardar la versión vista', error);
  }
}

/**
 * Novedades pendientes de enseñar al arrancar. En una instalación nueva no hay: la versión se da por
 * vista. Va en el estado del dispositivo para que importar una copia no las vuelva a sacar.
 */
export function useReleaseNotes(newInstall: boolean): { notes: ReleaseNote[]; dismiss: () => void } {
  const current = Constants.expoConfig?.version ?? FIRST_VERSION;
  // Se decide una vez, al arrancar: contestar a la bienvenida no convierte la instalación en actualización.
  const [notes, setNotes] = useState(() =>
    newInstall ? [] : releasesSince(deviceState.get().seenVersion ?? FIRST_VERSION, current, Platform.OS),
  );
  const nothingToShow = notes.length === 0;
  useEffect(() => {
    if (nothingToShow && deviceState.get().seenVersion !== current) markSeen(current);
  }, [nothingToShow, current]);
  return { notes, dismiss: () => setNotes([]) };
}
