import { router } from 'expo-router';
import { ArrowLeft, Check, ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { PawnIcon, usePlayerShades } from '@/components/game/ludo-board';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { useThemeColor } from '@/hooks/use-theme-color';
import { enter, pressScale } from '@/theme/motion';
import type { PlayerColor } from '@/types/game';
import { cn } from '@/utils/class-names';

export interface PlaySetupLayoutProps {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  children: ReactNode;
  /** Main action(s) under the card, e.g. "Start Game". */
  footer?: ReactNode;
  /** Defaults to going back a screen (or home when there's nothing to go back to). */
  onBack?: () => void;
}

/** Shared frame for the play screens: back button, gold icon, serif title, a glass card and the main action. */
export function PlaySetupLayout({ icon: Icon, title, subtitle, children, footer, onBack }: PlaySetupLayoutProps) {
  const gold = useThemeColor('--color-gold-light');
  const goBack = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/home')));

  return (
    <Screen bannerTop={0.08} scroll contentClassName="gap-4 px-5 pt-2 pb-6">
      <BouncyPressable
        onPress={goBack}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        className="h-10 w-10 items-center justify-center rounded-full border border-gold-line bg-glass">
        <ArrowLeft size={20} color={gold} strokeWidth={2.5} />
      </BouncyPressable>

      <Animated.View entering={enter.fadeUp(0)} className="items-center gap-1 px-6">
        <Icon size={40} color={gold} strokeWidth={1.8} />
        <AppText variant="display" tone="heading" align="center" raised>
          {title}
        </AppText>
        <AppText variant="body" tone="soft" align="center">
          {subtitle}
        </AppText>
      </Animated.View>

      <Card entering={enter.fadeUp(1)} contentClassName="gap-5 p-4">
        {children}
      </Card>

      {footer && <Animated.View entering={enter.fadeUp(2)} className="gap-3">{footer}</Animated.View>}
    </Screen>
  );
}

/** A labelled group of options inside the setup card. */
export function SetupSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <AppText variant="title" tone="heading">
        {label}
      </AppText>
      {children}
    </View>
  );
}

export interface ChoiceOption<T extends string | number> {
  value: T;
  label: string;
  hint?: string;
  icon?: LucideIcon;
}

/** A row of gold-framed buttons where exactly one is chosen. */
export function SegmentedChoice<T extends string | number>({ options, value, onChange }: {
  options: readonly ChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const [gold, soft] = [useThemeColor('--color-gold-light'), useThemeColor('--color-text-soft')];
  return (
    <View accessibilityRole="radiogroup" className="flex-row gap-2">
      {options.map((option) => {
        const selected = option.value === value;
        const Icon = option.icon;
        return (
          <BouncyPressable
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            scaleTo={pressScale.subtle}
            accessibilityRole="radio"
            accessibilityLabel={option.hint ? `${option.label}, ${option.hint}` : option.label}
            accessibilityState={{ selected }}
            className={cn(
              'min-h-12 flex-1 items-center justify-center gap-0.5 rounded-input border px-1 py-2',
              selected ? 'border-gold-light bg-gold-faint shadow-glow-gold' : 'border-gold-faint bg-input',
            )}>
            {Icon && <Icon size={18} color={selected ? gold : soft} strokeWidth={2.2} />}
            <AppText variant="label" tone={selected ? 'gold' : 'default'} align="center" numberOfLines={1}>
              {option.label}
            </AppText>
            {option.hint && (
              <AppText variant="micro" tone="muted" align="center" numberOfLines={1}>
                {option.hint}
              </AppText>
            )}
          </BouncyPressable>
        );
      })}
    </View>
  );
}

/** The four pawn colours as tiles; selected ones get a gold frame and a tick. */
export function ColorChoice({ colors, selected, onToggle, disabled = [] }: {
  colors: readonly PlayerColor[];
  selected: readonly PlayerColor[];
  onToggle: (color: PlayerColor) => void;
  /** Colours that can't be picked right now (e.g. already taken). */
  disabled?: readonly PlayerColor[];
}) {
  const shades = usePlayerShades();
  const tick = useThemeColor('--color-text-on-gold');
  return (
    <View className="flex-row gap-2">
      {colors.map((color) => {
        const isSelected = selected.includes(color);
        const isDisabled = disabled.includes(color);
        return (
          <BouncyPressable
            key={color}
            onPress={() => onToggle(color)}
            disabled={isDisabled}
            scaleTo={pressScale.subtle}
            accessibilityRole="checkbox"
            accessibilityLabel={`${color} tokens`}
            accessibilityState={{ checked: isSelected, disabled: isDisabled }}
            className={cn(
              'h-16 flex-1 items-center justify-center rounded-input border',
              isSelected ? 'border-gold-light bg-gold-faint shadow-glow-gold' : 'border-gold-faint bg-input',
              isDisabled && 'opacity-35',
            )}>
            <PawnIcon color={color} shades={shades} width={30} />
            {isSelected && (
              <View className="absolute right-1 bottom-1 h-4.5 w-4.5 items-center justify-center rounded-full bg-gradient-gold">
                <Check size={11} color={tick} strokeWidth={3.5} />
              </View>
            )}
          </BouncyPressable>
        );
      })}
    </View>
  );
}

/** A large tappable option card with an icon, title, description and a gold chevron. */
export function ModeCard({ icon: Icon, title, subtitle, onPress, highlighted = false }: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  onPress: () => void;
  highlighted?: boolean;
}) {
  const [gold, arrow] = [useThemeColor('--color-gold-light'), useThemeColor('--color-text-on-gold')];
  return (
    <BouncyPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      className={cn(
        'flex-row items-center gap-3 rounded-input border p-3',
        highlighted ? 'border-gold-light bg-gold-faint shadow-glow-gold' : 'border-gold-line bg-input',
      )}>
      <View className="h-12 w-12 items-center justify-center rounded-input border border-gold-line bg-glass">
        <Icon size={24} color={gold} strokeWidth={2} />
      </View>
      <View className="flex-1">
        <AppText variant="fancySmall" tone="heading">
          {title}
        </AppText>
        <AppText variant="caption" tone="soft">
          {subtitle}
        </AppText>
      </View>
      <View className="h-7 w-7 items-center justify-center rounded-full border border-gold-pale bg-gradient-gold">
        <ChevronRight size={17} color={arrow} strokeWidth={3} />
      </View>
    </BouncyPressable>
  );
}
