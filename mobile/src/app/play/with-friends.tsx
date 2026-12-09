import { router } from 'expo-router';
import { DoorOpen, PlusCircle, Users } from 'lucide-react-native';

import { ModeCard, PlaySetupLayout } from '@/components/play/play-setup-ui';

/** With Friends: start a new online room or join one with a code. */
export default function WithFriendsScreen() {
  return (
    <PlaySetupLayout icon={Users} title="With Friends" subtitle="Play online with people you know">
      <ModeCard
        icon={PlusCircle}
        title="Create Room"
        subtitle="Get a code and invite your friends"
        onPress={() => router.push('/play/create-room')}
        highlighted
      />
      <ModeCard
        icon={DoorOpen}
        title="Join Room"
        subtitle="Enter the code a friend shared"
        onPress={() => router.push('/play/join-room')}
      />
    </PlaySetupLayout>
  );
}
