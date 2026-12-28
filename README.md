<div align="center">

<img src="docs/images/logo.png" alt="Logo de Nano Habits: una escalera de celdas verdes" width="128">

# Nano Habits

**Marca. Encadena. Mejora.**

Crea tus hábitos y tacha cada día los que cumples, con un solo toque.<br>
Para iOS y Android, sin cuentas y sin servidor.

![Expo SDK 58](https://img.shields.io/badge/Expo-SDK_58-101214?style=flat-square&logo=expo&logoColor=C6F24E)
![React Native 0.88](https://img.shields.io/badge/React_Native-0.88-101214?style=flat-square&logo=react&logoColor=C6F24E)
![TypeScript](https://img.shields.io/badge/TypeScript-6-101214?style=flat-square&logo=typescript&logoColor=C6F24E)
[![Licencia MIT](https://img.shields.io/badge/Licencia-MIT-C6F24E?style=flat-square)](LICENSE)

<br>

<img src="docs/images/hoy.webp" alt="Pantalla Hoy: cuatro hábitos con la semana en celdas de colores" width="31%">
<img src="docs/images/estadisticas.webp" alt="Estadísticas: rachas, cumplimiento, mapa de calor y porcentaje por hábito" width="31%">
<img src="docs/images/grid.webp" alt="Vista Grid: los días en filas y los hábitos en columnas, con las marcas de cada uno" width="31%">

</div>

> [!NOTE]
> La versión 1.0 está implementada. Falta probarla en dispositivos reales y publicarla:
> [qué queda pendiente](docs/PLAN.md#8-fases).

## ✨ Qué hace

| | |
|---|---|
| ✅ **Un toque y listo** | Tu semana en celdas, un color por hábito y el progreso del día siempre a la vista. ¿Se te olvidó? Con las flechas corriges hasta hace 7 días. |
| 🗂️ **Vista de iconos y grupos** | Cambia la semana por iconos grandes, y reúne hábitos en grupos, como «Medicamentos», para marcarlos juntos. |
| 🔥 **Rachas justas** | Los días que no tocan no rompen la racha, y hoy tampoco hasta que termina. |
| 📊 **Estadísticas claras** | Cumplimiento, mapa de calor de 16 semanas, el detalle de cada hábito y una tabla con todo tu histórico. |
| 🔔 **Avisos con criterio** | A la hora que elijas y según la frecuencia: los diarios, cada día; los semanales, al acabar la semana; los mensuales, el último día del mes. |
| ⏰ **Recordatorios con hora** | Para lo que no puede esperar, como una medicación: elige los días y la hora, y te avisará con sonido. |
| 🗓️ **A tu ritmo** | Diario, días concretos, semanal o mensual. La racha cuenta días, semanas o meses. |
| 🔒 **Tus datos son tuyos** | Se guardan en el móvil. Exporta a JSON o CSV e importa tu copia cuando quieras. |

## 📱 Pantallas

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/images/frecuencia.webp" alt="Elegir la frecuencia del hábito: lunes, miércoles y viernes"></td>
    <td align="center" width="33%"><img src="docs/images/ajustes.webp" alt="Ajustes: avisos, apariencia y datos"></td>
    <td align="center" width="33%"><img src="docs/images/hoy-claro.webp" alt="Pantalla Hoy con el tema claro"></td>
  </tr>
  <tr>
    <td align="center"><b>Tú decides cuándo</b><br>Un hábito nuevo en dos pasos</td>
    <td align="center"><b>Ajustes sin rodeos</b><br>Avisos, tema y tus datos</td>
    <td align="center"><b>Claro u oscuro</b><br>O el que tenga tu móvil</td>
  </tr>
</table>

<sub>Capturas de la vista web de desarrollo, con datos de ejemplo.</sub>

## 🚀 Empezar

Necesitas Node 22.13 o posterior.

```bash
npm install
npm run check       # tipos, lint y todos los tests
npm run web         # vista rápida en el navegador, sin avisos
```

Las notificaciones necesitan una *development build*; con Expo Go no basta:

```bash
npx eas-cli login
npx eas-cli build --profile development --platform android   # o ios
npx expo start --dev-client
```

### Distribución en Android

| Perfil | Genera | Para |
|---|---|---|
| `development` | APK con herramientas de desarrollo | Programar con recarga en el móvil |
| `preview` | APK autónomo con enlace y QR | Probar y repartir sin pasar por la tienda |
| `production` | AAB firmado; el número de versión sube solo | Google Play |

```bash
npx eas-cli build --profile preview --platform android
npx eas-cli build --profile production --platform android
npx eas-cli submit --profile production --platform android --latest
```

El envío deja un borrador en la prueba interna de Google Play, que se publica a mano desde Play
Console. Antes del primero hay que:

1. Crear la app en Play Console con el identificador `com.intnovaction.nanohabit`.
2. Subir a mano el primer AAB: Google no admite que el primero llegue por su API.
3. Crear una cuenta de servicio con acceso a la app y guardar su clave JSON en Expo con
   `npx eas-cli credentials --platform android`. La clave no debe entrar en el repositorio.

El despliegue automático (GitHub Actions, Google Play y TestFlight) está en
[docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).

La versión visible se cambia en `app.json`, con los pasos de [CLAUDE.md](CLAUDE.md#subir-de-versión). La clave de firma la guarda Expo.

### Compilar en tu ordenador

Sin gastar compilaciones de los servidores de Expo ni esperar cola. Funciona en Ubuntu; en Windows,
dentro de WSL, que Expo permite pero no prueba oficialmente. Reserva 16 GB de memoria para Ubuntu y
unos 20 GB de disco. Desde la carpeta del proyecto, en Ubuntu:

```bash
bash scripts/ubuntu/preparar.sh           # una vez: Node, JDK, SDK de Android y EAS CLI
bash scripts/ubuntu/compilar.sh login     # una vez: sesión de Expo
bash scripts/ubuntu/compilar.sh           # AAB para Google Play
bash scripts/ubuntu/compilar.sh rapido    # APK para el emulador, en pocos minutos
bash scripts/ubuntu/compilar.sh preview   # APK para probar
bash scripts/ubuntu/compilar.sh development   # APK con recarga en caliente (npx expo start --dev-client)
```

El resultado queda en `builds/`, que no se sube a Git, firmado con la misma clave que en EAS. En un
Ryzen 9 5950X, el APK tarda unos 15 minutos y el AAB, 25. Casi agota la memoria: cierra antes los
programas pesados. Si aun así falla, usa menos hilos, por ejemplo `THREADS=2 bash scripts/ubuntu/compilar.sh`. Las herramientas se instalan en
`~/nano-build`; para quitarlas, borra esa carpeta.

`rapido` no pasa por EAS: conserva lo ya compilado y solo hace la arquitectura del emulador. Medido en ese
mismo equipo, la primera vez tarda unos 8 minutos y las siguientes, entre 2 y 3; si cambian las dependencias
o la configuración nativa, unos 6. Para un móvil, `ARCH=arm64-v8a bash scripts/ubuntu/compilar.sh rapido`.
Va firmado con una clave de pruebas: no sirve para publicar y, para instalarlo donde ya haya un APK de EAS o
de la tienda, antes hay que desinstalar la app, y se pierden sus datos.

<details>
<summary><b>Estructura del proyecto</b></summary>

| Carpeta | Contenido |
|---|---|
| `app/` | Pantallas y navegación (Expo Router) |
| `src/domain/` | Reglas: días, frecuencias, rachas, estadísticas, avisos y formato de la copia. TypeScript puro |
| `src/data/` | Esquema, migraciones y repositorio de SQLite |
| `src/platform/` | Notificaciones, archivos y vibración |
| `src/ui/` | Componentes y tema |
| `plugins/` | Android: reglas de copia de seguridad y ventana de los grupos que abre el widget |
| `patches/` | Arreglos a dependencias, que se aplican al instalar (`patch-package`) |
| `scripts/ubuntu/` | Compilación de Android en tu ordenador |
| `tests/` | Unitarios e integración (con SQLite de verdad) |

</details>

Si cambias `src/data/schema.ts`, genera la migración con `npm run db:generate`.

## 🧱 Stack

| Capa | Elección |
|---|---|
| Framework | React Native + Expo (TypeScript), con development build |
| Navegación | Expo Router |
| Datos | SQLite (`expo-sqlite`) + Drizzle ORM |
| Avisos | `expo-notifications` (notificaciones locales) |
| UI | Reanimated, Gesture Handler, `expo-haptics` |
| Tests | Jest, Testing Library y SQLite real con `better-sqlite3` |
| Builds | EAS Build, en sus servidores o en local |

## 🗺️ Más adelante

- Widget de pantalla de inicio para ver el día sin abrir la app.

La arquitectura, el modelo de datos y las decisiones tomadas están en [`docs/PLAN.md`](docs/PLAN.md).

## Licencia

[MIT](LICENSE)
