import { AppText, type TextTone, type TextVariant } from '@/components/ui/app-text';
import { PressableScale } from '@/components/ui/pressable-scale';
import { pressScale } from '@/theme/motion';

export interface TextLinkProps {
  label: string;
  onPress: () => void;
  variant?: TextVariant;
  tone?: TextTone;
  className?: string;
}

/** Inline tappable text for secondary actions such as "Forgot password?". */
export function TextLink({
  label,
  onPress,
  variant = 'label',
  tone = 'gold',
  className,
}: TextLinkProps) {
  return (
    <PressableScale
      accessibilityRole="link"
      accessibilityLabel={label}
      hitSlop={10}
      scaleTo={pressScale.subtle}
      onPress={onPress}
      className={className}>
      <AppText variant={variant} tone={tone}>
        {label}
      </AppText>
    </PressableScale>
  );
}
