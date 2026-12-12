import { router } from 'expo-router';
import { Globe, LogIn, Star, Trophy, UserPlus, Users, Wifi, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { StagePanel, StageSetupLayout } from '@/components/play/play-setup-ui';
import { HeaderBadge, InfoStrip, SectionPill, TeamCard, TeamUpCrest } from '@/components/play/room-ui';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { FormMessage } from '@/components/ui/form-message';
import { useThemeColor, useThemeColors } from '@/hooks/use-theme-color';
import { getCachedUser } from '@/services/auth-service';
import { CODE_LENGTH, createRoom, joinRoom, normalizeRoomCode, type Team } from '@/services/room-service';
import { enter, pressScale } from '@/theme/motion';
import { cn } from '@/utils/class-names';

/** A big glossy blue or green call-to-action. */
function BigPill({ label, icon: Icon, face, onPress, busy = false }: { label: string; icon: LucideIcon; face: string; onPress: () => void; busy?: boolean }) {
  const white = useThemeColor('--color-white');
  return (
    <BouncyPressable
      onPress={onPress}
      disabled={busy}
      scaleTo={pressScale.subtle}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy }}
      className={cn('h-12 flex-1 flex-row items-center justify-center gap-2 overflow-hidden rounded-full border-2 shadow-glow-gold', face, busy && 'opacity-60')}>
      <View pointerEvents="none" className="absolute inset-x-3 top-0.5 h-2/5 rounded-full bg-gradient-gloss opacity-60" />
      <Icon size={20} color={white} strokeWidth={2.4} />
      <AppText variant="bodyLarge" tone="default" numberOfLines={1} adjustsFontSizeToFit raised className="shrink">
        {label}
      </AppText>
    </BouncyPressable>
  );
}

/** Team Up: four players online, 2 vs 2. Create a room or join one by code; the host sorts out the teams. */
export default function TeamUpScreen() {
  const [gold, star, globe, muted] = useThemeColors(['--color-gold-light', '--color-gold', '--color-player-blue-light', '--color-text-muted']);
  const [team, setTeam] = useState<Team>(0);
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<string>) => {
    setError(null);
    setBusy(true);
    try {
      const roomId = await action();
      router.push({ pathname: '/play/room/[roomId]', params: { roomId } });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const create = () =>
    void run(async () => {
      const firstName = getCachedUser()?.name.split(' ')[0];
      const room = await createRoom(firstName ? `${firstName}'s Team Up` : 'Team Up', 4, { mode: 'team', team });
      return room.id;
    });

  const join = () => {
    if (!joining) {
      setJoining(true);
      return;
    }
    const normalized = normalizeRoomCode(code);
    if (normalized.length !== CODE_LENGTH) {
      setError(`Room codes have ${CODE_LENGTH} characters.`);
      return;
    }
    void run(async () => (await joinRoom(normalized, { mode: 'team', team })).id);
  };

  return (
    <StageSetupLayout
      header={
        <TeamUpCrest badge={<HeaderBadge label="Online" icon={Wifi} />} />
      }>
      <StagePanel index={1}>
        <SectionPill label="Choose Your Team" />
        <View accessibilityRole="radiogroup" className="flex-row gap-3">
          <TeamCard team={0} selected={team === 0} onPress={() => setTeam(0)} />
          <TeamCard team={1} selected={team === 1} onPress={() => setTeam(1)} />
        </View>
        <AppText variant="micro" tone="soft" align="center">
          The host can move players between teams in the waiting room.
        </AppText>
      </StagePanel>

      <Animated.View entering={enter.fadeUp(2)}>
        <InfoStrip
          items={[
            { art: <Trophy size={22} color={star} fill={star} strokeWidth={1.8} />, title: '2 vs 2', caption: 'Team Battle' },
            { art: <Globe size={22} color={globe} strokeWidth={2} />, title: 'Play Online', caption: 'with Friends & Players' },
            { art: <Star size={22} color={star} fill={star} strokeWidth={1.8} />, title: 'Work Together', caption: 'to Win' },
          ]}
        />
      </Animated.View>

      {joining && (
        <Animated.View entering={enter.fadeUp(0)} className="h-12 flex-row items-center gap-2 rounded-full border-2 border-player-green-light bg-night-deep px-4">
          <Users size={18} color={gold} strokeWidth={2.4} />
          <TextInput
            accessibilityLabel="Room code"
            placeholder="Enter Room Code"
            placeholderTextColor={muted}
            value={code}
            onChangeText={(text) => setCode(normalizeRoomCode(text))}
            maxLength={CODE_LENGTH}
            autoCapitalize="characters"
            autoCorrect={false}
            autoFocus
            returnKeyType="go"
            onSubmitEditing={join}
            className="h-full flex-1 py-0 font-sans-bold text-body text-text web:outline-none"
          />
        </Animated.View>
      )}
      {error && <FormMessage message={error} />}

      <Animated.View entering={enter.fadeUp(3)} className="flex-row gap-3">
        <BigPill label="Create Room" icon={UserPlus} face="border-player-blue-light bg-player-blue" onPress={create} busy={busy} />
        <BigPill
          label={busy && joining ? 'Joining…' : 'Join Room'}
          icon={LogIn}
          face="border-player-green-light bg-player-green"
          onPress={join}
          busy={busy}
        />
      </Animated.View>
    </StageSetupLayout>
  );
}
