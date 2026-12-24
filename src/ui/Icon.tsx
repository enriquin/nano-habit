import type { ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { habitIcons, uiIcons, type HabitIconKey, type UiIconKey } from './icons';

type Props = { name: string; size?: number; color: ColorValue; strokeWidth?: number };

/** Icono decorativo: el texto accesible lo pone siempre el control que lo contiene. */
export function Icon({ name, size = 22, color, strokeWidth = 2 }: Props) {
  const path = uiIcons[name as UiIconKey] ?? (habitIcons[name as HabitIconKey] ?? habitIcons.sparkle).path;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <Path d={path} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
