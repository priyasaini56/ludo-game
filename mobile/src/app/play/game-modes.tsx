import { router } from 'expo-router';
import { Bot, Dices, Smartphone, Users } from 'lucide-react-native';

import { ModeCard, PlaySetupLayout } from '@/components/play/play-setup-ui';

/** Game Modes: pick how you want to play. */
export default function GameModesScreen() {
  return (
    <PlaySetupLayout icon={Dices} title="Game Modes" subtitle="Choose how you want to play">
      <ModeCard
        icon={Smartphone}
        title="Pass & Play"
        subtitle="2–4 players sharing this phone"
        onPress={() => router.push('/play/pass-and-play')}
      />
      <ModeCard
        icon={Bot}
        title="With AI"
        subtitle="Play against 1–3 computer opponents"
        onPress={() => router.push('/play/with-ai')}
      />
      <ModeCard
        icon={Users}
        title="With Friends"
        subtitle="Create or join an online room"
        onPress={() => router.push('/play/with-friends')}
      />
    </PlaySetupLayout>
  );
}
