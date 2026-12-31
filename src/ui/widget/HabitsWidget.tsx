'use no memo';
// La librería llama a estos componentes como funciones: ni hooks ni React Compiler.
import { FlexWidget, ListWidget, SvgWidget, TextWidget, type HexColor, type WidgetRepresentation } from 'react-native-android-widget';

import { habitIcons, uiIcons, type HabitIconKey } from '../icons';
import { inkFor, palettes, type ColorScheme, type Colors } from '../theme';

import { PADDING, widgetLayout, type WidgetSize } from './layout';
import type { WidgetCell, WidgetView } from './view';

/** Con el tema del sistema se dibujan los dos, y Android enseña el que toque en cada momento. */
export function drawWidget(view: WidgetView, size: WidgetSize): WidgetRepresentation {
  const draw = (scheme: ColorScheme) => <HabitsWidget view={view} size={size} scheme={scheme} />;
  return view.theme === 'system' ? { light: draw('light'), dark: draw('dark') } : draw(view.theme);
}

type Layout = ReturnType<typeof widgetLayout>;
type Props = { view: WidgetView; size: WidgetSize; scheme: ColorScheme };

function HabitsWidget({ view, size, scheme }: Props) {
  const colors = palettes[scheme];
  const layout = widgetLayout(size, view.cells.length);
  const { scale, hidden, listHeight } = layout;
  const root = { width: 'match_parent', height: 'match_parent', borderRadius: 24, backgroundColor: hex(colors.background) } as const;

  if (view.cells.length === 0) {
    return (
      <FlexWidget
        clickAction="OPEN_APP"
        accessibilityLabel={view.idle ? 'Nano Habits. Hoy no te toca nada' : 'Nano Habits. Abre la app para crear tu primer hábito'}
        style={{ ...root, padding: PADDING, justifyContent: 'center', alignItems: 'center' }}>
        <Label text={view.idle ? 'Hoy no te toca nada' : 'Todavía no tienes hábitos'} size={15 * scale} color={colors.text} strong />
        <Label text={view.idle ? 'Toca para abrir la app' : 'Toca para crear el primero'} size={13 * scale} color={colors.textMuted} />
      </FlexWidget>
    );
  }

  const list = view.cells.map((cell, i) => <Row key={i} cell={cell} last={i === view.cells.length - 1} layout={layout} scheme={scheme} />);
  return (
    // Sin cabecera, la app se abre tocando el fondo.
    <FlexWidget
      {...(!layout.header && { clickAction: 'OPEN_APP', accessibilityLabel: 'Abre Nano Habits' })}
      style={{ ...root, paddingTop: PADDING, paddingHorizontal: PADDING, paddingBottom: layout.bottom, justifyContent: layout.header ? 'flex-start' : 'center' }}>
      {layout.header && <Header view={view} layout={layout} colors={colors} />}
      {/* Fuera de una lista el toque responde antes, pero sin cabecera el del fondo taparía las filas. */}
      {hidden > 0 || !layout.header ? <ListWidget style={{ width: 'match_parent', height: listHeight }}>{list}</ListWidget> : list}
    </FlexWidget>
  );
}

function Header({ view: { done, total, streak }, layout: { inner, scale, hidden }, colors }: { view: WidgetView; layout: Layout; colors: Colors }) {
  const progress = total === 0 ? 'Hoy no te toca nada' : `${done} de ${total} hoy`;
  const filled = total === 0 ? 0 : Math.round((inner * done) / total);
  return (
    <FlexWidget clickAction="OPEN_APP" accessibilityLabel={`${[progress, streak, hidden > 0 && `${hidden} más al deslizar`].filter(Boolean).join(', ')}. Abre la app`} style={{ width: 'match_parent' }}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget style={{ flex: 1 }}>
          <Label text={progress} size={14 * scale} color={colors.text} strong />
        </FlexWidget>
        {inner >= 220 * scale && streak !== '' && <Label text={streak} size={12 * scale} color={colors.textMuted} />}
        {hidden > 0 && (
          <FlexWidget style={{ marginLeft: 8, paddingHorizontal: 7, borderRadius: 9, backgroundColor: hex(colors.track) }}>
            <Label text={`+${hidden}`} size={12 * scale} color={colors.text} strong />
          </FlexWidget>
        )}
      </FlexWidget>
      <FlexWidget style={{ width: 'match_parent', height: 6, borderRadius: 3, marginTop: 7, marginBottom: 8, backgroundColor: hex(colors.track) }}>
        {filled > 0 && <FlexWidget style={{ width: filled, height: 6, borderRadius: 3, backgroundColor: hex(colors.accent) }} />}
      </FlexWidget>
    </FlexWidget>
  );
}

function Row({ cell, last, layout, scheme }: { cell: WidgetCell; last: boolean; layout: Layout; scheme: ColorScheme }) {
  const colors = palettes[scheme];
  const { name, icon, color, label, look, count, tap } = cell;
  const { rowHeight, bottom, scale } = layout;
  // Al llegar al final, el margen que la lista no tiene abajo.
  const end = last && bottom === 0 ? PADDING : 0;
  const box = Math.min(38, rowHeight - 8);
  const ink = inkFor(color, scheme);
  const tint = mix(ink, colors.background, 0.14);
  // Sin marcar, el icono va atenuado, y en claro algo menos.
  const dimmed = mix(ink, tint, count ? 1 : scheme === 'light' ? 0.85 : 0.55);
  const note = count ?? (look === 'off' ? 'No toca' : undefined);
  return (
    <FlexWidget
      {...(tap && { clickAction: tap.action, clickActionData: tap.data })}
      accessibilityLabel={label}
      style={{ width: 'match_parent', height: rowHeight + end, paddingBottom: end, flexDirection: 'row', alignItems: 'center', borderRadius: 12 }}>
      <FlexWidget
        style={{
          width: box,
          height: box,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: hex(look === 'done' ? color : tint),
        }}>
        <Glyph icon={icon} color={{ done: colors.onAccent, pending: dimmed, optional: dimmed, off: colors.textDisabled }[look]} size={21} />
      </FlexWidget>
      <FlexWidget style={{ flex: 1, marginHorizontal: 12 }}>
        <Label text={name} size={14 * scale} color={look === 'off' ? colors.textDisabled : colors.text} strong />
      </FlexWidget>
      {note ? (
        <Label text={note} size={12.5 * scale} color={look === 'off' ? colors.textDisabled : colors.textMuted} />
      ) : (
        <FlexWidget
          style={{
            width: 28,
            height: 28,
            borderRadius: 10,
            alignItems: 'center',
            justifyContent: 'center',
            // La opcional, más fina: dejarla vacía no es un fallo.
            borderWidth: look === 'optional' ? 1 : 2,
            borderColor: hex(look === 'done' ? color : colors.border),
            backgroundColor: hex(look === 'done' ? color : colors.background),
          }}>
          {look === 'done' && <Glyph icon="check" color={colors.onAccent} size={18} />}
        </FlexWidget>
      )}
    </FlexWidget>
  );
}

/** El tamaño ya lleva la letra del sistema, con un tope: por eso no se vuelve a escalar. */
function Label({ text, size, color, strong = false }: { text: string; size: number; color: string; strong?: boolean }) {
  return (
    <TextWidget
      text={text}
      maxLines={1}
      truncate="END"
      allowFontScaling={false}
      style={{ fontSize: size, color: hex(color), fontFamily: strong ? 'Inter_600SemiBold' : 'Inter_500Medium', textAlign: 'center' }}
    />
  );
}

function Glyph({ icon, color, size }: { icon: string; color: string; size: number }) {
  const path = uiIcons[icon as keyof typeof uiIcons] ?? (habitIcons[icon as HabitIconKey] ?? habitIcons.sparkle).path;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">` +
    `<path d="${path}" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return <SvgWidget svg={svg} style={{ width: size, height: size }} />;
}

const hex = (color: string) => color as HexColor;

/** Color que se ve al poner uno sobre otro con esa opacidad. Así cada pieza se dibuja opaca. */
export function mix(color: string, over: string, opacity: number): string {
  const channel = (source: string, i: number) => parseInt(source.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(channel(color, i) * opacity + channel(over, i) * (1 - opacity)).toString(16).padStart(2, '0')).join('')}`;
}
