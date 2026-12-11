import { router } from 'expo-router';
import { Bot, Cpu, Crown, Smartphone, Users, Wifi } from 'lucide-react-native';
import { useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Dice } from '@/components/game/dice';
import { Ribbon } from '@/components/game/ludo-victory-screen';
import { AiModeArt, ClassicModeArt, GameModePanel, ModePill, PassModeArt } from '@/components/play/play-setup-ui';
import { BackButton } from '@/components/player/player-ui';
import { AppText } from '@/components/ui/app-text';
import { Screen } from '@/components/ui/screen';
import { useThemeColor } from '@/hooks/use-theme-color';
import { enter } from '@/theme/motion';

function Header() {
  const gold = useThemeColor('--color-gold-light');
  const { width } = useWindowDimensions();
  return (
    <Animated.View entering={enter.fade()} className="items-center">
      <View className="flex-row items-end gap-1">
        <View className="-rotate-12"><Dice value={5} size={22} /></View>
        <Crown size={46} color={gold} fill={gold} strokeWidth={1.5} />
        <View className="rotate-12"><Dice value={6} size={22} /></View>
      </View>
      <View className="mt-5">
        <Ribbon title="Game Modes" width={Math.min(width - 80, 300)} variant="fancyTitle" delayMs={100} calm />
      </View>
      <AppText variant="bodyStrong" tone="default" align="center" className="mt-1">
        Choose your favorite way to play Ludo!
      </AppText>
    </Animated.View>
  );
}

export default function GameModesScreen() {
  return (
    <Screen bannerTop={0.08} scroll contentClassName="gap-4 px-4 pt-2 pb-6">
      <BackButton />
      <View className="-mt-8">
        <Header />
      </View>
      <GameModePanel
        index={0}
        title="Classic Ludo"
        description="The original Ludo experience. Play online with real players!"
        icon={Crown}
        watermark={Crown}
        face="bg-gradient-mode-classic"
        art={<ClassicModeArt />}
        actions={<ModePill label="Play Online" icon={Wifi} onPress={() => router.push('/play/with-friends')} />}
      />
      <GameModePanel
        index={1}
        title="Pass & Play"
        description="Play with friends on the same device. Take turns and enjoy together!"
        icon={Users}
        watermark={Users}
        face="bg-gradient-mode-pass"
        art={<PassModeArt />}
        actions={<ModePill label="Play Now" icon={Smartphone} onPress={() => router.push('/play/pass-and-play')} />}
      />
      <GameModePanel
        index={2}
        title="Play with AI"
        description="Challenge smart AI opponents with multiple difficulty levels."
        icon={Bot}
        watermark={Cpu}
        face="bg-gradient-mode-ai"
        art={<AiModeArt />}
        actions={<ModePill label="Play with AI" icon={Bot} onPress={() => router.push('/play/with-ai')} />}
      />
    </Screen>
  );
}
