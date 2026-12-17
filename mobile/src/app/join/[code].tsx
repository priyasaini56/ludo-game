import { router, useLocalSearchParams } from 'expo-router';
import { House, Link2Off } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { LudoQuestLogo } from '@/components/common/ludo-quest-logo';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { useThemeColor, useThemeColors } from '@/hooks/use-theme-color';
import { restoreSession } from '@/services/auth-service';
import { isRoomCode, savePendingInvite } from '@/services/invite-service';
import { joinRoom, normalizeRoomCode } from '@/services/room-service';

/** Opened by an invite link (ludoquest://join/<CODE>): seats the player in that room and opens it. */
export default function JoinInviteScreen() {
  const raw = useLocalSearchParams<{ code?: string }>().code ?? '';
  const code = normalizeRoomCode(raw);
  const [error, setError] = useState<string | null>(isRoomCode(code) ? null : 'This invite link is broken. Ask your friend to share it again.');
  const [gold, onGold] = useThemeColors(['--color-gold-light', '--color-text-on-gold']);
  const muted = useThemeColor('--color-text-muted');

  useEffect(() => {
    if (!isRoomCode(code)) return;
    let active = true;
    void (async () => {
      const user = await restoreSession().catch(() => null);
      if (!active) return;
      if (!user) {
        // Log in first; Home picks the invite up afterwards.
        await savePendingInvite(code);
        router.replace('/login');
        return;
      }
      try {
        const room = await joinRoom(code);
        if (!active) return;
        // Home goes underneath, so leaving the room lands somewhere sensible even when the link cold-started the app.
        router.replace('/home');
        if (room.status === 'waiting') router.push({ pathname: '/play/room/[roomId]', params: { roomId: room.id } });
        else router.push({ pathname: '/game/[roomId]', params: { roomId: room.id } });
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : 'Could not join the room. Please try again.');
      }
    })();
    return () => {
      active = false;
    };
  }, [code]);

  return (
    <Screen plainBackdrop contentClassName="flex-1 items-center justify-center gap-5">
      <LudoQuestLogo width={180} />
      {error ? (
        <View className="w-full items-center gap-4 rounded-card border-2 border-gold-line bg-gradient-glass p-5">
          <Link2Off size={34} color={muted} strokeWidth={2} />
          <AppText variant="h3" tone="heading" align="center">
            {"Couldn't join the room"}
          </AppText>
          <AppText variant="body" tone="soft" align="center">
            {error}
          </AppText>
          <Button label="Go Home" icon={<House size={20} color={onGold} strokeWidth={2.4} />} onPress={() => router.replace('/home')} fullWidth />
        </View>
      ) : (
        <View className="items-center gap-3">
          <ActivityIndicator size="large" color={gold} />
          <AppText variant="title" tone="heading">
            Joining room {code}…
          </AppText>
        </View>
      )}
    </Screen>
  );
}
