# Plan técnico de Nano Habits

## 1. Objetivo

App móvil para iOS y Android de creación de hábitos. El usuario define sus hábitos y marca
cada día los que ha cumplido. Todo funciona en local, sin cuenta ni servidor.

### Alcance de la primera versión

- Rejilla diaria de hábitos × días.
- Pantalla de estadísticas.
- Avisos locales por la noche y por la mañana (22:00 y 9:00, si no se cambian).
- Wizard para crear un hábito.
- Pantalla de ajustes.
- Datos incluidos en la copia de seguridad de iOS y Android, más exportar/importar manual.

### Fuera de alcance por ahora

- Sincronización entre dispositivos, cuentas de usuario y backend.

## 2. Stack

React Native + Expo con TypeScript.

| Opción | A favor | En contra |
|---|---|---|
| **Expo / React Native** | TypeScript, UI nativa, buen ecosistema de animación, builds en la nube (EAS) | El widget exige algo de código nativo |
| Flutter | UI muy pulida y consistente | Dart; el widget sigue siendo nativo |
| .NET MAUI | C# | Ecosistema más débil; cuesta más lograr un diseño atractivo; el widget también es nativo |

En las tres opciones el widget se escribe en nativo, así que deciden el lenguaje y el ecosistema.

| Capa | Elección |
|---|---|
| Navegación | Expo Router |
| Datos | SQLite (`expo-sqlite`) + Drizzle ORM (migraciones tipadas) |
| Avisos | `expo-notifications` |
| UI | Reanimated, Gesture Handler, `expo-haptics`. El mapa de calor son vistas normales |
| Tests | Jest: unitarios sobre el dominio e integración sobre SQLite real y las rutas de la app |
| Builds | EAS Build, con development build desde el principio |

## 3. Arquitectura

Cuatro capas, con dependencias solo hacia abajo:

1. **UI**: pantallas y componentes (Expo Router).
2. **Dominio**: TypeScript puro, sin React ni APIs nativas. Cálculo de rachas, calendario de
   cada hábito y planificador de notificaciones. Es la capa que se testea con Jest.
3. **Datos**: esquema Drizzle, migraciones y repositorios sobre SQLite. El repositorio avisa de cada
   escritura y `useQuery` vuelve a leer; hace de `useLiveQuery`, que depende de eventos nativos de
   `expo-sqlite` y no se puede usar en los tests.
4. **Puentes nativos**: notificaciones, backup y widgets.

Estructura de carpetas:

```
app/                 rutas de Expo Router (pantallas)
src/
  domain/            rachas, frecuencia, planificador de avisos (puro)
  data/              esquema, migraciones, repositorios
  ui/                componentes y tema
  platform/          notificaciones, exportar/importar, widgets
docs/
```

## 4. Modelo de datos

```
Habit   (id, name, icon, color, schedule_type, schedule_days, times_per_period,
         reminder_time, recoverable, sort_order, created_at, ends_on, archived_at, pauses, group_id)
Group   (id, name, icon, color)                          -- tabla habit_group
Entry   (habit_id, day TEXT 'YYYY-MM-DD', value, note, covers)   -- UNIQUE(habit_id, day)
Setting (key, value)
```

- **Fecha local, no timestamp**: `day` se guarda como fecha local en texto. Con timestamps UTC,
  un viaje o un cambio de hora mueve las marcas de día.
- **Archivar, no borrar**: `archived_at` conserva el histórico para las estadísticas. Al restaurar, el
  tiempo archivado se guarda en `pauses` (JSON) para que esos días no cuenten como fallos.
- **Frecuencia**: `schedule_type` admite `daily`, `days` (días concretos, en `schedule_days`),
  `weekly` y `monthly` (un mínimo de veces por semana o por mes, en `times_per_period`). Siempre se
  registra igual, marcando el día; la periodicidad solo cambia cómo se calcula.
- **Grupos**: solo cambian cómo se presentan los hábitos en Hoy y en Estadísticas, donde van enmarcados y con su
  cumplimiento conjunto. Rachas, contadores y avisos siguen siendo de cada hábito. El grupo va donde su primer hábito, así que no guarda un orden propio.
- **Estadísticas en SQL**: las rachas son un problema de *gaps and islands* y se resuelven con
  window functions (`ROW_NUMBER`), que SQLite soporta. `domain/streaks` contiene la definición de
  referencia y un test comprueba con datos aleatorios que el SQL da lo mismo.
- **Configuración**: los ajustes (nombre, avisos activados, horas, tema, primer día de la semana) viven
  en `Setting`, dentro de la misma base de datos.

## 5. Avisos

Dos avisos locales, con la hora que elija el usuario:

- **Noche (22:00)**: "hoy te falta marcar".
- **Mañana (9:00)**: "ayer se te pasó X", "llevas X días sin marcar" o "hoy termina la semana / el mes".

Los días dependen de la frecuencia de cada hábito:

| Frecuencia | Cuándo avisa |
|---|---|
| Diaria y días concretos | Los días que tocan, mientras ese día no se haya marcado nada. El de la mañana, desde el primer día fallado |
| Semanal | El último día de la semana, si no se ha llegado al mínimo. Es el domingo cuando la semana empieza en lunes |
| Mensual | El último día del mes, si no se ha llegado al mínimo |

Un hábito puede tener **recordatorio propio** (por ejemplo, una medicación): avisa a su hora los días
que le tocan hasta que se marca. No entra en los avisos de noche y mañana, y marcarlo tampoco los
cancela. Va en otro canal de Android, con sonido propio (`assets/sounds/recordatorio.wav`) y aviso en
pantalla; en silencio o en No molestar no suena.

El aviso semanal o mensual llega aunque ese día se haya marcado otro hábito, porque es el único. Si
coinciden varios, van juntos en una sola notificación.

Una notificación local programada no puede evaluar una condición al dispararse, y la ejecución
en segundo plano no es fiable en ninguna de las dos plataformas. Por eso se replanifica cada vez
que cambia el estado:

1. Al abrir la app o marcar algo, se compara lo programado con el plan nuevo y se cambia solo lo
   distinto, por orden de fecha. Si la app se cierra a medias, los avisos lejanos siguen ahí.
2. El plan cubre los próximos 14 días con el texto ya calculado (hoy a las 22:00, mañana a las
   9:00 "llevas 1 día", pasado "llevas 2 días"…) y los finales de semana y de mes y los
   recordatorios propios de los próximos 62.
3. Si el usuario marca hoy, desaparece la de las 22:00 y la secuencia se recalcula.

El planificador es una función pura: `(configuración, marcas, fecha actual) → lista de
notificaciones`. Se ejecuta en cada arranque, de modo que la app se recupera sola si el sistema
borra las alarmas o tras restaurar un backup.

`ReminderSync` agrupa los cambios seguidos en una sola reprogramación. El permiso se pide al crear
el primer hábito, no al abrir la app.

**No fallar dos veces**: el aviso de la mañana nombra los hábitos diarios y de días concretos que fallaron la última
vez que tocaban, aunque ese día se marcaran otros. Solo tras el primer fallo: si se repite, no insiste. Con dos o más
días enteros sin marcar nada, manda la cuenta de días. Los que tienen recordatorio propio lo dicen en el suyo.

Los días en que no toca ningún hábito ni avisan ni cuentan como días sin marcar.

Al pulsar un aviso se abre Hoy, en la vista elegida y en el día actual. Cada notificación lleva los hábitos por
los que avisa: si están todos en el mismo grupo, se abre también su panel.

Restricciones:

- **iOS** admite 64 notificaciones pendientes; se programan las 60 más próximas. Con varias horas
  propias se acaban antes de los 62 días, y un fin de mes lejano puede no caber.
- **Android** admite 500 alarmas por aplicación; se programan hasta 400.
- En las dos, el último aviso con hora propia pide abrir la app para seguir recibiéndolos.
- **Android 13+** exige pedir el permiso `POST_NOTIFICATIONS`.
- **Android 13+** da el permiso por denegado aunque nunca se haya pedido. Por eso la app recuerda si ya
  lo ha pedido (`deviceState`), fuera de los datos del usuario.
- **Android** puede retrasar un aviso hasta una hora sin el permiso de alarmas exactas. Se declara
  `SCHEDULE_EXACT_ALARM`, que concede el usuario desde Ajustes, y no `USE_EXACT_ALARM`, que Google
  reserva a relojes y calendarios. Sin él, la app dice «hacia las 22:00».
- Algunos fabricantes de Android (Xiaomi, Huawei) retrasan o eliminan alarmas.
- **Zona horaria**: iOS recibe la fecha por partes y avisa a la hora local de donde se esté. Android solo
  admite un instante: los avisos se corrigen al volver a abrir la app. Hermes guarda la zona con la que
  arrancó, así que la app se reinicia sola si al volver a ella la zona ha cambiado.
- **Al actualizar `expo-notifications`** hay que instalar la versión nueva sobre la anterior y comprobar que
  los avisos siguen. En Android se guardan como objetos de Java, y si cambia la clase
  `ChannelAwareTrigger`, que no fija su `serialVersionUID`, no se pueden leer hasta abrir la app.
  Pasa también entre un APK `development` y uno `preview`.

### Informes de fallos

Con `expo-observe`, desactivado hasta que el usuario acepta (`consent: not-granted`). Solo errores:
ninguna métrica de uso ni de rendimiento. Sin configuración guardada Observe lo envía todo, así que
`configure` va siempre justo después de conceder el permiso. Los valores de las consultas SQL se
quitan antes de informar, porque pueden llevar nombres de hábitos. La respuesta es de cada
instalación: no se exporta ni entra en la copia de Android.

## 6. Copia de seguridad

| Qué | Dónde vive | ¿Va en el backup del sistema? |
|---|---|---|
| Hábitos, marcas y configuración | SQLite, en el directorio de datos de la app | Sí |
| Notificaciones programadas | Sistema operativo | No, se regeneran al arrancar |
| Permiso de notificaciones | Sistema operativo | No, se vuelve a pedir |

- **iOS**: la base de datos va en `Documents` o `Application Support`, que entran en la copia de
  iCloud o del ordenador. No hay que marcarla como excluida.
- **Android**: Auto Backup a Google Drive con `allowBackup` y `dataExtractionRules`. Límite de
  25 MB, se ejecuta más o menos a diario con wifi y en reposo, y solo restaura al reinstalar.
- **WAL de SQLite**: hacer `wal_checkpoint(TRUNCATE)` al pasar a segundo plano para que el backup
  no capture la base de datos a medias.
- **Exportar/importar manual** (JSON o CSV) desde Ajustes, porque el backup del sistema es opaco
  y el usuario no puede comprobar que funciona.

## 7. Pantallas

1. **Hoy**: saludo con el nombre (hasta 20 letras; se pide al estrenar la app), una tarjeta por hábito con la semana en celdas de 44 px que se marcan con un toque,
   progreso del día y una tarjeta que anticipa el aviso de las 22:00. Abajo, unas flechas fijas pasan de un día a otro para corregir hasta hace 7 días.
   El botón junto al + cambia a una vista de iconos grandes, y se recuerda la elegida. Un grupo abre un panel (`/group/[id]`) para marcar sus hábitos.
2. **Estadísticas**: vistas Resumen y Grid. El resumen lleva racha actual, mejor racha, cumplimiento, mapa de calor de 16 semanas y
   porcentaje por hábito. La vista Grid es una tabla de solo lectura con días en filas y hábitos en
   columnas.
3. **Nuevo hábito** (wizard de 2 pasos):
   - Paso 1: nombre con sugerencias, icono y color.
   - Paso 2: frecuencia, recordatorio a una hora y resumen.
4. **Ajustes**: nombre, los dos avisos y su hora, tema, primer día de la semana, copia de seguridad,
   exportar/importar, ordenar y agrupar (también desde Hoy) y hábitos archivados (al archivar se pide confirmación).

Navegación principal con tres pestañas: Hoy, Estadísticas y Ajustes.

## 8. Fases

| Fase | Contenido | Hecho cuando |
|---|---|---|
| 0 | Proyecto Expo, development build, lint, Jest, tema base | La app arranca en iOS y Android |
| 1 | Esquema y migraciones, pantalla Hoy, wizard | Se crea un hábito y se marcan días, y persiste al reiniciar |
| 2 | Estadísticas | Rachas y porcentajes cuadran con los tests del dominio |
| 3 | Avisos | Los dos avisos llegan en dispositivo real y se cancelan al marcar |
| 4 | Ajustes, exportar/importar, backup | Los datos sobreviven a reinstalar y restaurar en ambas plataformas |
| 5 | Pulido: animaciones, hápticos, accesibilidad, iconos y splash | Lista para TestFlight y prueba interna de Google Play |

**Estado:** las fases están implementadas y cubiertas por tests, y la app está publicada en App Store y
Google Play. Hay cosas que un test no puede demostrar y se comprueban en dispositivos reales:

- Los dos avisos llegan a su hora y el de la noche se cancela al marcar (fase 3). Probar también
  tras reiniciar el móvil.
- Los datos vuelven al desinstalar y reinstalar (fase 4). En Android se puede forzar la copia con
  `adb shell bmgr backupnow com.intnovaction.nanohabit`.
- Lectura con VoiceOver y TalkBack, y texto del sistema al tamaño máximo (fase 5).

### Tareas pendientes

- [ ] **Auditar todas las librerías y simplificar lo que se pueda.** Para cada dependencia: dónde se
  usa, si es imprescindible, si otra ya instalada hace lo mismo, y cuánto añade al tamaño de la app
  y al tiempo de compilación. Empezar por las que compilan C++ (Reanimated y Worklets), que
  son las que más alargan la compilación. Hecho cuando cada librería que quede tenga un motivo, los
  tests pasen y se haya comparado el tamaño y el tiempo de compilación de antes y después.
  - Hecho: fuera Skia, que solo pintaba el mapa de calor, y 19 pesos de fuentes que no se usaban.
  - Reanimated solo se usa directamente en `DayCell.tsx` y `ProgressBar.tsx`, pero `expo-router` y
    `expo-observe` dependen de él: quitarlo no ahorraría nada.
- [ ] **Integrar la IA local del móvil**: el modelo de Apple en iPhone y Gemini Nano en Android. La idea
  de partida es crear un hábito escribiéndolo con una frase. Hecho cuando funcione en un móvil real de
  cada plataforma, y sin modelo disponible la app siga igual que ahora.
  - Con `expo-ai`, la librería oficial de Expo: la misma API en las dos plataformas, y dice si el modelo
    está disponible (`getAvailabilityAsync`). Es muy nueva: comprobar primero que compila con nuestro SDK.
  - Es un extra: pocos móviles lo tienen (iPhone 15 Pro o posterior con iOS 26, y Android sobre todo de
    gama alta). Donde no esté, no se enseña y queda el formulario de siempre.
  - En Android no se le pasa el idioma al consultar la disponibilidad, o responde siempre que no está. El
    español no está confirmado por Google: hay que probarlo.
  - Obliga a subir el mínimo a Android 8 y Kotlin a 2.2.21, y a compilar iOS con Xcode 26.4 o posterior.
  - En Android solo responde con la app en primer plano y con un cupo de uso por app.

## 9. Widget

**Android** (hecho), con `react-native-android-widget`:

- La librería dibuja el widget como imagen a partir de componentes propios (`src/ui/widget`). No son de React
  Native: sin hooks ni React Compiler.
- Un toque arranca el código de la app en segundo plano, sin pantalla, y escribe con el mismo repositorio
  (`src/platform/widget`). No hace falta tocar SQLite desde código nativo.
- Es una lista: los nombres se leen enteros. Se probó con iconos en cuadrícula y se descartó.
- Si no caben todas las filas, la lista llega al borde de abajo y deja una a medias, para que se note que se desliza.
- Cada fila lleva el día que enseña y cómo debe quedar, no «cambia»: así, repetir el toque o tocar un widget que
  aún enseña ayer no estropea nada.
- Al cambiar de día se actualiza solo, con hasta media hora de retraso: es el mínimo de Android.
- Los grupos se abren en una ventana aparte (`plugins/with-group-window.js`), con su propia tarea para que no salga
  la app por detrás. Usa el mismo panel que la app, sin las opciones de editar.

**iOS**, con `expo-widgets`: informa y abre la app, no marca nada. Tamaños pequeño y mediano, y pantalla de bloqueo.
El diseño está en `docs/widget/propuestas-ios.html`.

- La app calcula lo que hay que enseñar y se lo deja a iOS (`src/ui/widget/today.ts`). La base de datos no se mueve.
- Deja preparados 14 días, que iOS cambia a medianoche sin arrancar la app. Después pide abrirla.
- iOS ejecuta `TodayWidget.tsx` a partir de su texto, fuera de la app: no puede usar nada de otros archivos. Las
  pruebas lo ejecutan igual. La librería no dibuja todo lo que ofrece `@expo/ui`: la lista está en su `ViewRenderer.swift`.
- Los iconos van como imágenes (`scripts/iconos-widget.mjs`), porque un widget no puede dibujar trazos.
- `@expo/ui` y `expo-widgets` quedan fuera de Android (`package.json` y `metro.config.js`).

## 10. Decisiones tomadas

Son los supuestos de los mockups más lo que faltaba por definir. Todo vive en `src/domain`, así que
cambiar una regla no afecta a las pantallas.

| Decisión | Regla implementada |
|---|---|
| Tipo de hábito | Solo sí/no (`value` queda en el esquema por si se amplía) |
| Periodicidad | Diaria, días concretos, semanal (mínimo de 1 a 6 veces) y mensual (mínimo de 1 a 20) |
| Racha, hábito diario o de días concretos | Días previstos seguidos con marca; los días que no tocan ni suman ni rompen |
| Recuperar un día | Solo en hábitos de días concretos, y si el hábito lo permite (`recoverable`, activado de entrada). Al quitarlo no se ofrece más, pero lo ya recuperado sigue contando. Un fallo se recupera marcando, tras confirmarlo, un día posterior que no toca, hasta el primer día de la semana siguiente. Cada marca recupera uno, el más antiguo, y lo guarda en `covers`: el fallo cuenta como cumplido, pero la marca sigue en su día real. Al quitarla vuelve a ser un fallo, y también si al cambiar la frecuencia el día de la marca pasa a tocar: una marca no cuenta dos veces. Desde el widget no se puede recuperar ni quitar, porque un toque no pregunta |
| Racha, hábito semanal | Semanas seguidas que llegan al mínimo. La semana empieza en el día elegido en Ajustes |
| Racha, hábito mensual | Meses naturales seguidos que llegan al mínimo |
| Fechas de inicio y fin | Opcionales. El inicio se guarda en `created_at`, que siempre fue el primer día que cuenta: así, las versiones anteriores también lo respetan al importar una copia. El fin, en `ends_on`, y ese día aún toca. Hasta que empieza, el hábito sale solo en «Próximos» de Hoy, y una vez empezado su inicio ya no cambia. Al terminar deja de pedirse y de avisar, sale del widget y Hoy pregunta si archivarlo o alargarlo: hasta que se conteste sigue en la lista, para poder marcar los últimos días. Lo que pasa desde el fin hasta que se alarga queda como pausa. Restaurar uno ya terminado le quita el fin |
| Tiempo archivado | No rompe la racha ni baja el cumplimiento: ni esos días, ni en la racha las semanas o meses que los contienen. Si se marcan, suman |
| Racha rota | En Hoy, el hábito dice cuánto ha cumplido últimamente, sin contar lo que está en curso: los días que tocaban de los últimos 21, o las últimas 12 semanas o 12 meses. La racha se rompe igual |
| Racha general | Días seguidos con alguna marca. Un día vacío solo la rompe si se incumplió algo |
| Lo que aún se puede cumplir | Hoy, la semana y el mes en curso nunca rompen una racha ni bajan el cumplimiento |
| Cumplimiento | Hecho / previsto en la semana actual, las últimas 4 o las últimas 16, desde que existe el hábito. Las marcas anteriores a su creación suman, pero los demás días previos no son fallos. Los mensuales cuentan los meses completos que tocan ese periodo |
| Cuándo se pide un hábito mensual | Entra en "Te falta" al acercarse fin de mes: la última semana si falta una vez, antes si faltan más |
| Aviso de la mañana | Tras el primer fallo de un hábito, desde el primer día sin marcar nada, y al terminar la semana o el mes si falta algo |
| "Sin marcar" | Ningún hábito marcado ese día |
| Tema | Opción Sistema / Claro / Oscuro en Ajustes |

## 11. Requisitos externos

- Cuenta de Apple Developer (99 $/año) para probar en dispositivo y publicar.
- Cuenta de Google Play Console (pago único de 25 $).
- Un Mac no es imprescindible con EAS Build, pero sí en la práctica para depurar el widget.
