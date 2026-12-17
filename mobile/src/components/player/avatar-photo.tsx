import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

import { useAvatarUrl } from '@/services/avatar-service';

export function AvatarPhoto({ userId }: { userId: string | null | undefined }) {
  const url = useAvatarUrl(userId);
  if (!url) return null;
  return (
    <Image
      source={url}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      cachePolicy="memory-disk"
      recyclingKey={url}
      transition={150}
      accessibilityIgnoresInvertColors
    />
  );
}
