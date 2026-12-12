import { router, useLocalSearchParams } from 'expo-router';
import { Bot, KeyRound, LogIn, Play, PlusCircle, Smartphone, Users, Wifi, X, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText, TextPath } from 'react-native-svg';

import { GlossyPawn } from '@/components/game/board-stage';
import { Dice } from '@/components/game/dice';
import {
  DifficultyChoice,
  FieldLabel,
  RobotMascotArt,
  StagePanel,
  StageSetupLayout,
  type DifficultyOption,
} from '@/components/play/play-setup-ui';
import { LudoQuestLogo } from '@/components/common/ludo-quest-logo';
import { ColorTiles, SectionPill, togglePick } from '@/components/play/room-ui';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import type { BotDifficulty, PlayerSetup } from '@/game/ludo-rules';
import { encodeLocalMatch } from '@/hooks/use-local-ludo-game';
import { useThemeColors } from '@/hooks/use-theme-color';
import { getCachedUser } from '@/services/auth-service';
import { CODE_LENGTH, joinRoom, normalizeRoomCode, remainingColors } from '@/services/room-service';
import { SERIF_TITLE_FONT_FAMILY } from '@/theme/fonts';
import { enter, pressScale } from '@/theme/motion';
import type { PlayerColor } from '@/types/game';
import { cn } from '@/utils/class-names';

const DIFFICULTIES: readonly DifficultyOption<BotDifficulty>[] = [
  { value: 'easy', label: 'Easy', stars: 1, tone: 'green' },
  { value: 'medium', label: 'Medium', stars: 2, tone: 'gold' },
  { value: 'hard', label: 'Hard', stars: 3, tone: 'red' },
];

/** You play the two colours picked here; the other player (or the AI, at `difficulty`) plays the remaining two. */
function startMatch(mine: readonly PlayerColor[], vsAi: boolean, difficulty: BotDifficulty) {
  const me = vsAi ? (getCachedUser()?.name ?? 'You') : 'Player 1';
  const other = vsAi ? 'AI' : 'Player 2';
  const players: PlayerSetup[] = [
    ...mine.map((color) => ({ color, name: me, kind: 'human' as const, team: 0 })),
    ...remainingColors(mine).map((color) => ({ color, name: other, kind: vsAi ? ('bot' as const) : ('human' as const), team: 1 })),
  ];
  router.push({ pathname: '/game/local', params: { match: encodeLocalMatch({ players, difficulty }) } });
}

/** The crest is drawn in a 360×170 box and scaled to the screen. */
const CREST_W = 360;
const CREST_H = 170;

/** Where the pawns stand: centre x, foot y (on the ribbon's top edge) and height. */
const CREST_PAWNS: readonly { color: PlayerColor; x: number; foot: number; size: number }[] = [
  { color: 'red', x: 54, foot: 120, size: 62 },
  { color: 'blue', x: 98, foot: 106, size: 66 },
  { color: 'yellow', x: 262, foot: 106, size: 66 },
  { color: 'green', x: 306, foot: 120, size: 62 },
];

const CREST_SPARKLES = [
  [34, 44, 10],
  [326, 56, 9],
  [110, 26, 7],
  [252, 22, 8],
  [146, 12, 5],
  [218, 10, 5],
] as const;

/** A four-point star centred on (x, y). */
const sparkle = (x: number, y: number, size: number) => {
  const r = size / 2;
  const w = r * 0.28;
  return `M${x} ${y - r} L${x + w} ${y - w} L${x + r} ${y} L${x + w} ${y + w} L${x} ${y + r} L${x - w} ${y + w} L${x - r} ${y} L${x - w} ${y - w} Z`;
};

/**
 * The header: a glowing gold arch with two dice at its peak, red & blue pawns on the left, yellow &
 * green on the right, and the title on an arched purple ribbon trimmed in gold.
 */
function MultiColorCrest({ title }: { title: string }) {
  const { width } = useWindowDimensions();
  const crestWidth = Math.min(width - 32, 380);
  const s = crestWidth / CREST_W;
  const [pale, light, gold, deep, bandLight, band, bandDark, ink] = useThemeColors([
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-deep',
    '--color-player-red',
    '--color-burgundy',
    '--color-burgundy-dark',
    '--color-text-on-gold',
  ]);
  const box = { width: crestWidth, height: CREST_H * s };
  const view = `0 0 ${CREST_W} ${CREST_H}`;
  return (
    <View style={box} accessibilityRole="header" accessibilityLabel={title}>
      {/* Behind everything: the glow, the gold arch and the sparkles. */}
      <Svg {...box} viewBox={view} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="crest-glow" cx="50%" cy="55%" r="50%">
            <Stop offset="0" stopColor={pale} stopOpacity={0.55} />
            <Stop offset="0.5" stopColor={light} stopOpacity={0.18} />
            <Stop offset="1" stopColor={gold} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="crest-peak" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={pale} stopOpacity={0.85} />
            <Stop offset="1" stopColor={light} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={180} cy={96} rx={170} ry={92} fill="url(#crest-glow)" />
        <Path d="M118 97 A62 50 0 0 1 242 97" stroke={pale} strokeWidth={8} fill="none" opacity={0.25} />
        <Path d="M118 97 A62 50 0 0 1 242 97" stroke={light} strokeWidth={2.4} fill="none" />
        <Ellipse cx={180} cy={72} rx={56} ry={30} fill="url(#crest-peak)" />
        {CREST_SPARKLES.map(([x, y, size]) => (
          <Path key={`${x}-${y}`} d={sparkle(x, y, size)} fill={pale} />
        ))}
      </Svg>

      <View className="absolute flex-row items-end" style={{ left: 147 * s, top: 56 * s }}>
        <View className="-rotate-12">
          <Dice value={5} size={32 * s} />
        </View>
        <View className="rotate-12" style={{ marginLeft: -4 * s }}>
          <Dice value={6} size={32 * s} />
        </View>
      </View>

      {CREST_PAWNS.map(({ color, x, foot, size }) => (
        <View key={color} className="absolute" style={{ left: (x - (size * 22) / 62) * s, top: (foot - size) * s }}>
          <GlossyPawn color={color} size={size * s} />
        </View>
      ))}

      {/* In front: the arched ribbon and its title. */}
      <Svg {...box} viewBox={view} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="crest-band" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={bandLight} />
            <Stop offset="0.45" stopColor={band} />
            <Stop offset="1" stopColor={bandDark} />
          </LinearGradient>
          <LinearGradient id="crest-tail" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={band} />
            <Stop offset="1" stopColor={bandDark} />
          </LinearGradient>
          <LinearGradient id="crest-text" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={pale} />
            <Stop offset="0.55" stopColor={light} />
            <Stop offset="1" stopColor={gold} />
          </LinearGradient>
          <Path id="crest-line" d="M36 148 Q180 92 324 148" />
        </Defs>
        <Path d="M4 128 H56 V166 H4 L20 147 Z" fill="url(#crest-tail)" stroke={gold} strokeWidth={2} strokeLinejoin="round" />
        <Path d="M356 128 H304 V166 H356 L340 147 Z" fill="url(#crest-tail)" stroke={gold} strokeWidth={2} strokeLinejoin="round" />
        <Path d="M40 156 L56 166 V154 Z" fill={bandDark} />
        <Path d="M320 156 L304 166 V154 Z" fill={bandDark} />
        <Path d="M40 120 Q180 62 320 120 L320 158 Q180 100 40 158 Z" fill="url(#crest-band)" stroke={gold} strokeWidth={3.2} strokeLinejoin="round" />
        <Path d="M46 125 Q180 69 314 125" stroke={pale} strokeWidth={1.2} fill="none" opacity={0.55} />
        <Path d="M46 152 Q180 95 314 152" stroke={deep} strokeWidth={1.2} fill="none" opacity={0.7} />
        {/* A dark copy a little lower gives the gold letters depth. */}
        <SvgText fontFamily={SERIF_TITLE_FONT_FAMILY} fontSize={29} fill={ink} textAnchor="middle" dy={2}>
          <TextPath href="#crest-line" startOffset="50%">
            {title}
          </TextPath>
        </SvgText>
        <SvgText fontFamily={SERIF_TITLE_FONT_FAMILY} fontSize={29} fill="url(#crest-text)" stroke={deep} strokeWidth={0.8} textAnchor="middle">
          <TextPath href="#crest-line" startOffset="50%">
            {title}
          </TextPath>
        </SvgText>
      </Svg>
    </View>
  );
}

/** The page header: the LudoQuest logo, the crest and an optional one-line subtitle. */
function CrestHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <Animated.View entering={enter.fade()} className="items-center">
      <LudoQuestLogo width={150} />
      <View className="-mt-5">
        <MultiColorCrest title={title} />
      </View>
      {subtitle && (
        <AppText variant="bodyStrong" tone="default" align="center" className="mt-1">
          {subtitle}
        </AppText>
      )}
    </Animated.View>
  );
}

/** A short mode card: small art, script title, two lines of text and a slim gold button, framed in the mode's colour. */
function ModeTile({ face, rim, art, title, description, action, actionIcon: ActionIcon, onPress, index }: {
  face: string;
  rim: string;
  art: ReactNode;
  title: string;
  description: string;
  action: string;
  actionIcon: LucideIcon;
  onPress: () => void;
  index: number;
}) {
  const ink = useThemeColors(['--color-text-on-gold'])[0];
  return (
    <Animated.View
      entering={enter.fadeUp(index)}
      className={cn('flex-1 items-center overflow-hidden rounded-card border-2 px-1 pt-1.5 pb-2 shadow-glow-gold', rim, face)}>
      <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/3 bg-gradient-gloss opacity-15" />
      <View className="h-10 items-center justify-center" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {art}
      </View>
      {/* Non-breaking spaces: Android otherwise wraps "Pass & Play" and hides the second line. */}
      <AppText
        variant="fancySmall"
        tone="heading"
        align="center"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        raised
        className="self-stretch px-0.5">
        {title.replace(/ /g, ' ')}
      </AppText>
      <AppText variant="micro" tone="default" align="center" numberOfLines={3} className="px-0.5">
        {description}
      </AppText>
      {/* Keeps the three buttons on one line whatever the description's length. */}
      <View className="min-h-1.5 flex-1" />
      <BouncyPressable
        onPress={onPress}
        scaleTo={pressScale.subtle}
        accessibilityRole="button"
        accessibilityLabel={action}
        className="h-7 flex-row items-center justify-center gap-1 self-stretch overflow-hidden rounded-input border border-gold-pale bg-gradient-gold mx-1 px-1.5">
        <View pointerEvents="none" className="absolute inset-x-3 top-0.5 h-2/5 rounded-full bg-gradient-gloss" />
        <ActionIcon size={14} color={ink} strokeWidth={2.6} />
        <AppText variant="label" tone="onGold" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} className="shrink">
          {action.replace(/ /g, ' ')}
        </AppText>
      </BouncyPressable>
    </Animated.View>
  );
}

/** A glossy blue globe with gold signal waves over it. */
function OnlineArt() {
  const [white, light, base, dark, gold, deep] = useThemeColors([
    '--color-white',
    '--color-player-blue-light',
    '--color-player-blue',
    '--color-player-blue-dark',
    '--color-gold-light',
    '--color-gold-deep',
  ]);
  const wave = (r: number) => `M${32 - r * 0.7} ${22 - r * 0.25} A${r} ${r} 0 0 1 ${32 + r * 0.7} ${22 - r * 0.25}`;
  return (
    <Svg width={44} height={44} viewBox="0 0 64 64">
      <Defs>
        <RadialGradient id="globe" cx="35%" cy="30%" r="75%">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.55" stopColor={base} />
          <Stop offset="1" stopColor={dark} />
        </RadialGradient>
      </Defs>
      <Circle cx={32} cy={38} r={22} fill="url(#globe)" stroke={white} strokeWidth={1.2} strokeOpacity={0.5} />
      <Ellipse cx={32} cy={38} rx={10} ry={22} fill="none" stroke={white} strokeWidth={1.4} opacity={0.6} />
      <Path d="M10 38 H54 M14 27 Q32 31 50 27 M14 49 Q32 45 50 49" stroke={white} strokeWidth={1.4} fill="none" opacity={0.6} />
      <Ellipse cx={24} cy={28} rx={7} ry={4} fill={white} opacity={0.35} transform="rotate(-30 24 28)" />
      {[14, 10, 6].map((r) => (
        <Path key={r} d={wave(r)} stroke={deep} strokeWidth={5} fill="none" strokeLinecap="round" />
      ))}
      {[14, 10, 6].map((r) => (
        <Path key={`g${r}`} d={wave(r)} stroke={gold} strokeWidth={3} fill="none" strokeLinecap="round" />
      ))}
      <Circle cx={32} cy={22} r={2.6} fill={gold} stroke={deep} strokeWidth={1} />
    </Svg>
  );
}

/** Two yellow pawns standing on a glowing purple phone. */
function PassArt() {
  const [light, base, dark, white] = useThemeColors(['--color-royal-light', '--color-royal', '--color-royal-dark', '--color-white']);
  return (
    <View className="h-10 w-16 items-center justify-end">
      <Svg width={64} height={22} viewBox="0 0 80 28" style={{ position: 'absolute', bottom: 0 }}>
        <Defs>
          <LinearGradient id="pass-phone" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={light} />
            <Stop offset="0.6" stopColor={base} />
            <Stop offset="1" stopColor={dark} />
          </LinearGradient>
        </Defs>
        <Path d="M14 6 H66 L76 22 H4 Z" fill="url(#pass-phone)" stroke={white} strokeWidth={1.2} strokeOpacity={0.6} strokeLinejoin="round" />
        <Rect x={4} y={22} width={72} height={4} rx={2} fill={dark} />
        <Path d="M20 9 H60" stroke={white} strokeWidth={1.2} opacity={0.4} />
      </Svg>
      <View className="mb-2.5 flex-row items-end">
        <View className="-mr-1.5">
          <GlossyPawn color="yellow" size={26} />
        </View>
        <GlossyPawn color="yellow" size={26} />
      </View>
    </View>
  );
}

function HowItWorks() {
  const gold = useThemeColors(['--color-gold-light'])[0];
  const column = (art: ReactNode, text: string) => (
    <View className="flex-1 items-center gap-1 px-1">
      <View className="h-8 items-center justify-center">{art}</View>
      <AppText variant="micro" tone="default" align="center">
        {text}
      </AppText>
    </View>
  );
  return (
    <Animated.View entering={enter.fadeUp(5)} className="flex-row items-stretch rounded-card border-2 border-gold-light bg-gradient-glass px-1 py-3 shadow-glow-gold">
      {column(<Users size={26} color={gold} fill={gold} strokeWidth={1.8} />, '2 Players\n(2 vs 2)')}
      <View className="w-px bg-gold-line" />
      {column(
        <View className="flex-row items-end">
          {(['red', 'blue', 'green', 'yellow'] as const).map((color) => (
            <View key={color} className="-mx-0.5">
              <GlossyPawn color={color} size={26} />
            </View>
          ))}
        </View>,
        'Each player controls 2 colors',
      )}
      <View className="w-px bg-gold-line" />
      {column(<Dice value={5} size={26} />, 'Same Ludo rules, more strategy!')}
    </Animated.View>
  );
}


/** Online: create a room (the host picks two colours there) or join one by code and get the other two. */
function OnlineSetup() {
  const [ink, gold] = useThemeColors(['--color-text-on-gold', '--color-gold-light']);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const join = async () => {
    const normalized = normalizeRoomCode(code);
    if (normalized.length !== CODE_LENGTH) {
      setError(`Room codes have ${CODE_LENGTH} characters.`);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const room = await joinRoom(normalized, { mode: 'multi' });
      router.replace({ pathname: '/play/room/[roomId]', params: { roomId: room.id } });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not join the room. Please try again.');
      setBusy(false);
    }
  };

  return (
    <>
      <StagePanel index={1}>
        <FieldLabel icon={PlusCircle} label="Create Room" hint="You choose your two colors" />
        <View className="px-6">
          <Button
            label="Create Room"
            icon={<PlusCircle size={22} color={ink} strokeWidth={2.5} />}
            onPress={() => router.push({ pathname: '/play/create-room', params: { mode: 'multi' } })}
          />
        </View>
      </StagePanel>
      <StagePanel index={2}>
        <FieldLabel icon={LogIn} label="Join Room" hint="You get the two colors left" />
        <TextField
          label="Room code"
          placeholder="Enter room code"
          icon={KeyRound}
          value={code}
          onChangeText={(text) => setCode(normalizeRoomCode(text))}
          maxLength={CODE_LENGTH}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={() => void join()}
        />
        {error && <FormMessage message={error} />}
        <View className="px-6">
          <Button
            label={busy ? 'Joining…' : 'Join Room'}
            variant="outline"
            icon={<LogIn size={20} color={gold} strokeWidth={2.4} />}
            onPress={() => void join()}
            loading={busy}
            disabled={busy}
          />
        </View>
      </StagePanel>
    </>
  );
}

/**
 * The pop-up that opens from Pass & Play or Play with AI: pick your two colours (and the AI's level),
 * then start. Tapping outside or ✕ closes it.
 */
function MatchSetupPopup({ vsAi, onClose }: { vsAi: boolean | null; onClose: () => void }) {
  const [gold, ink] = useThemeColors(['--color-gold-light', '--color-text-on-gold']);
  const [mine, setMine] = useState<PlayerColor[]>(['red', 'yellow']);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [error, setError] = useState<string | null>(null);
  const open = vsAi !== null;

  const start = () => {
    if (mine.length !== 2) {
      setError('Select exactly two colors to play.');
      return;
    }
    setError(null);
    onClose();
    startMatch(mine, vsAi === true, difficulty);
  };

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" className="flex-1 items-center justify-center bg-shadow px-4">
        {open && (
          // Swallows taps so only the dark area around the card closes it.
          <Animated.View
            entering={enter.pop(0)}
            onStartShouldSetResponder={() => true}
            className="w-full max-w-sm gap-3 rounded-card border-2 border-gold-light bg-gradient-glass px-3.5 pt-3 pb-4 shadow-glow-gold">
            <View pointerEvents="none" className="absolute inset-[3px] rounded-card-inner border border-gold-faint" />
            <AppText variant="fancy" tone="heading" align="center" raised>
              {vsAi ? 'Play with AI' : 'Pass & Play'}
            </AppText>
            <BouncyPressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              className="absolute top-2.5 right-2.5 h-8 w-8 items-center justify-center rounded-full border border-gold-light bg-night-deep">
              <X size={16} color={gold} strokeWidth={2.6} />
            </BouncyPressable>

            <SectionPill label="Choose Your Token Colors" />
            <AppText variant="caption" tone="default" align="center" className="-mt-1">
              {vsAi ? 'Select exactly two colors; the AI plays the other two' : 'Player 1 picks two colors; Player 2 plays the other two'}
            </AppText>
            <ColorTiles
              selected={mine}
              onToggle={(color) => {
                setMine((picked) => togglePick(picked, color, 2));
                setError(null);
              }}
              max={2}
              compact
            />

            {vsAi && (
              <>
                <SectionPill label="AI Difficulty" />
                <DifficultyChoice options={DIFFICULTIES} value={difficulty} onChange={setDifficulty} />
              </>
            )}
            {error && <FormMessage message={error} />}
            <View className="px-6 pt-1">
              <Button
                label="Start Game"
                icon={
                  <View className="h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: ink }}>
                    <Play size={12} color={gold} fill={gold} strokeWidth={2.5} />
                  </View>
                }
                onPress={start}
              />
            </View>
          </Animated.View>
        )}
      </Pressable>
    </Modal>
  );
}

/** Multi-Color Mode: pick a mode; Pass & Play and AI open the set-up pop-up, `?mode=online` opens Create / Join. */
export default function MultiColorScreen() {
  const online = useLocalSearchParams<{ mode?: string }>().mode === 'online';
  /** Which pop-up is open: true for AI, false for Pass & Play, null for none. */
  const [popup, setPopup] = useState<boolean | null>(null);

  if (online) {
    return (
      <StageSetupLayout
        table={false}
        header={
          <CrestHeader title="Play Online" subtitle="Challenge a friend, two colors each." />
        }>
        <OnlineSetup />
      </StageSetupLayout>
    );
  }

  return (
    <StageSetupLayout
      header={
        <CrestHeader title="Multi-Color Mode" />
      }>
      <SectionPill label="Choose Game Mode" />
      <View className="flex-row gap-2">
        <ModeTile
          index={1}
          face="bg-gradient-mode-classic"
          rim="border-player-blue-light"
          art={<OnlineArt />}
          title="Online"
          description={'Play with real players\n(2 vs 2)'}
          action="Play Online"
          actionIcon={Wifi}
          onPress={() => router.push({ pathname: '/play/multi-color', params: { mode: 'online' } })}
        />
        <ModeTile
          index={2}
          face="bg-gradient-mode-pass"
          rim="border-royal-light"
          art={<PassArt />}
          title="Pass & Play"
          description="Two players, each controls two colors on the same device."
          action="Play Now"
          actionIcon={Smartphone}
          onPress={() => setPopup(false)}
        />
        <ModeTile
          index={3}
          face="bg-gradient-mode-ai"
          rim="border-player-green-light"
          art={<RobotMascotArt width={58} dice={false} />}
          title="Play with AI"
          description={'Play against AI\n(2 vs 2)'}
          action="Play with AI"
          actionIcon={Bot}
          onPress={() => setPopup(true)}
        />
      </View>

      <SectionPill label="How it Works?" />
      <HowItWorks />
      <MatchSetupPopup vsAi={popup} onClose={() => setPopup(null)} />
    </StageSetupLayout>
  );
}
