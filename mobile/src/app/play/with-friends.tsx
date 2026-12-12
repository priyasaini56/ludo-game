import { router, useFocusEffect } from "expo-router";
import {
  Check,
  Crown,
  DoorClosed,
  KeyRound,
  LogIn,
  PlusCircle,
  Undo2,
  Users,
  X,
} from "lucide-react-native";
import { useCallback, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient as SvgLinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { PawnIcon, usePlayerShades } from "@/components/game/ludo-board";
import { Dice } from "@/components/game/dice";
import { Ribbon, Sparkles } from "@/components/game/ludo-victory-screen";
import {
  CreateRoomArt,
  JoinRoomArt,
  ModePill,
} from "@/components/play/play-setup-ui";
import { RoomDialog } from "@/components/play/room-ui";
import { BackButton } from "@/components/player/player-ui";
import { AppText } from "@/components/ui/app-text";
import { BouncyPressable } from "@/components/ui/bouncy-pressable";
import { FormMessage } from "@/components/ui/form-message";
import { Screen } from "@/components/ui/screen";
import { useThemeColor, useThemeColors } from "@/hooks/use-theme-color";
import {
  CODE_LENGTH,
  exitRoom,
  fetchMyRooms,
  joinRoom,
  normalizeRoomCode,
  type MyRoom,
  type Room,
  type RoomMode,
} from "@/services/room-service";
import { enter } from "@/theme/motion";
import { cn } from "@/utils/class-names";

const ROOM_MODE_LABEL: Record<RoomMode, string> = {
  classic: "Classic",
  team: "Team Up",
  multi: "Multi-Color",
};

function rejoin(room: Room) {
  if (room.status === "waiting")
    router.push({
      pathname: "/play/room/[roomId]",
      params: { roomId: room.id },
    });
  else router.push({ pathname: "/game/[roomId]", params: { roomId: room.id } });
}

function MyRoomRow({
  entry,
  index,
  onClosed,
}: {
  entry: MyRoom;
  index: number;
  onClosed: () => void;
}) {
  const [gold, muted, onGold] = useThemeColors([
    "--color-gold-light",
    "--color-text-muted",
    "--color-text-on-gold",
  ]);
  const { room, playerCount, isHost } = entry;
  const playing = room.status === "playing";

  // The Close Room confirmation, or why closing failed, in the app's own pop-up.
  const [dialog, setDialog] = useState<
    { kind: "confirm" } | { kind: "failed"; message: string } | null
  >(null);
  const confirmClose = () => setDialog({ kind: "confirm" });
  const close = () =>
    exitRoom(room).then(onClosed, (caught: unknown) =>
      setDialog({
        kind: "failed",
        message: caught instanceof Error ? caught.message : "Please try again.",
      }),
    );

  return (
    <Animated.View
      entering={enter.fadeUp(Math.min(index, 5))}
      className="gap-2 rounded-card border-2 border-gold-line bg-gradient-glass px-3 pt-2.5 pb-3"
    >
      {/* Who and what: the room's icon, its full name and mode, and (host) the close button. */}
      <View className="flex-row items-center gap-2.5">
        <View className="h-10 w-10 rounded-full bg-gradient-gold-rim p-0.5">
          <View className="flex-1 items-center justify-center rounded-full bg-night-deep">
            {isHost ? (
              <Crown size={18} color={gold} fill={gold} />
            ) : (
              <Users size={18} color={gold} strokeWidth={2.4} />
            )}
          </View>
        </View>
        <View className="min-w-0 flex-1">
          <AppText
            variant="bodyLarge"
            tone="heading"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {room.name}
          </AppText>
          <AppText variant="micro" tone="muted" numberOfLines={1}>
            {ROOM_MODE_LABEL[room.mode]} · {isHost ? "You host" : "Joined"}
          </AppText>
        </View>
        {isHost && (
          <BouncyPressable
            onPress={confirmClose}
            accessibilityRole="button"
            accessibilityLabel={`Close ${room.name}`}
            className="h-8 w-8 items-center justify-center rounded-full border border-gold-line bg-night-deep"
          >
            <X size={15} color={muted} strokeWidth={2.6} />
          </BouncyPressable>
        )}
      </View>

      <View className="h-px bg-gold-faint" />

      {/* Where it stands: status and code, then Rejoin. */}
      <View className="flex-row items-center gap-2">
        <View
          className={cn(
            "rounded-full border px-2 py-0.5",
            playing
              ? "border-success bg-emerald"
              : "border-gold-line bg-gold-faint",
          )}
        >
          <AppText variant="micro" numberOfLines={1}>
            {playing
              ? "In Game"
              : `Waiting · ${playerCount}/${room.maxPlayers}`}
          </AppText>
        </View>
        <View className="min-w-0 shrink flex-row items-center gap-1 rounded-full border border-gold-line bg-night-deep px-2 py-0.5">
          <KeyRound size={11} color={gold} strokeWidth={2.4} />
          <AppText
            variant="micro"
            tone="gold"
            numberOfLines={1}
            className="tracking-wider"
          >
            {room.code}
          </AppText>
        </View>
        <View className="flex-1" />
        <BouncyPressable
          onPress={() => rejoin(room)}
          accessibilityRole="button"
          accessibilityLabel={`Rejoin ${room.name}`}
          className="h-9 flex-row items-center gap-1.5 overflow-hidden rounded-full border-2 border-gold-light bg-gradient-gold-rim px-4"
        >
          <View
            pointerEvents="none"
            className="absolute inset-x-0 top-0 h-1/2 bg-gradient-gloss opacity-30"
          />
          <LogIn size={15} color={onGold} strokeWidth={2.6} />
          <AppText variant="title" tone="onGold">
            Rejoin
          </AppText>
        </BouncyPressable>
      </View>
      {dialog?.kind === "failed" ? (
        <RoomDialog
          visible
          title="Could not close the room"
          message={dialog.message}
          actions={[
            { label: "OK", kind: "gold", icon: Check, onPress: () => undefined },
          ]}
          onClose={() => setDialog(null)}
        />
      ) : (
        <RoomDialog
          visible={dialog !== null}
          title="Close this room?"
          message="Everyone in it will be sent out, and the code will stop working."
          actions={[
            {
              label: "Close Room",
              kind: "danger",
              icon: DoorClosed,
              onPress: () => void close(),
            },
            {
              label: "Keep Room",
              kind: "plain",
              icon: Undo2,
              onPress: () => undefined,
            },
          ]}
          onClose={() => setDialog(null)}
        />
      )}
    </Animated.View>
  );
}

/** Rooms the player can go back into; refreshed whenever this screen comes into view. */
function YourRooms() {
  const gold = useThemeColor("--color-gold-light");
  const [rooms, setRooms] = useState<MyRoom[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      fetchMyRooms().then(
        (loaded) => active && setRooms(loaded),
        () => active && setRooms([]), // Rooms not set up or offline: just show nothing to rejoin.
      );
      return () => {
        active = false;
      };
    }, []),
  );

  if (rooms === null) return <ActivityIndicator color={gold} />;
  if (rooms.length === 0) return null;
  return (
    <View className="gap-2">
      <AppText variant="h3" tone="heading" align="center">
        Your Rooms
      </AppText>
      {rooms.map((entry, index) => (
        <MyRoomRow
          key={entry.room.id}
          entry={entry}
          index={index}
          onClosed={() =>
            setRooms(
              (current) =>
                current?.filter((other) => other.room.id !== entry.room.id) ??
                null,
            )
          }
        />
      ))}
      <AppText variant="micro" tone="muted" align="center">
        A room stays open until its host closes it.
      </AppText>
    </View>
  );
}

function Header() {
  const shades = usePlayerShades();
  const { width } = useWindowDimensions();
  return (
    <Animated.View entering={enter.fade()} className="items-center">
      <View className="flex-row items-end">
        <View className="mr-1 mb-1 -rotate-12">
          <Dice value={5} size={28} />
        </View>
        <PawnIcon color="red" shades={shades} width={36} />
        <View className="-mx-1 z-10">
          <PawnIcon color="blue" shades={shades} width={48} />
        </View>
        <PawnIcon color="yellow" shades={shades} width={40} />
        <PawnIcon color="green" shades={shades} width={32} />
      </View>
      <View className="mt-6">
        <Ribbon
          title="Create or Join Room"
          width={Math.min(width - 24, 360)}
          variant="fancy"
          delayMs={100}
          calm
        />
      </View>
      <AppText
        variant="bodyStrong"
        tone="default"
        align="center"
        className="mt-1"
      >
        Play with your friends in a private room!
      </AppText>
    </Animated.View>
  );
}

const ART_STAGE = 118;

/** A full-width room card: artwork on the left, title, blurb and controls on the right. */
function RoomCard({
  face,
  art,
  title,
  titleTone = "heading",
  description,
  index,
  children,
}: {
  face: string;
  titleTone?: "heading" | "gold";
  art: ReactNode;
  title: string;
  description: string;
  index: number;
  children: ReactNode;
}) {
  return (
    <Animated.View
      entering={enter.fadeUp(index + 1)}
      className={cn(
        "flex-row overflow-hidden rounded-card border-2 border-gold-light shadow-glow-gold",
        face,
      )}
    >
      <View
        pointerEvents="none"
        className="absolute inset-[3px] rounded-card-inner border border-gold-faint"
      />
      <View
        pointerEvents="none"
        className="absolute inset-x-0 top-0 h-1/3 bg-gradient-gloss opacity-25"
      />
      <View className="w-[34%] items-center justify-center">
        <Sparkles width={ART_STAGE} height={ART_STAGE} />
        {art}
      </View>
      <View className="my-4 w-px bg-gold-line" />
      <View className="flex-1 gap-1 py-3 pr-3 pl-3">
        <AppText
          variant="pageTitle"
          tone={titleTone}
          numberOfLines={1}
          adjustsFontSizeToFit
          raised
        >
          {title}
        </AppText>
        <AppText variant="caption" tone="default" className="mb-1">
          {description}
        </AppText>
        <View className="gap-2">{children}</View>
      </View>
    </Animated.View>
  );
}

function JoinControls() {
  const muted = useThemeColor("--color-text-muted");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const normalized = normalizeRoomCode(code);
    if (normalized.length !== CODE_LENGTH) {
      setError(`Room codes have ${CODE_LENGTH} characters.`);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const room = await joinRoom(normalized);
      router.push({
        pathname: "/play/room/[roomId]",
        params: { roomId: room.id },
      });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not join the room. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <View className="h-10 flex-row items-center gap-2 rounded-full border border-royal-light bg-night-deep px-3">
        <AppText variant="title" tone="heading">
          #
        </AppText>
        <TextInput
          accessibilityLabel="Room code"
          placeholder="Enter Room Code"
          placeholderTextColor={muted}
          value={code}
          onChangeText={(text) => setCode(normalizeRoomCode(text))}
          maxLength={CODE_LENGTH}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
          className="h-full flex-1 py-0 font-sans-bold text-caption text-text web:outline-none"
        />
      </View>
      {error && <FormMessage message={error} />}
      <View className="flex-row">
        <ModePill
          label={busy ? "Joining…" : "Join Room"}
          icon={LogIn}
          chevron={false}
          onPress={() => void (busy ? undefined : submit())}
        />
      </View>
    </>
  );
}

/** A thin beam of gold light that fades out at both ends. */
function GlowLine() {
  const [gold, pale] = useThemeColors(["--color-gold", "--color-gold-pale"]);
  return (
    <View className="h-1.5 flex-1">
      <Svg
        width="100%"
        height={6}
        viewBox="0 0 100 6"
        preserveAspectRatio="none"
      >
        <Defs>
          <SvgLinearGradient id="glow-line" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={gold} stopOpacity={0} />
            <Stop offset="0.5" stopColor={pale} stopOpacity={1} />
            <Stop offset="1" stopColor={gold} stopOpacity={0} />
          </SvgLinearGradient>
        </Defs>
        <Rect
          x={0}
          y={1.5}
          width={100}
          height={3}
          rx={1.5}
          fill="url(#glow-line)"
        />
      </Svg>
    </View>
  );
}

/** Shared gold gradient and soft halo for the feature pictures. */
function FeatureDefs({ id }: { id: string }) {
  const [pale, light, gold, dark, glow] = useThemeColors([
    "--color-gold-pale",
    "--color-gold-light",
    "--color-gold",
    "--color-gold-dark",
    "--color-gold-glow",
  ]);
  return (
    <Defs>
      <SvgLinearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={pale} />
        <Stop offset="0.4" stopColor={light} />
        <Stop offset="0.75" stopColor={gold} />
        <Stop offset="1" stopColor={dark} />
      </SvgLinearGradient>
      <RadialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
        <Stop offset="0" stopColor={glow} stopOpacity={0.9} />
        <Stop offset="1" stopColor={glow} stopOpacity={0} />
      </RadialGradient>
    </Defs>
  );
}

function PlayersArt() {
  const deep = useThemeColor("--color-gold-deep");
  const person = (x: number, y: number, scale: number) => (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Circle
        cx={0}
        cy={-9}
        r={6.5}
        fill="url(#players-gold)"
        stroke={deep}
        strokeWidth={0.8}
      />
      <Path
        d="M-11 11 Q-11 -1 0 -1 Q11 -1 11 11 Z"
        fill="url(#players-gold)"
        stroke={deep}
        strokeWidth={0.8}
      />
    </G>
  );
  return (
    <Svg width={48} height={40} viewBox="0 0 60 50">
      <FeatureDefs id="players" />
      <Ellipse cx={30} cy={26} rx={30} ry={24} fill="url(#players-halo)" />
      {person(14, 30, 0.95)}
      {person(46, 30, 0.95)}
      {person(30, 34, 1.2)}
    </Svg>
  );
}

function LockArt() {
  const [deep, dark] = useThemeColors([
    "--color-gold-deep",
    "--color-gold-dark",
  ]);
  return (
    <Svg width={40} height={40} viewBox="0 0 50 50">
      <FeatureDefs id="lock" />
      <Ellipse cx={25} cy={28} rx={25} ry={22} fill="url(#lock-halo)" />
      <Path
        d="M15 22 V16 Q15 6 25 6 Q35 6 35 16 V22"
        stroke={dark}
        strokeWidth={6}
        fill="none"
        strokeLinecap="round"
      />
      <Path
        d="M15 22 V16 Q15 6 25 6 Q35 6 35 16 V22"
        stroke="url(#lock-gold)"
        strokeWidth={3.5}
        fill="none"
        strokeLinecap="round"
      />
      <Rect
        x={9}
        y={21}
        width={32}
        height={25}
        rx={5}
        fill="url(#lock-gold)"
        stroke={deep}
        strokeWidth={1}
      />
      <Circle cx={25} cy={31} r={3.4} fill={deep} />
      <Path d="M23.4 32 L22.6 39 H27.4 L26.6 32 Z" fill={deep} />
    </Svg>
  );
}

const FEATURES: readonly { art: ReactNode; label: string }[] = [
  { art: <PlayersArt />, label: "2 – 4 Players" },
  { art: <Dice value={5} size={32} />, label: "Classic Ludo" },
  { art: <LockArt />, label: "Private & Secure" },
];

function RoomFeatures() {
  return (
    <Animated.View entering={enter.fadeUp(3)} className="items-center">
      <View className="z-10 -mb-4 w-full flex-row items-center gap-2">
        <GlowLine />
        <View className="rounded-full border-2 border-gold-light bg-gradient-night px-5 py-1 shadow-glow-gold">
          <AppText variant="title" tone="heading" raised>
            Room Features
          </AppText>
        </View>
        <GlowLine />
      </View>
      <View className="w-full flex-row rounded-card border-2 border-gold-line bg-gradient-glass px-1 pt-7 pb-4 shadow-glow-gold">
        <View
          pointerEvents="none"
          className="absolute inset-[3px] rounded-card-inner border border-gold-faint"
        />
        {FEATURES.map(({ art, label }, index) => (
          <View
            key={label}
            className={cn(
              "flex-1 items-center justify-end gap-2",
              index > 0 && "border-l border-gold-line",
            )}
          >
            <View className="h-11 items-center justify-center">{art}</View>
            <AppText
              variant="label"
              tone="heading"
              align="center"
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {label}
            </AppText>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

export default function WithFriendsScreen() {
  return (
    <Screen bannerTop={0.08} scroll contentClassName="gap-4 px-4 pt-2 pb-6">
      <BackButton />
      <View className="-mt-8">
        <Header />
      </View>
      <View className="gap-4">
        <RoomCard
          index={0}
          face="bg-gradient-mode-classic"
          art={<CreateRoomArt />}
          title="Create Room"
          titleTone="gold"
          description="Create a new room and invite your friends to play."
        >
          <View className="flex-row">
            <ModePill
              label="Create Room"
              icon={PlusCircle}
              chevron={false}
              onPress={() => router.push("/play/create-room")}
            />
          </View>
        </RoomCard>
        <RoomCard
          index={1}
          face="bg-gradient-mode-pass"
          art={<JoinRoomArt />}
          title="Join Room"
          description="Enter a room code to join your friend's game."
        >
          <JoinControls />
        </RoomCard>
      </View>
      <RoomFeatures />
      <YourRooms />
    </Screen>
  );
}
