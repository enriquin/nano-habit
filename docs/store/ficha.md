# Ficha de Google Play

Borrador para Play Console. Lo que está entre corchetes lo tiene que decidir Intnovaction.

## Textos (Español, España)

**Nombre** (máx. 30)

```text
Nano Habits
```

**Descripción breve** (máx. 80)

```text
Marca tus hábitos con un toque y sigue tus rachas. Sin cuentas ni anuncios.
```

**Descripción completa** (máx. 4000)

```text
Nano Habits es una app sencilla para crear hábitos y cumplirlos. Eliges lo que quieres hacer, lo marcas cada día con un toque y ves cómo crece tu racha.

UN TOQUE Y HECHO
Tienes toda la semana en la pantalla principal, con un color y un icono para cada hábito. ¿Se te olvidó marcar un día? Vuelve atrás con las flechas: puedes corregir los últimos 7 días.

CADA HÁBITO, A SU RITMO
• Diario: todos los días.
• Días concretos: por ejemplo, lunes, miércoles y viernes.
• Semanal: un mínimo de veces por semana.
• Mensual: un mínimo de veces al mes.
La racha cuenta días, semanas o meses, según el hábito. Los días que no tocan no la rompen.

MIRA CUÁNTO AVANZAS
• Racha actual, mejor racha y porcentaje de cumplimiento.
• Mapa de actividad de las últimas 16 semanas.
• Detalle de cada hábito.
• Una tabla con tu histórico: un cuadro por día y un color por hábito.

AVISOS CON CRITERIO
• A la hora que elijas para cada hábito, con sonido.
• Por la noche, lo que te falta por marcar.
• Por la mañana, cuántos días llevas sin marcar.
Los hábitos semanales solo avisan al acabar la semana, y los mensuales, el último día del mes. Tú eliges la hora, y puedes desactivar cualquiera de los dos.

TUS DATOS SON TUYOS
Sin registro, sin anuncios y sin seguimiento. Funciona sin conexión y tus hábitos se guardan en tu móvil. Puedes exportarlos en JSON o CSV y recuperarlos desde una copia JSON. Los informes de fallos solo se envían si tú lo aceptas.

Con tema claro, oscuro o el que use tu móvil.
```

**Notas de la primera versión** (máx. 500)

```text
Primera versión de Nano Habits: hábitos diarios, semanales y mensuales, rachas, estadísticas, avisos y copia de tus datos.
```

## Gráficos

En [`graficos/`](graficos): icono de 512 × 512, gráfico de funciones de 1024 × 500 y ocho capturas de
1440 × 2560, numeradas en el orden en que conviene subirlas. Las genera [`scripts/capturas.py`](../../scripts/capturas.py) (`android`)
desde la vista web de desarrollo, con datos de ejemplo.

Para el App Store hay ocho capturas de 1320 × 2868 en [`graficos/iphone/`](graficos/iphone), hechas con el mismo
programa y los mismos datos de ejemplo (`python scripts/capturas.py iphone`). En
[`mediano/`](graficos/iphone/mediano) están las mismas a 1206 × 2622 (`iphone-mediano`), que Apple exige aparte.

## Categoría y contacto

| Campo | Propuesta |
|---|---|
| Categoría | Productividad |
| Correo público | hello@intnovaction.com |
| Web | https://www.intnovaction.com |
| Política de privacidad | https://www.intnovaction.com/nano-habits/politica-privacidad/ (texto en [`privacidad.md`](privacidad.md)) |

## Contenido de la aplicación

| Apartado | Respuesta propuesta | Motivo |
|---|---|---|
| Inicio de sesión | Todo accesible sin credenciales | No hay cuentas |
| Anuncios | No | No los incluye |
| Clasificación | «No» a violencia, sexo, lenguaje, drogas, apuestas, compras e interacción entre usuarios | No hay contenido de ese tipo |
| Audiencia | A partir de 13 años | No se dirige a niños; por debajo de 13 se aplican las normas para familias |
| Seguridad de los datos | Recopila, de forma **opcional**, registros de fallos, diagnósticos, identificador de dispositivo y ubicación aproximada. No comparte datos. Cifrado en tránsito: sí | Informes de fallos con Expo Observe, solo con permiso. El identificador es de la instalación y la ubicación es el país que se deduce de la IP. Ver la [guía de Expo](https://docs.expo.dev/eas/observe/reference/store-privacy-declarations/) |
| App gubernamental | No | |
| Funciones financieras | Ninguna | |
| Salud | Sin funciones de salud | Solo registra si un hábito está hecho; no mide ni aconseja nada |
| Estado de comerciante | Comerciante | La cuenta de Intnovaction ya está declarada así en Play Console |

## Antes de enviarla

- [ ] Probar la app en un móvil real.
- [x] Confirmar el estado de comerciante en *Contenido de la aplicación*. Los términos del servicio son opcionales y no se han puesto.
- [x] Enlazar la política de privacidad desde Ajustes: Google la exige también dentro de la app.
- [x] Publicar la política de privacidad en una URL pública.
- [x] Razón social: INTNOVACTION GLOBAL SYSTEMS SL, la misma en Google, Apple y el aviso legal.
