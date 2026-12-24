# Nano Habit

App móvil multiplataforma (iOS y Android) para crear hábitos: defines tus objetivos
(lectura, ejercicio, networking, mejora continua…) y cada día marcas los que has cumplido,
como si tacharas celdas en una hoja de cálculo.

> **Estado:** versión 1.0 implementada. Falta probarla en dispositivos reales y publicarla;
> ver [Pendiente](docs/PLAN.md#8-fases).

## Qué hace

- **Rejilla diaria**: hábitos × días, con un toque para marcar.
- **Estadísticas**: rachas, porcentaje de cumplimiento, mapa de calor y desglose por hábito.
- **Avisos locales**: a las 22:00 si hoy no has marcado nada y a las 9:00 con los días que llevas sin marcar.
- **Wizard** para crear un hábito (nombre, icono, color y frecuencia).
- **Ajustes**: avisos, apariencia, exportar e importar datos.
- **Todo en local**: sin cuenta ni servidor. Los datos entran en la copia de seguridad de iOS y Android.
- **Widget de pantalla de inicio**: pospuesto a una versión posterior.

## Desarrollo

Necesitas Node 22.13 o posterior.

```bash
npm install
npm run check       # tipos, lint y todos los tests
npm run web         # vista rápida en el navegador, sin avisos
```

Las notificaciones y Skia necesitan una *development build*; con Expo Go no basta:

```bash
npx eas-cli login
npx eas-cli build --profile development --platform android   # o ios
npx expo start --dev-client
```

| Carpeta | Contenido |
|---|---|
| `app/` | Pantallas y navegación (Expo Router) |
| `src/domain/` | Reglas: días, frecuencias, rachas, estadísticas, avisos y formato de la copia. TypeScript puro |
| `src/data/` | Esquema, migraciones y repositorio de SQLite |
| `src/platform/` | Notificaciones, archivos y vibración |
| `src/ui/` | Componentes y tema |
| `plugins/` | Reglas de copia de seguridad de Android |
| `tests/` | Unitarios e integración (con SQLite de verdad) |

Si cambias `src/data/schema.ts`, genera la migración con `npm run db:generate`.

## Stack

| Capa | Elección |
|---|---|
| Framework | React Native + Expo (TypeScript), con development build |
| Navegación | Expo Router |
| Datos | SQLite (`expo-sqlite`) + Drizzle ORM |
| Avisos | `expo-notifications` (notificaciones locales) |
| UI | Reanimated, Gesture Handler, Skia, `expo-haptics` |
| Tests | Jest, Testing Library y SQLite real con `better-sqlite3` |
| Builds | EAS Build |

## Documentación

- [`docs/PLAN.md`](docs/PLAN.md): arquitectura, modelo de datos, avisos, backup, pantallas, fases y decisiones tomadas.

## Licencia

Ver [`LICENSE`](LICENSE).
