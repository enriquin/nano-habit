import { Gauge, HStack, Image, Link, ProgressView, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityElement, accessibilityLabel, background, containerBackground, dynamicTypeSize, font, foregroundStyle, frame, gaugeStyle,
  lineLimit, minimumScaleFactor, progressViewStyle, renderingMode, resizable, shapes, tint, widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import type { TodayItem, TodayProps } from '@/ui/widget/today';

/**
 * El widget de iPhone: informa y abre la app, no marca nada.
 *
 * iOS ejecuta esta función fuera de la app, a partir de su texto. Por eso no puede usar nada de fuera salvo los
 * componentes y modificadores de @expo/ui: los colores van repetidos aquí, y un test comprueba que son los del tema.
 */
const TodayWidget = (props: TodayProps, environment: WidgetEnvironment) => {
  'widget';
  const { state, done, total, streak, items, more } = props;
  const family = environment.widgetFamily;
  // Sin fondo (en reposo sobre el cargador) o con los colores del sistema, el nuestro no se ve.
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const tinted = environment.widgetRenderingMode === 'accented' || environment.widgetRenderingMode === 'vibrant';
  const scheme = bare ? 'dark' : props.theme === 'system' ? (environment.colorScheme ?? 'light') : props.theme;
  const complete = state === 'complete';
  // El día completo va sobre el color de la app.
  const filled = complete && !bare && !tinted;
  const accent = '#C6F24E';
  const onAccent = '#101214';
  const colors = {
    light: { background: '#F5F6F4', text: '#101214', muted: '#59626A' },
    dark: { background: '#101214', text: '#F2F4F5', muted: '#9AA3AB' },
  }[scheme];
  const text = filled ? onAccent : colors.text;
  const muted = filled ? '#101214B8' : colors.muted;

  const message = {
    none: ['Sin hábitos', 'Toca para crear el primero'],
    free: ['Día libre', 'Hoy no te toca nada'],
    stale: ['Nano Habits', 'Abre la app para ver tu día'],
    complete: ['Día completo', `${done} de ${total} hoy`],
    pending: [`${done} de ${total} hoy`, ''],
  }[state];
  const spoken = [message[0], message[1], streak, ...items.map(({ name, count }, i) => `${i === 0 ? 'falta ' : ''}${name}${count ? ` ${count}` : ''}`), more > 0 ? `y ${more} más` : '']
    .filter(Boolean)
    .join(', ');

  const small = (value: string, color = muted, lines = 1) => (
    <Text modifiers={[font({ textStyle: 'footnote' }), foregroundStyle(color), lineLimit(lines), minimumScaleFactor(0.8)]}>{value}</Text>
  );
  const strong = (value: string) => (
    <Text modifiers={[font({ textStyle: 'headline' }), foregroundStyle(text), lineLimit(1), minimumScaleFactor(0.7)]}>{value}</Text>
  );
  const icon = (name: string, size: number, color: string) => (
    <Image uiImage={`${props.icons}/${name}.png`} modifiers={[renderingMode('template'), resizable(), frame({ width: size, height: size }), foregroundStyle(color)]} />
  );
  const check = (size: number) => (
    <ZStack modifiers={[frame({ width: size, height: size }), background(tinted ? '#FFFFFF26' : filled ? onAccent : accent, shapes.circle())]}>
      {icon('check', size * 0.6, filled ? accent : tinted ? text : onAccent)}
    </ZStack>
  );

  // Pantalla de bloqueo: iOS pone los colores.
  if (family === 'accessoryCircular') {
    const shown = state === 'pending' || complete;
    return (
      // El texto va encima: en un widget, la librería no dibuja las etiquetas de Gauge.
      <ZStack modifiers={[containerBackground('#00000000', 'widget'), widgetURL('nanohabit:///'), accessibilityElement('ignore'), accessibilityLabel(spoken)]}>
        <Gauge value={shown ? done : 0} min={0} max={Math.max(total, 1)} modifiers={[gaugeStyle('circularCapacity')]} />
        {complete ? (
          icon('check', 26, '#FFFFFF')
        ) : (
          <Text modifiers={[font({ size: 16, weight: 'semibold' }), lineLimit(1), minimumScaleFactor(0.6), frame({ width: 38 })]}>{shown ? `${done}/${total}` : '–'}</Text>
        )}
      </ZStack>
    );
  }
  if (family === 'accessoryRectangular') {
    const pending = `Falta: ${items.map(({ name }) => name).join(', ')}`;
    const second = state === 'pending' ? pending : complete && streak !== '' ? streak : message[1];
    return (
      <HStack modifiers={[containerBackground('#00000000', 'widget'), widgetURL('nanohabit:///'), accessibilityElement('ignore'), accessibilityLabel(spoken)]}>
        <VStack alignment="leading" spacing={1}>
          <Text modifiers={[font({ textStyle: 'headline' }), lineLimit(1)]}>{message[0]}</Text>
          <Text modifiers={[font({ textStyle: 'subheadline' }), lineLimit(2)]}>{second}</Text>
        </VStack>
        <Spacer minLength={0} />
      </HStack>
    );
  }

  const root = [
    frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' as const }),
    dynamicTypeSize({ max: 'xLarge' }),
    containerBackground(filled ? accent : colors.background, 'widget'),
    widgetURL('nanohabit:///'),
  ];
  const whole = [accessibilityElement('ignore'), accessibilityLabel(spoken)];

  if (state !== 'pending') {
    const words = (
      <VStack alignment="leading" spacing={2}>
        {strong(message[0])}
        {small(message[1], muted, 2)}
        {complete && streak !== '' ? small(streak) : null}
      </VStack>
    );
    if (family === 'systemMedium' && complete) {
      return (
        <HStack spacing={18} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' }), ...root.slice(1), ...whole]}>
          {check(72)}
          {words}
          <Spacer minLength={0} />
        </HStack>
      );
    }
    return (
      <VStack alignment="leading" spacing={0} modifiers={[...root, ...whole]}>
        {complete ? check(40) : null}
        <Spacer minLength={0} />
        {words}
      </VStack>
    );
  }

  const summary = (
    <VStack alignment="leading" spacing={0}>
      {small('Hoy')}
      <HStack alignment="firstTextBaseline" spacing={5}>
        <Text modifiers={[font({ size: 40, weight: 'bold' }), foregroundStyle(text), lineLimit(1), minimumScaleFactor(0.6)]}>{String(done)}</Text>
        <Text modifiers={[font({ size: 19, weight: 'bold' }), foregroundStyle(muted), lineLimit(1)]}>{`de ${total}`}</Text>
      </HStack>
      <Spacer minLength={0} />
      <ProgressView value={done / total} modifiers={[progressViewStyle('linear'), tint(accent), frame({ height: 6 })]} />
      {streak === '' ? null : <Spacer minLength={8} modifiers={[frame({ height: 8 })]} />}
      {streak === '' ? null : small(streak)}
    </VStack>
  );
  if (family !== 'systemMedium') {
    return <HStack modifiers={[...root, ...whole]}>{summary}</HStack>;
  }

  const row = (item: TodayItem) => (
    <HStack spacing={9}>
      <ZStack modifiers={[frame({ width: 28, height: 28 }), background(tinted ? '#FFFFFF26' : `${item.ink[scheme]}24`, shapes.roundedRectangle({ cornerRadius: 9 }))]}>
        {icon(item.icon, 17, tinted ? text : item.ink[scheme])}
      </ZStack>
      <Text modifiers={[font({ textStyle: 'subheadline', weight: 'semibold' }), foregroundStyle(text), lineLimit(1), minimumScaleFactor(0.85), accessibilityLabel(item.count ? `${item.name}, ${item.count}` : item.name)]}>
        {item.count ? `(${item.count.replace(' de ', '/')}) ${item.name}` : item.name}
      </Text>
      <Spacer minLength={0} />
    </HStack>
  );
  return (
    <HStack alignment="top" spacing={18} modifiers={root}>
      <HStack modifiers={[frame({ width: 108 }), accessibilityElement('ignore'), accessibilityLabel([message[0], streak].filter(Boolean).join(', '))]}>{summary}</HStack>
      <VStack alignment="leading" spacing={7}>
        {items.map((item, i) => (item.url ? <Link key={String(i)} destination={item.url}>{row(item)}</Link> : <HStack key={String(i)}>{row(item)}</HStack>))}
        {more > 0 ? small(`y ${more} más`) : null}
        <Spacer minLength={0} />
      </VStack>
    </HStack>
  );
};

/** El nombre es el de `app.json`. Si cambiara, los que ya estén puestos dejarían de funcionar. */
export const todayWidget = createWidget<TodayProps>('Hoy', TodayWidget, {
  theme: 'system', state: 'stale', done: 0, total: 0, streak: '', items: [], more: 0, icons: '',
});
