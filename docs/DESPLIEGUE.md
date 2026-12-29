# Despliegue en las versiones de prueba de las tiendas

Mismo montaje que Leonardo Fichajes, pensado para el plan Free de Expo: **Android** se compila en GitHub Actions (`eas build --local`) e **iOS** en los servidores de Expo. Las dos se envían con EAS Submit: Android a Google Play (pruebas internas) e iOS a TestFlight.

| Fichero | Cuándo se ejecuta | Qué hace |
|---|---|---|
| `.github/workflows/ci.yml` | En cada PR y en cada push a `main` | Lint, typecheck y tests |
| `.github/workflows/release-android.yml` | A mano (pestaña *Actions*) o al subir un tag `v*` | Comprobaciones, `.aab` compilado en GitHub y envío a pruebas internas |
| `.github/workflows/release-ios.yml` | A mano (pestaña *Actions*) o al subir un tag `v*` | Comprobaciones, build en Expo y envío a TestFlight |

- Las builds de Android hechas en GitHub no gastan cuota de Expo. Las de iOS gastan 1 de las 15 gratuitas al mes.
- Al lanzarlo a mano se puede desmarcar *Enviar…* para obtener solo el binario.
- Si no se envía, el `.aab` queda 30 días como artefacto de la ejecución. **Este repositorio es público**: cualquiera con cuenta de GitHub puede descargarlo. Al enviarlo a Google Play no se guarda.
- EAS guarda las claves de firma y lleva `versionCode` y `buildNumber`. La versión visible se cambia a mano en `app.json`.

## Diferencias con Leonardo

- **Memoria de Gradle:** el perfil `production` lleva `GRADLE_OPTS` para compilar una tarea cada vez.
- **Node 22**, la versión con la que se prueba este proyecto. Está en `.nvmrc`, en `eas.json` (`build.base.node`) y en `scripts/ubuntu/entorno.sh`: hay que cambiarla en los tres sitios.
- **Sin variables de entorno:** la app no usa ningún servidor.
- **`releaseStatus: "completed"`:** cada envío llega directamente a los testers de la prueba interna, sin publicarse en la tienda.

## Puesta en marcha

### 1. GitHub

1. En <https://expo.dev/accounts/intnovaction/settings/access-tokens>, en el robot `github-actions`, crea un token (por ejemplo, `nano-habit`).
2. En <https://github.com/enriquin/nano-habit/settings/secrets/actions>, guárdalo como secreto `EXPO_TOKEN`. Es el único que hace falta.

### 2. Google Play

1. En Play Console, crea la app *Nano Habits* y completa lo que pide *Configura tu app*.
2. No hace falta subir a mano el primer `.aab`: Google acepta el primer envío automático, que queda como borrador en *Pruebas internas*. Con él la app queda asociada a `com.intnovaction.nanohabit`, que ya no se puede cambiar.
3. En *Usuarios y permisos*, da acceso a la app a la cuenta de servicio que usa Leonardo, con los mismos permisos que en Leonardo. Su correo está en Expo, en *Android & iOS credentials*. Ya está hecho.
4. En Expo, asigna esa clave a Nano Habits: *Credentials* → `com.intnovaction.nanohabit` → *Add a Google service account key*. Ya está hecho.
5. Publica a mano la primera versión en *Pruebas internas*. Ya está hecho (versión 6).

### 3. Apple

1. En una terminal, genera el certificado, el perfil y la clave de envío. Pide iniciar sesión con el Apple ID:
   ```powershell
   npx eas-cli@latest credentials --platform ios
   ```
   Perfil `production`. En *Build Credentials* se puede reutilizar el certificado de distribución de Leonardo, y en *App Store Connect API Key*, su clave.
2. En App Store Connect, crea la app *Nano Habits* con el bundle `com.intnovaction.nanohabit`.
3. Copia su **Apple ID** numérico (*App Information*) en `eas.json`:
   ```json
   "submit": { "production": { "ios": { "ascAppId": "NÚMERO" } } }
   ```
4. En *TestFlight*, crea un grupo de pruebas internas y añade a los testers.
5. **Pendiente, antes de publicar el widget.** Va firmado aparte (`com.intnovaction.nanohabit.widgets`) y comparte datos con la app por el grupo `group.com.intnovaction.nanohabit`. Hay que repetir una vez el paso 1 para crear su perfil y renovar el de la app, que ahora incluye el grupo. Sin eso, la build de *Actions* falla, porque no puede preguntar.

## Publicar

Antes hay que subir la versión y aprobar el texto de novedades: los pasos están en [CLAUDE.md](../CLAUDE.md#subir-de-versión).

Desde *Actions* → *Run workflow*, o con un tag, que lanza los dos:

```powershell
git tag v1.0.0; git push origin v1.0.0
```

El progreso se sigue en expo.dev, en *Builds* y *Submissions*.

## Problemas habituales

| Error | Solución |
|---|---|
| `Falta el secreto EXPO_TOKEN` | Paso 1 |
| `Falta submit.production.ios.ascAppId` | Paso 3.3, o lanzar sin enviar |
| `... cannot be set up in --non-interactive mode` | Faltan credenciales en EAS: pasos 2.4 o 3.1 |
| `Only releases with status draft may be created on draft app` | Google aún no admite publicar por API: pon `releaseStatus: "draft"` en `eas.json` y publica a mano en Play Console |
| *Build quota exceeded* en iOS | Se han gastado las 15 del mes: esperar al día 1 |
