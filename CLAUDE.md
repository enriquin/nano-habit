# Nano Habits

App de hábitos para iOS y Android con Expo y TypeScript. La arquitectura y las decisiones están en
[docs/PLAN.md](docs/PLAN.md) y la publicación, en [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).

Antes de dar un cambio por terminado: `npm run check` (tipos, lint y tests).

## Copias de seguridad

Las copias JSON tienen que servir entre versiones, en los dos sentidos:

- Una copia antigua se importa siempre: lo que no traiga toma un valor razonable.
- Lo nuevo se añade como campo opcional, sin subir `BACKUP_VERSION`: las apps publicadas ignoran los
  campos que no conocen, pero rechazan un número mayor. Solo se sube si una app anterior interpretaría
  mal los datos, y antes se consulta con Enrique.
- Cada dato nuevo lleva sus pruebas de ida y vuelta, de copia antigua sin él y de lectura con la 1.0.0
  (`tests/fixtures/lector-1.0.0.ts`: es su código, y no se adapta para que pase una prueba).

## Registro de cambios

- Todo cambio que note quien usa la app se apunta en `CHANGELOG.md`, en «Sin publicar», en el mismo
  commit que el cambio. En español, desde el punto de vista del usuario y sin detalles técnicos.
- Lo interno (refactorizaciones, tests, documentación, despliegue) no se apunta.
- Antes de preparar una versión, repasa los commits desde la anterior por si falta algo.

## Subir de versión

El texto de novedades sale en la app, en un panel que se enseña una sola vez a quien actualiza, y en
las tiendas. **Enrique tiene que aprobarlo siempre antes de subir la versión o enviar nada.**

1. Redacta las novedades a partir de «Sin publicar»: pocas frases, cortas y claras.
2. Enséñale el texto exacto y el número de versión, y espera su aprobación expresa. Pedir que se suba
   o se publique la app no aprueba un texto que no ha visto. Si el texto cambia, se vuelve a aprobar.
3. Con el texto aprobado, en un mismo commit:
   - `version` en `app.json`. Tiene que ser nueva: si no, no sale el panel a quien actualiza.
   - Una entrada al principio de `releases`, en `src/domain/releases.ts`, con el texto aprobado.
   - En `CHANGELOG.md`, «Sin publicar» pasa a ser esa versión y se deja vacío.
4. Usa ese mismo texto en las novedades de Google Play y App Store.

Sin esa aprobación no se crean tags `v*`, no se lanzan los workflows `release-*` y no se envía nada a
las tiendas. Un test falla si la versión de `app.json` no tiene sus novedades escritas.
