import { Crown } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AvatarPhoto } from '@/components/player/avatar-photo';
import { useThemeColor } from '@/hooks/use-theme-color';
import { useAvatarUrl } from '@/services/avatar-service';

/**
 * A room's host in a small gold ring: their profile picture, or `fallback` (an icon) when they have none.
 * `crown` adds a tilted crown on the ring, once a photo covers the icon, so the host still reads as the host.
 */
export function HostAvatar({ userId, size, fallback, crown = false }: { userId: string; size: number; fallback: ReactNode; crown?: boolean }) {
  const gold = useThemeColor('--color-gold-light');
  const hasPhoto = useAvatarUrl(userId) !== null;
  const crownSize = Math.max(12, Math.round(size * 0.36));
  return (
    <View className="rounded-full bg-gradient-gold-rim p-0.5" style={{ width: size, height: size }}>
      <View className="flex-1 items-center justify-center overflow-hidden rounded-full border border-gold-deep bg-night-deep">
        {fallback}
        <AvatarPhoto userId={userId} />
      </View>
      {crown && hasPhoto && (
        <View pointerEvents="none" className="absolute rotate-12" style={{ top: -crownSize * 0.55, right: -crownSize * 0.25 }}>
          <Crown size={crownSize} color={gold} fill={gold} />
        </View>
      )}
    </View>
  );
}
