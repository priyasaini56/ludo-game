import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Info, LogOut, Mail, User, Vibrate, Volume2 } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { MenuRow, Panel, PlayerPage, ToggleRow } from '@/components/player/player-ui';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { useThemeColor } from '@/hooks/use-theme-color';
import { getCachedUser, logOut } from '@/services/auth-service';
import { setSoundMuted, useSoundMuted } from '@/services/game-sounds';
import { goOffline } from '@/services/player-service';
import { duration, enter, pressScale } from '@/theme/motion';
import { setVibrationEnabled, useVibrationEnabled } from '@/utils/vibration-feedback';

const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

/** Account, sound and vibration, the app version, then logging out. */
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
            <MenuRow icon={User} label="Name" value={user?.name ?? '-'} />
            <MenuRow icon={Mail} label="Email" value={user?.email ?? '-'} last />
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
