import { Text as NativeText, type TextProps } from 'react-native';

import { fonts, useTheme, type Colors } from './theme';

const variants = {
  title: { fontFamily: fonts.display, fontSize: 34, letterSpacing: -0.5 },
  heading: { fontFamily: fonts.display, fontSize: 28, lineHeight: 33, letterSpacing: -0.4 },
  figure: { fontFamily: fonts.display, fontSize: 26 },
  strong: { fontFamily: fonts.semibold, fontSize: 15 },
  body: { fontFamily: fonts.regular, fontSize: 15 },
  label: { fontFamily: fonts.semibold, fontSize: 13 },
  small: { fontFamily: fonts.regular, fontSize: 13 },
  caption: { fontFamily: fonts.regular, fontSize: 12 },
} as const;

type Props = TextProps & {
  variant?: keyof typeof variants;
  color?: Exclude<keyof Colors, 'heat'>;
};

export function Text({ variant = 'body', color = 'text', style, ...rest }: Props) {
  const { colors } = useTheme();
  return (
    <NativeText
      accessibilityRole={variant === 'title' || variant === 'heading' ? 'header' : undefined}
      {...rest}
      style={[variants[variant], { color: colors[color] }, style]}
    />
  );
}
