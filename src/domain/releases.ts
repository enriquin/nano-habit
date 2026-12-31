type Platform = 'android' | 'ios';

/** Un cambio, o uno que solo se nota en una plataforma. */
export type Change = string | { text: string; only: Platform };

export type Release = { version: string; changes: Change[] };

/** Las novedades tal como se leen en una plataforma. */
export type ReleaseNote = { version: string; changes: string[] };

/** La primera versión publicada no guardaba cuál se había visto: quien no tenga ninguna viene de ella. */
export const FIRST_VERSION = '1.0.0';

/**
 * Novedades que se enseñan una vez al actualizar, de la más reciente a la más antigua. La primera es
 * siempre la versión de `app.json`. Enrique aprueba cada texto antes de subir la versión: ver CLAUDE.md.
 */
export const releases: Release[] = [
  {
    version: '1.3.0',
    changes: [
      'Pon fecha de inicio y de fin a tus hábitos, si quieres. Al terminar, la app te pregunta si archivarlos o alargarlos.',
      '¿Se te ha pasado un día? En los hábitos de días concretos puedes recuperarlo otro día de esa semana o el primero de la siguiente.',
      'En Estadísticas, los hábitos de cada grupo salen juntos, con el cumplimiento del grupo, y todo sigue el mismo orden que en Hoy.',
    ],
  },
  {
    version: '1.2.0',
    changes: [
      { text: 'Nuevo widget para la pantalla de inicio y la de bloqueo: tu progreso de hoy, lo que te falta y tu racha.', only: 'ios' },
      { text: 'Nuevo widget para la pantalla de inicio: mira tu día y marca tus hábitos con un toque, sin abrir la app.', only: 'android' },
      'Si se te pasa un hábito, la app te avisa a la mañana siguiente para que no falles dos veces seguidas.',
      'Si se rompe una racha, Hoy te enseña lo que has cumplido últimamente, por ejemplo «Has cumplido 19 de 21 días».',
    ],
  },
  {
    version: '1.1.0',
    changes: [
      'Nueva vista con iconos grandes en Hoy: marca cada hábito con un toque. Cambia de vista con el botón que hay junto al +.',
      'Agrupa tus hábitos, por ejemplo en «Medicamentos», y márcalos juntos.',
      'Ordena hábitos y grupos arrastrándolos.',
      'Al pulsar un aviso se abre el grupo de ese hábito.',
      'La vibración al marcar se nota más.',
      { text: 'Avisos más puntuales en Android si permites «Alarmas y recordatorios».', only: 'android' },
    ],
  },
  { version: FIRST_VERSION, changes: ['Primera versión de Nano Habits.'] },
];

/** Negativo si `a` es anterior a `b`. Compara por números: la 1.10.0 va después de la 1.9.0. */
export function compareVersions(a: string, b: string): number {
  const [left, right] = [a, b].map((version) => version.split('.').map(Number));
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/** Versiones posteriores a la última vista, también las que se haya saltado, hasta la instalada. */
export const releasesSince = (seen: string, current: string, platform: string, all: Release[] = releases): ReleaseNote[] =>
  all
    .filter(({ version }) => compareVersions(version, seen) > 0 && compareVersions(version, current) <= 0)
    .map(({ version, changes }) => ({
      version,
      changes: changes.flatMap((change) => (typeof change === 'string' ? change : change.only === platform ? change.text : [])),
    }));
