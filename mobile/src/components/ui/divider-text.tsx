import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';

/** Horizontal rule with a centered caption, e.g. "Or continue with". */
export function DividerText({ label }: { label: string }) {
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-0.5 flex-1 rounded-full bg-input-border" />
      <AppText variant="caption" tone="soft">
        {label}
      </AppText>
      <View className="h-0.5 flex-1 rounded-full bg-input-border" />
    </View>
  );
}
