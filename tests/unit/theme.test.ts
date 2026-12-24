import { habitColors } from '@/ui/habitOptions';
import { inkFor, palettes, type Colors } from '@/ui/theme';

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const textColors = ['text', 'textMuted', 'textSoft', 'textDisabled', 'accentText', 'danger'] as const satisfies (keyof Colors)[];

describe.each(['light', 'dark'] as const)('tema %s', (scheme) => {
  const colors = palettes[scheme];

  it.each(textColors)('%s cumple contraste AA sobre fondo y superficie', (name) => {
    expect(contrast(colors[name], colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors[name], colors.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(habitColors)('el color $label se distingue como icono y como relleno', ({ hex }) => {
    expect(contrast(inkFor(hex, scheme), colors.surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(colors.onAccent, hex)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(habitColors)('con $label, una celda marcada y una barra se distinguen de las vacías', ({ hex }) => {
    expect(contrast(inkFor(hex, scheme), colors.surfaceRaised)).toBeGreaterThanOrEqual(3);
    expect(contrast(inkFor(hex, scheme), colors.track)).toBeGreaterThanOrEqual(3);
  });

  it('el texto sobre el acento es legible', () => {
    expect(contrast(colors.onAccent, colors.accent)).toBeGreaterThanOrEqual(4.5);
  });
});
