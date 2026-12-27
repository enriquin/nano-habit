"""Genera las capturas de las tiendas (docs/store/graficos) desde la vista web, con datos de ejemplo.

Necesita Playwright para Python y la app en marcha:  npx expo start --port 8081
Uso:  python scripts/capturas.py iphone|iphone-mediano|android [http://localhost:8081]
"""
import base64, datetime as dt, json, pathlib, random, sys, tempfile

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
TARGET = sys.argv[1] if len(sys.argv) > 1 else ''
if TARGET not in ('iphone', 'iphone-mediano', 'android'):
    sys.exit(__doc__)
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://localhost:8081'
NOW = dt.datetime(2026, 12, 25, 18, 0)
TODAY = NOW.date()

# Cada punto de la app son justo 3 píxeles, como en un móvil real: con una escala con decimales, los bordes salen
# borrosos. El móvil ocupa casi todo el ancho y se sale por abajo, para que se lea bien en miniatura.
SCALE = 3
# Apple pide la pantalla mediana y usa la grande para los demás tamaños: si solo está la mediana, la estira.
OUT, CANVAS, WIDTH, TOP = {
    'iphone': (ROOT / 'docs/store/graficos/iphone', (1320, 2868), 390, 520),
    'iphone-mediano': (ROOT / 'docs/store/graficos/iphone/mediano', (1206, 2622), 372, 490),
    'android': (ROOT / 'docs/store/graficos', (1440, 2560), 412, 520),
}[TARGET]
BEZEL = 15
HEIGHT = (CANVAS[1] - TOP - BEZEL) // SCALE
OUT.mkdir(parents=True, exist_ok=True)


def example_backup():
    """Copia de la app con cuatro meses de marcas inventadas."""
    lime, orange, blue, violet, pink, turquoise = '#C6F24E', '#FFA24C', '#6CB8FF', '#B79CFF', '#FF8FA3', '#5EE0C0'
    # nombre, icono, color, frecuencia, días, grupo, días seguidos hasta ayer, hecho hoy
    habits = [
        ('Lectura', 'book', lime, 'daily', [], None, 14, True),
        ('Beber agua', 'drop', blue, 'daily', [], 1, 9, True),
        ('Meditación', 'leaf', turquoise, 'daily', [], 1, 6, True),
        ('Estirar', 'person', orange, 'daily', [], 1, 4, False),
        ('Ejercicio', 'dumbbell', orange, 'days', [1, 3, 5], None, 17, False),
        ('Networking', 'network', blue, 'weekly', [], None, 0, False),
        ('Idiomas', 'chat', pink, 'daily', [], None, 11, True),
        ('Mejora continua', 'sparkle', violet, 'daily', [], None, 23, False),
    ]
    rnd = random.Random(7)
    start = dt.date(2026, 9, 1)
    rows, entries = [], []
    for i, (name, icon, color, kind, days, group, streak, today) in enumerate(habits, 1):
        rows.append({
            'id': i, 'name': name, 'icon': icon, 'color': color, 'scheduleType': kind, 'scheduleDays': days,
            'timesPerPeriod': 1, 'reminderTime': None, 'sortOrder': i, 'createdAt': str(start), 'archivedAt': None,
            'pauses': [], 'groupId': group,
        })
        day = start
        while day <= TODAY:
            weekday = (day.weekday() + 1) % 7
            if kind == 'weekly':
                done = weekday == 2
            elif day == TODAY:
                done = today
            else:
                done = (not days or weekday in days) and ((TODAY - day).days <= streak or rnd.random() < 0.76)
            if done:
                entries.append({'habitId': i, 'day': str(day), 'value': 1, 'note': None})
            day += dt.timedelta(days=1)
    return {
        'app': 'nano-habit', 'version': 4, 'exportedAt': NOW.isoformat() + 'Z',
        'groups': [{'id': 1, 'name': 'Rutina de mañana', 'icon': 'sparkle', 'color': turquoise}],
        'habits': rows, 'entries': entries,
        'settings': {'userName': 'Lucía', 'theme': 'dark', 'todayView': 'week'},
    }


def font(path):
    return base64.b64encode((ROOT / 'node_modules/@expo-google-fonts' / path).read_bytes()).decode()


def frame(browser, name, title, subtitle, shot):
    """Pone la pantalla en un marco de móvil con su título."""
    page = browser.new_page(viewport={'width': CANVAS[0], 'height': CANVAS[1]})
    side = (CANVAS[0] - WIDTH * SCALE) // 2 - BEZEL
    page.set_content(f'''<style>
      @font-face {{ font-family: T; src: url(data:font/ttf;base64,{font('space-grotesk/700Bold/SpaceGrotesk_700Bold.ttf')}) }}
      @font-face {{ font-family: I; src: url(data:font/ttf;base64,{font('inter/400Regular/Inter_400Regular.ttf')}) }}
      body {{ margin: 0; height: {CANVAS[1]}px; background: #101214; text-align: center; position: relative; overflow: hidden }}
      h1 {{ font: 120px/120px T; letter-spacing: -2px; color: #fff; margin: 0; padding-top: {TOP - 428}px }}
      p {{ font: {min(50, CANVAS[0] * 0.038):.0f}px/60px I; color: #B4BCC3; margin: 30px 0 0 }}
      div {{ position: absolute; left: {side}px; top: {TOP}px; width: {WIDTH * SCALE}px; height: {CANVAS[1]}px; padding: {BEZEL}px {BEZEL}px 0;
        border-radius: 150px 150px 0 0; background: #08090a; box-shadow: 0 0 0 4px #59626a }}
      img {{ display: block; width: {WIDTH * SCALE}px; height: {HEIGHT * SCALE}px; border-radius: 135px 135px 0 0 }}
    </style><h1>{title}</h1><p>{subtitle}</p><div><img src="data:image/png;base64,{base64.b64encode(shot).decode()}"></div>''')
    page.evaluate('document.fonts.ready')
    page.screenshot(path=OUT / f'{name}.png')
    page.close()
    print(name)


with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context(viewport={'width': WIDTH, 'height': HEIGHT}, device_scale_factor=SCALE, locale='es-ES', timezone_id='Europe/Madrid')
    page = context.new_page()
    page.clock.install(time=NOW)
    page.goto(URL, timeout=120_000)

    def tap(name, role='button', exact=False):
        page.get_by_role(role, name=name, exact=exact).last.click()
        page.wait_for_timeout(700)

    def shoot(name, title, subtitle):
        page.mouse.move(0, 0)
        page.evaluate('document.activeElement?.blur()')
        page.evaluate('document.querySelectorAll("*").forEach((e) => { if (e.scrollTop) e.scrollTop = 0; })')
        page.wait_for_timeout(500)
        frame(browser, name, title, subtitle, page.screenshot())

    page.get_by_role('button', name='Seguir sin nombre').click(timeout=120_000)
    tap('Ajustes, pestaña', 'tab')
    with tempfile.TemporaryDirectory() as folder:
        file = pathlib.Path(folder) / 'ejemplo.json'
        file.write_text(json.dumps(example_backup()), encoding='utf8')
        with page.expect_file_chooser() as chooser:
            tap('Importar datos')
        chooser.value.set_files(file)
        tap('Sustituir mis datos')
        tap('Entendido')
    tap('Hoy, pestaña', 'tab')
    tap('No, gracias')

    shoot('1-hoy', 'Un toque<br>y hecho', 'Tu semana entera, siempre a la vista')
    tap('Ver solo los iconos')
    shoot('2-iconos', 'Más grande,<br>más fácil', 'Cambia a la vista de iconos cuando quieras')
    tap('Rutina de mañana, grupo')
    page.wait_for_timeout(1500)
    shoot('3-grupos', 'Agrupa<br>tus hábitos', 'Y márcalos juntos, en un momento')
    tap('Cerrar')
    tap('Estadísticas, pestaña', 'tab')
    tap('16 semanas', 'radio')
    shoot('4-estadisticas', 'Mira cuánto<br>avanzas', 'Rachas, cumplimiento y 16 semanas de actividad')
    tap('Grid', 'radio')
    shoot('5-grid', 'Todo tu histórico<br>en una tabla', 'Un color por hábito, un cuadro por día')
    tap('Hoy, pestaña', 'tab')
    tap('Nuevo hábito')
    page.get_by_label('Nombre', exact=True).last.fill('Guitarra')
    tap('Música', 'radio')
    tap('Azul', 'radio')
    tap('Continuar')
    tap('Días concretos', 'radio')
    shoot('6-frecuencia', 'Cada hábito,<br>a su ritmo', 'Diario, días concretos, semanal o mensual')
    tap('Paso anterior')
    tap('Cancelar')
    tap('Ajustes, pestaña', 'tab')
    shoot('7-ajustes', 'Avisos<br>con criterio', 'Por la noche, solo si no has marcado nada')
    tap('Tema: Oscuro')
    tap('Claro', 'radio')
    tap('Hoy, pestaña', 'tab')
    tap('Ver la semana')
    shoot('8-hoy-claro', 'Claro<br>u oscuro', 'O el que tenga tu móvil')
    browser.close()
