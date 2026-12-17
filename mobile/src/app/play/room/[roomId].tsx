import { router, useLocalSearchParams } from 'expo-router';
import { DoorClosed, DoorOpen, Hourglass, KeyRound, LogOut, Play, Settings, Share2, Undo2, Users, Wifi, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Share, View } from 'react-native';

import { GlossyPawn } from '@/components/game/board-stage';
import { PawnPairsArt, PlaySetupLayout, StageHeader, StagePanel, StageSetupLayout } from '@/components/play/play-setup-ui';
import {
  HeaderBadge,
  OpenSeatRow,
  RoomCodeCard,
  RoomCodePanel,
  RoomDialog,
  RoomPlayerRow,
  RuledHeading,
  RuledPill,
  SectionPill,
  TeamBanner,
  TeamPill,
  WaitingArt,
  WaitingCrest,
} from '@/components/play/room-ui';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { useThemeColors } from '@/hooks/use-theme-color';
import { useRoomPresence } from '@/hooks/use-online-ludo-game';
import { defaultColors } from '@/game/ludo-rules';
import { getCachedUser } from '@/services/auth-service';
import { rememberFriends } from '@/services/player-service';
import {
  exitRoom,
  fetchPlayers,
  fetchRoom,
  remainingColors,
  setPlayerTeam,
  startRoomGame,
  subscribeToRoom,
  teamOf,
  teamOfColor,
  type Room,
  type RoomPlayer,
  type Team,
} from '@/services/room-service';
import type { PlayerColor } from '@/types/game';
import { cn } from '@/utils/class-names';

type RoomDialogProps = Parameters<typeof RoomDialog>[0];

const MIN_PLAYERS = 2;
const TEAM_SIZE = 2;

/** The colours a player will play, as small pawns at the end of their row. */
function SeatColors({ colors, dim = false }: { colors: readonly PlayerColor[]; dim?: boolean }) {
  return (
    <View className={dim ? 'flex-row gap-0.5 opacity-40' : 'flex-row gap-0.5'} accessibilityLabel={`Plays ${colors.join(' and ')}`}>
      {colors.map((color) => (
        <GlossyPawn key={color} color={color} size={22} />
      ))}
    </View>
  );
}

export default function WaitingRoomScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<RoomPlayer[]>([]);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [gold, blue] = useThemeColors(['--color-gold-light', '--color-player-blue-light']);
  const myId = getCachedUser()?.id;
  const present = useRoomPresence(roomId);
  /** Seated, but not on the room's screens right now. */
  const isAway = (userId: string) => present !== null && userId !== myId && !present.has(userId);

  useEffect(() => {
    let active = true;
    Promise.all([fetchRoom(roomId), fetchPlayers(roomId)]).then(
      ([loadedRoom, loadedPlayers]) => {
        if (!active) return;
        if (!loadedRoom) setClosed(true);
        setRoom(loadedRoom);
        setPlayers(loadedPlayers);
      },
      (caught: unknown) => active && setError(caught instanceof Error ? caught.message : 'Could not load the room.'),
    );
    const stop = subscribeToRoom(roomId, {
      onRoom: (next) => active && setRoom(next),
      onPlayers: (next) => active && setPlayers(next),
      onClosed: () => active && setClosed(true),
    });
    return () => {
      active = false;
      stop();
    };
  }, [roomId]);

  // Whoever shares a room with you shows up in your Friends list.
  useEffect(() => {
    rememberFriends(players).catch((caught: unknown) => {
      if (__DEV__) console.warn('[room] could not save friends', caught);
    });
  }, [players]);

  // Everyone moves to the board as soon as the host deals the game.
  useEffect(() => {
    if (room && room.status !== 'waiting') router.replace({ pathname: '/game/[roomId]', params: { roomId: room.id } });
  }, [room]);

  const isHost = room !== null && room.hostId === myId;
  const teamUp = room?.mode === 'team';
  const multi = room?.mode === 'multi';
  /** Multi-Color: the host plays the two colours they picked, the guest the other two. */
  const hostColors = room?.hostColors ?? null;
  const guestColors = hostColors ? remainingColors(hostColors) : [];
  const colorsOf = (player: RoomPlayer): readonly PlayerColor[] =>
    !multi || !hostColors ? [player.color] : player.userId === room?.hostId ? hostColors : guestColors;
  const teamCounts = ([0, 1] as const).map((team) => (room ? players.filter((player) => teamOf(room, player) === team).length : 0));
  const teamsReady = !teamUp || (room !== null && players.length === room.maxPlayers && teamCounts.every((count) => count === TEAM_SIZE));
  const canStart = isHost && players.length >= MIN_PLAYERS && teamsReady && !busy;

  const run = async (action: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  // Going back keeps your seat: the room waits in "Your Rooms" until its host closes it.
  const stepAway = () => router.replace('/play/with-friends');
  // Same, but the host goes home (where a Rejoin banner waits); members go to With Friends, where Your Rooms lists it.
  const leaveForNow = () => (isHost ? router.dismissTo('/home') : stepAway());

  // Exiting for good: the host closes the room for everyone, anyone else gives up their seat.
  const exit = () =>
    void run(async () => {
      if (room && !closed) await exitRoom(room);
      router.replace('/play/with-friends');
    });

  // Room options, then (for Close / Exit) a confirmation, in the app's own pop-up.
  const [dialog, setDialog] = useState<'menu' | 'confirm' | null>(null);
  const closeOrExit = isHost ? 'Close Room' : 'Exit Room';
  const dialogContent: Pick<RoomDialogProps, 'title' | 'message' | 'actions'> =
    dialog === 'confirm'
      ? isHost
        ? {
            title: 'Close this room?',
            message: 'Everyone in it will be sent out, and the code will stop working.',
            actions: [
              { label: 'Close Room', kind: 'danger', icon: DoorClosed, onPress: exit },
              { label: 'Keep Room', kind: 'plain', icon: Undo2, onPress: () => undefined },
            ],
          }
        : {
            title: 'Exit this room?',
            message: 'You will give up your seat. Use Leave for Now to keep it and come back later.',
            actions: [
              { label: 'Exit Room', kind: 'danger', icon: LogOut, onPress: exit },
              { label: 'Stay', kind: 'plain', icon: Undo2, onPress: () => undefined },
            ],
          }
      : {
          title: 'Room Options',
          message: isHost
            ? 'Leave for Now keeps your room open; rejoin any time from Home.'
            : 'Leave for Now keeps your seat; rejoin from With Friends → Your Rooms.',
          actions: [
            { label: 'Leave for Now', kind: 'gold', icon: DoorOpen, onPress: leaveForNow },
            { label: closeOrExit, kind: 'danger', icon: isHost ? DoorClosed : LogOut, onPress: () => setDialog('confirm') },
            { label: 'Cancel', kind: 'plain', icon: X, onPress: () => undefined },
          ],
        };
  const roomDialog = <RoomDialog visible={dialog !== null} {...dialogContent} onClose={() => setDialog(null)} />;
  const openRoomMenu = () => setDialog('menu');

  const roomMenuButton = (place: string) => (
    <BouncyPressable
      onPress={openRoomMenu}
      disabled={!room}
      accessibilityRole="button"
      accessibilityLabel="Room options: leave for now, or close the room"
      className={cn('absolute h-8 w-8 items-center justify-center rounded-full border border-gold-light bg-night-deep', place)}>
      <Settings size={17} color={gold} strokeWidth={2.4} />
    </BouncyPressable>
  );

  const shareInvite = () => {
    if (!room) return;
    const kind = teamUp ? 'Team Up room' : multi ? 'Multi-Color room' : 'room';
    void Share.share({ message: `Join my LudoQuest ${kind} "${room.name}" with code ${room.code}` });
  };

  const moveToOtherTeam = (player: RoomPlayer, current: Team) =>
    room &&
    void run(async () => {
      await setPlayerTeam(room.id, player.userId, current === 0 ? 1 : 0);
      // Don't wait on Realtime to show the change here.
      const updated = await fetchRoom(room.id);
      if (updated) setRoom(updated);
    });

  const start = () =>
    room &&
    void run(async () => {
      await startRoomGame(room);
      // Don't wait on Realtime to move the host to the board.
      const started = await fetchRoom(room.id);
      if (started) setRoom(started);
    });

  if (closed) {
    return (
      <PlaySetupLayout
        icon={Hourglass}
        title="Room Closed"
        subtitle="The host closed this room."
        onBack={() => router.replace('/play/with-friends')}
        footer={<Button label="Back" onPress={() => router.replace('/play/with-friends')} fullWidth />}>
        <AppText variant="body" tone="soft" align="center">
          Create a new room or join another one.
        </AppText>
      </PlaySetupLayout>
    );
  }

  /** Teams the empty seats will start on, in the order they fill. */
  const takenColors = new Set(players.map((player) => player.color));
  const openSeatTeams = !room
    ? []
    : multi
      ? Array.from({ length: Math.max(0, room.maxPlayers - players.length) }, () => 1 as Team)
      : defaultColors(room.maxPlayers).filter((color) => !takenColors.has(color)).map(teamOfColor);
  const teamHint = multi
    ? players.length < (room?.maxPlayers ?? 2)
      ? 'Multi-Color starts when your friend joins.'
      : null
    : !teamUp
    ? null
    : players.length < (room?.maxPlayers ?? 4)
      ? 'Team Up starts when all 4 players are here.'
      : teamsReady
        ? null
        : isHost
          ? "Teams must be 2 vs 2. Tap a player's team to move them."
          : 'Waiting for the host to set the teams.';

  // Copies through the share sheet, whose Copy option puts the bare code on the clipboard.
  const copyCode = () => room && void Share.share({ message: room.code });

  const startOrWait = isHost ? (
    <Button label="Start Game" trailingIcon={Play} onPress={start} loading={busy} disabled={!canStart} fullWidth />
  ) : (
    <AppText variant="caption" tone="soft" align="center">
      Waiting for the host to start the game…
    </AppText>
  );

  // Classic rooms: crest with every colour's flag, the code card, then the players in their own panel.
  if (!teamUp && !multi) {
    return (
      <StageSetupLayout
        table={false}
        drapes={false}
        onBack={stepAway}
        header={<WaitingCrest classic badge={<HeaderBadge label="Online Match" icon={Wifi} />} roomName={room?.name} />}>
        {!room ? (
          !error && <ActivityIndicator color={gold} />
        ) : (
          <>
            <RoomCodePanel code={room.code} onCopy={copyCode} onShare={shareInvite} corner={roomMenuButton('top-0 -right-1.5 z-10')} />
            <RuledPill label={`Players ${players.length}/${room.maxPlayers}`} icon={Users} />
            <View className="gap-2 rounded-card border-2 border-gold-light bg-gradient-glass p-2.5 shadow-glow-gold">
              {players.map((player) => (
                <RoomPlayerRow
                  key={player.userId}
                  userId={player.userId}
                  name={player.name}
                  isYou={player.userId === myId}
                  isHost={player.userId === room.hostId}
                  away={isAway(player.userId)}
                  inlineTags
                  goldHostTag
                />
              ))}
              {openSeatTeams.map((_, slot) => (
                <OpenSeatRow key={`open-${slot}`} />
              ))}
            </View>
          </>
        )}
        {error && <FormMessage message={error} />}
        {startOrWait}
        {roomDialog}
      </StageSetupLayout>
    );
  }

  return (
    <StageSetupLayout
      table={false}
      onBack={stepAway}
      header={
        teamUp ? (
          <WaitingCrest caption="Team Up · 2 vs 2" roomName={room?.name} />
        ) : multi && hostColors ? (
          <StageHeader
            art={<PawnPairsArt pairs={[hostColors, [guestColors[0], guestColors[1]]]} />}
            title="Multi-Color"
            below={<HeaderBadge label="Waiting Room · 1 vs 1" icon={Wifi} />}
          />
        ) : (
          <StageHeader
            art={<WaitingArt />}
            title="Waiting"
            below={
              <>
                <HeaderBadge label="Online Match" icon={Wifi} />
                {room && <HeaderBadge label={room.name} />}
              </>
            }
          />
        )
      }>
      {/* The ⚙ sits on the panel's top border in Team Up, inside its corner otherwise. */}
      <View>
      <StagePanel index={1}>
        {!room ? (
          error ? null : <ActivityIndicator color={gold} />
        ) : (
          <>
            {/* Right padding leaves room for the ⚙ button in the corner. */}
            {teamUp ? (
              <RoomCodeCard code={room.code} onShare={shareInvite} />
            ) : (
            <View className="flex-row items-center gap-2 pr-8">
              <View className="flex-1 gap-0.5 rounded-input border border-gold-line bg-input px-3 py-1.5">
                <AppText variant="micro" tone="soft">
                  Room Code · hold to copy
                </AppText>
                <View className="flex-row items-center gap-2">
                  <KeyRound size={20} color={gold} strokeWidth={2.4} />
                  <AppText
                    variant="h1"
                    tone="gold"
                    selectable
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                    className="shrink tracking-widest"
                    accessibilityLabel={`Room code ${room.code.split('').join(' ')}`}>
                    {room.code}
                  </AppText>
                </View>
              </View>
              <BouncyPressable
                onPress={shareInvite}
                scaleTo={0.96}
                accessibilityRole="button"
                accessibilityLabel="Share invite"
                className="h-14 items-center justify-center gap-0.5 rounded-input border-2 border-player-blue-light bg-navy px-3">
                <Share2 size={18} color={blue} strokeWidth={2.4} />
                <AppText variant="micro">Share</AppText>
              </BouncyPressable>
            </View>
            )}

            {teamUp && (
              <>
                <RuledPill label="Assign Teams (2 vs 2)" />
                <View className="flex-row gap-3">
                  <TeamBanner team={0} count={teamCounts[0]} />
                  <TeamBanner team={1} count={teamCounts[1]} />
                </View>
              </>
            )}

            {teamUp ? (
              <RuledHeading label={`Players ${players.length}/${room.maxPlayers}`} icon={Users} />
            ) : (
              <SectionPill label={`Players ${players.length}/${room.maxPlayers}`} icon={Users} />
            )}
            <View className="gap-2">
              {players.map((player) => {
                const team = teamOf(room, player);
                return (
                  <RoomPlayerRow
                    key={player.userId}
                    userId={player.userId}
                    name={player.name}
                    isYou={player.userId === myId}
                    isHost={player.userId === room.hostId}
                    away={isAway(player.userId)}
                    inlineTags={teamUp}
                    trailing={
                      teamUp ? (
                        <TeamPill team={team} onPress={isHost && !busy ? () => moveToOtherTeam(player, team) : undefined} />
                      ) : (
                        <SeatColors colors={colorsOf(player)} />
                      )
                    }
                  />
                );
              })}
              {openSeatTeams.map((team, slot) => (
                <OpenSeatRow
                  key={`open-${slot}`}
                  pawn={teamUp}
                  trailing={teamUp ? <TeamPill team={team} dim /> : multi ? <SeatColors colors={guestColors} dim /> : undefined}
                />
              ))}
            </View>
            {teamHint && (
              <AppText variant="caption" tone="gold" align="center">
                {teamHint}
              </AppText>
            )}
          </>
        )}
        {error && <FormMessage message={error} />}

        {!teamUp && roomMenuButton('top-2.5 right-2.5')}
      </StagePanel>
      {teamUp && roomMenuButton('-top-3.5 right-4 z-10')}
      </View>

      {startOrWait}
      <AppText variant="micro" tone="muted" align="center">
        Tap ⚙ to leave for now or {isHost ? 'close the room' : 'exit the room'}.
      </AppText>
      {roomDialog}
    </StageSetupLayout>
  );
}
