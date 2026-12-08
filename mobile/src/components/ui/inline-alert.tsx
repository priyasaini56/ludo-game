import { CircleAlert, Info, type LucideIcon } from 'lucide-react-native';
import Animated, { FadeOut } from 'react-native-reanimated';

import { AppText, type TextTone } from '@/components/ui/app-text';
import { useColorToken, type ColorToken } from '@/hooks/use-color-token';
import { duration, enter } from '@/theme/motion';
import { cn } from '@/utils/cn';

export type AlertTone = 'error' | 'info';

const TONES: Record<AlertTone, { container: string; text: TextTone; icon: LucideIcon; color: ColorToken }> = {
  error: {
    container: 'bg-error-soft border-error',
    text: 'default',
    icon: CircleAlert,
    color: '--color-error',
  },
  info: {
    container: 'bg-info-soft border-royal-glow',
    text: 'default',
    icon: Info,
    color: '--color-gold-light',
  },
};

export interface InlineAlertProps {
  message: string;
  tone?: AlertTone;
  className?: string;
}

/** Form-level feedback banner that pops in and fades out. */
export function InlineAlert({ message, tone = 'error', className }: InlineAlertProps) {
  const { container, text, icon: Icon, color } = TONES[tone];
  const iconColor = useColorToken(color);

  return (
    <Animated.View
      entering={enter.pop()}
      exiting={FadeOut.duration(duration.fast)}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className={cn('flex-row items-center gap-3 rounded-input border-2 px-4 py-3', container, className)}>
      <Icon size={18} color={iconColor} strokeWidth={2.5} />
      <AppText variant="caption" tone={text} className="flex-1">
        {message}
      </AppText>
    </Animated.View>
  );
}
