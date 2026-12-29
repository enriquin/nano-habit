// Convierte los trazos de los iconos en imágenes para el widget de iPhone, que no sabe dibujar trazos.
// Se vuelve a lanzar al añadir o cambiar un icono: node scripts/iconos-widget.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const BROWSER = process.env.BROWSER_BIN ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const SIZE = 72;

const source = readFileSync('src/ui/icons.ts', 'utf8');
const habit = source.slice(source.indexOf('habitIcons ='), source.indexOf('uiIcons ='));
const icons = Object.fromEntries([...habit.matchAll(/^ {2}(\w+): \{[^}]*?path: '([^']+)'/gm)].map(([, name, d]) => [name, d]));
icons.check = source.match(/check: '([^']+)'/)[1];

const page = `<body><script>
const out = {};
for (const [name, d] of Object.entries(${JSON.stringify(icons)})) {
  const canvas = Object.assign(document.createElement('canvas'), { width: ${SIZE}, height: ${SIZE} });
  const c = canvas.getContext('2d');
  c.scale(${SIZE / 24}, ${SIZE / 24});
  Object.assign(c, { lineWidth: 2, lineCap: 'round', lineJoin: 'round' });
  c.stroke(new Path2D(d));
  out[name] = canvas.toDataURL('image/png').split(',')[1];
}
document.body.textContent = '@@' + JSON.stringify(out) + '@@';
</script></body>`;
const dir = mkdtempSync(path.join(tmpdir(), 'iconos-'));
const file = path.join(dir, 'iconos.html');
writeFileSync(file, page);
const dom = execFileSync(BROWSER, ['--headless', '--disable-gpu', `--user-data-dir=${dir}`, '--dump-dom', `file:///${file.replaceAll('\\', '/')}`], {
  encoding: 'utf8', maxBuffer: 1 << 24, stdio: ['ignore', 'pipe', 'ignore'],
});
const images = JSON.parse(dom.match(/@@(\{.*?\})@@(?=<\/body>)/s)[1]);

const lines = Object.entries(images).map(([name, data]) => `  ${name}: '${data}',`);
writeFileSync(
  'src/platform/widget/iconImages.ts',
  `/** Generado con scripts/iconos-widget.mjs a partir de src/ui/icons.ts: PNG en base64, sin color. */\nexport const iconImages: Record<string, string> = {\n${lines.join('\n')}\n};\n`,
);
console.log(`${lines.length} iconos`);
