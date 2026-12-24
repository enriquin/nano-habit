# Nano Habit

App móvil multiplataforma (iOS y Android) para crear hábitos: defines tus objetivos
(lectura, ejercicio, networking, mejora continua…) y cada día marcas los que has cumplido,
como si tacharas celdas en una hoja de cálculo.

> **Estado:** fase de diseño. Todavía no hay código de la app; el plan está en
> [`docs/PLAN.md`](docs/PLAN.md).

## Qué hace

- **Rejilla diaria**: hábitos × días, con un toque para marcar.
- **Estadísticas**: rachas, porcentaje de cumplimiento, mapa de calor y desglose por hábito.
- **Avisos locales**: a las 22:00 si hoy no has marcado nada y a las 9:00 con los días que llevas sin marcar.
- **Wizard** para crear un hábito (nombre, icono, color y frecuencia).
- **Ajustes**: avisos, apariencia, exportar e importar datos.
- **Todo en local**: sin cuenta ni servidor. Los datos entran en la copia de seguridad de iOS y Android.
- **Widget de pantalla de inicio**: pospuesto a una versión posterior.

## Stack previsto

| Capa | Elección |
|---|---|
| Framework | React Native + Expo (TypeScript), con development build |
| Navegación | Expo Router |
| Datos | SQLite (`expo-sqlite`) + Drizzle ORM |
| Avisos | `expo-notifications` (notificaciones locales) |
| UI | Reanimated, Gesture Handler, Skia, `expo-haptics` |
| Tests | Jest sobre la capa de dominio |
| Builds | EAS Build |

## Documentación

- [`docs/PLAN.md`](docs/PLAN.md): arquitectura, modelo de datos, avisos, backup, pantallas, fases y decisiones abiertas.

## Licencia

Ver [`LICENSE`](LICENSE).
