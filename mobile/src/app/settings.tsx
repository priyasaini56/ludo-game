import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Camera, Info, LogOut, Mail, Trash2, User, Vibrate, Volume2 } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { MenuRow, Panel, PlayerAvatar, PlayerPage, ToggleRow } from '@/components/player/player-ui';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { useAvatarEditor } from '@/hooks/use-avatar-editor';
import { useThemeColor, useThemeColors } from '@/hooks/use-theme-color';
import { getCachedUser, logOut } from '@/services/auth-service';
import { setSoundMuted, useSoundMuted } from '@/services/game-sounds';
import { goOffline } from '@/services/player-service';
import { duration, enter, pressScale } from '@/theme/motion';
import { setVibrationEnabled, useVibrationEnabled } from '@/utils/vibration-feedback';

const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

/** The player's picture with a camera badge; tapping it adds, changes or removes the photo. */
function ProfilePhotoRow({ userId, name }: { userId: string; name: string }) {
  const photo = useAvatarEditor(userId);
  const [gold, onGold] = useThemeColors(['--color-gold-light', '--color-text-on-gold']);
  return (
    <BouncyPressable
      onPress={photo.open}
      disabled={photo.busy}
      scaleTo={pressScale.subtle}
      accessibilityRole="button"
      accessibilityLabel={photo.hasPhoto ? 'Change or remove your profile photo' : 'Add a profile photo'}
      accessibilityState={{ busy: photo.busy }}
      className="flex-row items-center gap-3 border-b border-gold-faint px-3.5 py-3">
      <View>
        <PlayerAvatar id={userId} name={name} size={56} />
        {photo.busy && (
          <View className="absolute inset-0 items-center justify-center rounded-full" style={{ backgroundColor: 'rgba(0, 0, 0, 0.55)' }}>
            <ActivityIndicator color={gold} />
          </View>
        )}
        <View className="absolute -right-1 -bottom-1 h-6 w-6 items-center justify-center rounded-full border-2 border-night-deep bg-gradient-gold-rim">
          <Camera size={12} color={onGold} strokeWidth={2.6} />
        </View>
      </View>
      <View className="flex-1 gap-0.5">
        <AppText variant="title">Profile Photo</AppText>
        <AppText variant="caption" tone="soft">
          {photo.busy ? 'Saving your photo…' : photo.hasPhoto ? 'Tap to change or remove' : 'Tap to add a photo'}
        </AppText>
      </View>
    </BouncyPressable>
  );
}

export default function SettingsScreen() {
  const user = getCachedUser();
  const muted = useSoundMuted();
  const vibration = useVibrationEnabled();
  const [accountOpen, setAccountOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const text = useThemeColor('--color-text');

  const handleLogOut = async () => {
    setLeaving(true);
    goOffline();
    await logOut();
    // Clear the screens behind this one so Back can't return into the signed-out app.
    if (router.canDismiss()) router.dismissAll();
    router.replace('/login');
  };

  return (
    <PlayerPage title="Settings">
      <Panel index={0}>
        <MenuRow icon={User} label="Account" onPress={() => setAccountOpen((open) => !open)} expanded={accountOpen} last={!accountOpen} />
        {accountOpen && (
          <Animated.View entering={FadeIn.duration(duration.fast)}>
            {user && <ProfilePhotoRow userId={user.id} name={user.name} />}
            <MenuRow icon={User} label="Name" value={user?.name ?? '-'} />
            <MenuRow icon={Mail} label="Email" value={user?.email ?? '-'} />
            <MenuRow icon={Trash2} label="Delete Account" onPress={() => router.push('/account/delete')} last />
          </Animated.View>
        )}
      </Panel>

      <Panel index={1}>
        <ToggleRow icon={Volume2} label="Sound" value={!muted} onChange={(on) => setSoundMuted(!on)} />
        <ToggleRow icon={Vibrate} label="Vibration" value={vibration} onChange={setVibrationEnabled} last />
      </Panel>

      <Panel index={2}>
        <MenuRow icon={Info} label="About" value={`v${APP_VERSION}`} last />
      </Panel>

      <Animated.View entering={enter.fadeUp(3)} className="mt-6 px-2">
        <BouncyPressable
          onPress={() => void handleLogOut()}
          disabled={leaving}
          scaleTo={pressScale.subtle}
          accessibilityRole="button"
          accessibilityLabel="Log out"
          accessibilityState={{ busy: leaving }}
          className="h-12 flex-row items-center justify-center gap-2 rounded-button border border-burgundy-light bg-burgundy shadow-soft">
          {leaving ? <ActivityIndicator color={text} /> : <LogOut size={19} color={text} strokeWidth={2.4} />}
          <AppText variant="bodyLarge">Log Out</AppText>
        </BouncyPressable>
      </Animated.View>
    </PlayerPage>
  );
}
