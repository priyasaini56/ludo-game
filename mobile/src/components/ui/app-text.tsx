import { Text, type TextProps } from 'react-native';

import { useThemeColor } from '@/hooks/use-theme-color';
import type { PlayerColor } from '@/types/game';
import { cn } from '@/utils/class-names';

export type TextVariant =
  | 'hero'
  | 'display'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bodyLarge'
  | 'body'
  | 'bodyStrong'
  | 'label'
  | 'caption'
  | 'title'
  | 'fancyHero'
  | 'fancyTitle'
  | 'pageTitle'
  | 'fancy'
  | 'fancySmall'
  | 'cardTitle'
  | 'serifTitle'
  | 'badge'
  | 'tiny'
  | 'micro'
  | 'overline';

export type TextTone =
  | 'default'
  | 'soft'
  | 'muted'
  | 'heading'
  | 'onGold'
  | 'gold'
  | 'success'
  | 'error'
  | PlayerColor;

export type TextAlign = 'left' | 'center' | 'right';

const VARIANT_CLASSES: Record<TextVariant, string> = {
  hero: 'font-display text-hero',
  display: 'font-heading text-display',
  h1: 'font-heading text-h1',
  h2: 'font-heading text-h2',
  h3: 'font-heading text-h3',
  bodyLarge: 'font-sans-bold text-body-lg',
  body: 'font-sans text-body',
  bodyStrong: 'font-sans-extrabold text-body',
  label: 'font-sans-extrabold text-label',
  caption: 'font-sans-bold text-caption',
  title: 'font-sans-extrabold text-body',
  fancyHero: 'font-fancy text-hero',
  fancyTitle: 'font-fancy text-display',
  pageTitle: 'font-sans-extrabold text-h1',
  fancy: 'font-fancy text-h2',
  fancySmall: 'font-fancy text-title',
  cardTitle: 'font-serif text-label',
  serifTitle: 'font-serif text-h3',
  badge: 'font-serif text-overline',
  tiny: 'font-sans-bold text-overline',
  micro: 'font-sans-bold text-micro',
  overline: 'font-sans-black text-overline uppercase tracking-wider',
};

const TONE_CLASSES: Record<TextTone, string> = {
  default: 'text-text',
  soft: 'text-text-soft',
  muted: 'text-text-muted',
  heading: 'text-text-heading',
  onGold: 'text-text-on-gold',
  gold: 'text-gold-light',
  success: 'text-success',
  error: 'text-error',
  red: 'text-player-red',
  green: 'text-player-green',
  yellow: 'text-player-yellow',
  blue: 'text-player-blue',
};

const ALIGN_CLASSES: Record<TextAlign, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

const RAISED_OFFSET = { width: 0, height: 2 };

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: TextTone;
  align?: TextAlign;
  raised?: boolean;
  className?: string;
}

/** The only text primitive: every string on screen goes through a variant and tone. */
export function AppText({
  variant = 'body',
  tone = 'default',
  align = 'left',
  raised = false,
  className,
  style,
  ...rest
}: AppTextProps) {
  const shadowColor = useThemeColor('--color-shadow');
  const raisedStyle = raised
    ? { textShadowColor: shadowColor, textShadowOffset: RAISED_OFFSET, textShadowRadius: 4 }
    : undefined;

  return (
    <Text
      className={cn(VARIANT_CLASSES[variant], TONE_CLASSES[tone], ALIGN_CLASSES[align], className)}
      style={[raisedStyle, style]}
      {...rest}
    />
  );
}
