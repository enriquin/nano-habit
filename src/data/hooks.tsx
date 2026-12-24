import { createContext, useContext, useSyncExternalStore } from 'react';

import type { Repository } from './repository';

export const RepositoryContext = createContext<Repository | null>(null);

export function useRepository(): Repository {
  const repository = useContext(RepositoryContext);
  if (!repository) throw new Error('Falta RepositoryContext');
  return repository;
}

/**
 * Lee del repositorio y vuelve a renderizar tras cada escritura. Equivale al `useLiveQuery`
 * de Drizzle, que no sirve en los tests porque depende de los eventos de `expo-sqlite`.
 */
export function useQuery<T>(query: (repository: Repository) => T): T {
  // La consulta depende de la versión, y React Compiler no puede verlo: la memorizaría.
  'use no memo';
  const repository = useRepository();
  useSyncExternalStore(repository.subscribe, repository.getVersion, repository.getVersion);
  return query(repository);
}
