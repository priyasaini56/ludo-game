import { router } from 'expo-router';
import { CalendarDays, ChevronLeft, ChevronRight, CircleX, Crown, Gamepad2, Handshake, History, LogOut, Trophy, Users, type LucideIcon } from 'lucide-react-native';
import { useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { PawnIcon, usePlayerShades } from '@/components/game/ludo-board';
import { RewardArt } from '@/components/game/ludo-victory-screen';
import { EmptyState, formatDateTime, LoadGate, PillTabs, PlayerPage, type PillOption } from '@/components/player/player-ui';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { useThemeColor, useThemeColors } from '@/hooks/use-theme-color';
import {
  fetchHistory,
  fetchMyRecord,
  formatCount,
  HISTORY_PAGE_SIZE,
  useLoadable,
  winRate,
  type HistoryFilter,
  type MatchMode,
  type MatchOutcome,
  type MatchResult,
  type PlayerRecord,
} from '@/services/player-service';
import { enter, pressScale } from '@/theme/motion';
import type { PlayerColor } from '@/types/game';
import { cn } from '@/utils/class-names';

const MODE_TITLES: Record<MatchMode, string> = {
  pass_and_play: 'Pass & Play',
  with_ai: 'With AI',
  with_friends: 'With Friends',
};

/** The pawns standing on each match's mini board, so the modes are easy to tell apart at a glance. */
const MODE_PAWNS: Record<MatchMode, readonly PlayerColor[]> = {
  pass_and_play: ['red', 'yellow'],
  with_ai: ['green', 'blue', 'yellow'],
  with_friends: ['red', 'green', 'blue'],
};

const OUTCOME_BADGE: Record<MatchOutcome, { label: string; className: string; icon: LucideIcon }> = {
  won: { label: 'Won', className: 'border-success bg-emerald', icon: Trophy },
  lost: { label: 'Lost', className: 'border-error bg-burgundy', icon: CircleX },
  played: { label: 'Played', className: 'border-text-muted bg-pillar', icon: Handshake },
  left: { label: 'Left', className: 'border-bronze-light bg-bronze-dark', icon: LogOut },
};

// ---------------------------------------------------------------------------------------------------------
// Summary card
// ---------------------------------------------------------------------------------------------------------

const RING_SIZE = 62;
const RING_STROKE = 6;

/** Green ring filled to the win rate, with the percentage in the middle. */
function WinRateRing({ rate }: { rate: number }) {
  const [track, fill] = useThemeColors(['--color-track', '--color-success']);
  const radius = (RING_SIZE - RING_STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const percent = Math.round(rate * 100);
  return (
    <View accessible accessibilityLabel={`Win rate ${percent} percent`} className="items-center justify-center" style={{ width: RING_SIZE, height: RING_SIZE }}>
      <Svg width={RING_SIZE} height={RING_SIZE} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={radius} stroke={track} strokeWidth={RING_STROKE} fill="none" />
        {rate > 0 && (
          <Circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={radius}
            stroke={fill}
            strokeWidth={RING_STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${circumference * rate} ${circumference}`}
          />
        )}
      </Svg>
      <AppText variant="title" tone="heading">
        {percent}%
      </AppText>
      <AppText variant="micro" tone="muted" className="-mt-1">
        Win Rate
      </AppText>
    </View>
  );
}

function SummaryItem({ icon: Icon, value, label, color, divider = true }: {
  icon: LucideIcon;
  value: number;
  label: string;
  color: string;
  divider?: boolean;
}) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} className={cn('flex-1 items-center gap-0.5', divider && 'border-r border-gold-faint')}>
      <Icon size={24} color={color} fill={color} fillOpacity={0.3} strokeWidth={2} />
      <AppText variant="h3" tone="heading">
        {formatCount(value)}
      </AppText>
      <AppText variant="micro" tone="soft" numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </AppText>
    </View>
  );
}

function SummaryCard({ record }: { record: PlayerRecord }) {
  const [gold, success, error, bronze] = useThemeColors(['--color-gold-light', '--color-success', '--color-error', '--color-bronze-light']);
  return (
    <Animated.View entering={enter.fadeUp(0)} className="flex-row items-center rounded-card border border-gold-line bg-gradient-glass px-1.5 py-3 shadow-card">
      <SummaryItem icon={Trophy} value={record.matches} label="Total Games" color={gold} />
      <SummaryItem icon={Crown} value={record.wins} label="Wins" color={success} />
      <SummaryItem icon={CircleX} value={record.losses} label="Losses" color={error} />
      <SummaryItem icon={LogOut} value={record.exits} label="Left" color={bronze} />
      <View className="items-center pl-1.5">
        <WinRateRing rate={winRate(record)} />
      </View>
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Match cards
// ---------------------------------------------------------------------------------------------------------

/** A tiny Ludo board (four coloured yards around the cross) with the mode's pawns standing on it. */
function MiniBoard({ mode, won }: { mode: MatchMode; won: boolean }) {
  const shades = usePlayerShades();
  const [path, gold] = useThemeColors(['--color-board-path', '--color-gold-light']);
  const yard = 26;
  return (
    <View className="h-17 w-17 overflow-hidden rounded-input border border-gold-line">
      <Svg width="100%" height="100%" viewBox="0 0 64 64">
        <Rect width={64} height={64} fill={path} />
        <Rect width={yard} height={yard} fill={shades.red[1]} />
        <Rect x={64 - yard} width={yard} height={yard} fill={shades.green[1]} />
        <Rect y={64 - yard} width={yard} height={yard} fill={shades.blue[1]} />
        <Rect x={64 - yard} y={64 - yard} width={yard} height={yard} fill={shades.yellow[1]} />
        <Path d="M26 26 L32 32 L26 38 Z" fill={shades.red[1]} />
        <Path d="M26 26 L32 32 L38 26 Z" fill={shades.green[1]} />
        <Path d="M38 26 L32 32 L38 38 Z" fill={shades.yellow[1]} />
        <Path d="M26 38 L32 32 L38 38 Z" fill={shades.blue[1]} />
        {[7, 45].map((x) => [7, 45].map((y) => <Rect key={`${x}-${y}`} x={x} y={y} width={12} height={12} rx={3} fill={path} opacity={0.9} />))}
      </Svg>
      <View className="absolute inset-x-0 bottom-1 flex-row items-end justify-center">
        {MODE_PAWNS[mode].map((color, index) => (
          <View key={color} style={{ marginLeft: index === 0 ? 0 : -5 }}>
            <PawnIcon color={color} shades={shades} width={18} />
          </View>
        ))}
      </View>
      {won && (
        <View className="absolute top-0.5 right-0.5 h-5 w-5 items-center justify-center rounded-full border border-gold-pale bg-gold-deep">
          <Crown size={11} color={gold} fill={gold} />
        </View>
      )}
    </View>
  );
}

function OutcomeBadge({ outcome }: { outcome: MatchOutcome }) {
  const text = useThemeColor('--color-text');
  const { label, className, icon: Icon } = OUTCOME_BADGE[outcome];
  return (
    <View className={cn('flex-row items-center gap-1 rounded-full border px-2.5 py-0.5', className)}>
      <Icon size={12} color={text} strokeWidth={2.6} />
      <AppText variant="tiny">{label}</AppText>
    </View>
  );
}

function Earned({ kind, amount }: { kind: 'coin' | 'gems'; amount: number }) {
  return (
    <View className="flex-row items-center gap-1">
      <RewardArt kind={kind} size={15} />
      <AppText variant="caption" tone="heading">
        +{formatCount(amount)}
      </AppText>
    </View>
  );
}

function MatchCard({ result, index }: { result: MatchResult; index: number }) {
  const [muted, gold] = useThemeColors(['--color-text-muted', '--color-gold-light']);
  const won = result.outcome === 'won';
  const earned = result.coins > 0 || result.gems > 0;
  return (
    <Animated.View
      entering={enter.fadeUp(Math.min(index, 6))}
      accessible
      accessibilityLabel={`${MODE_TITLES[result.mode]}, ${OUTCOME_BADGE[result.outcome].label}, ${formatDateTime(result.playedAt)}`}
      className={cn(
        'flex-row items-center gap-3 rounded-card border bg-gradient-glass p-2.5',
        won ? 'border-gold-light shadow-glow-gold' : 'border-gold-line',
      )}>
      <MiniBoard mode={result.mode} won={won} />

      <View className="flex-1 gap-0.5">
        <AppText variant="bodyLarge" tone="heading" numberOfLines={1}>
          {MODE_TITLES[result.mode]}
        </AppText>
        <View className="flex-row items-center gap-1">
          <Users size={13} color={gold} strokeWidth={2.4} />
          <AppText variant="micro" tone="soft" numberOfLines={1} className="flex-1">
            {result.playerCount} Players · {result.detail}
          </AppText>
        </View>
        <View className="flex-row items-center gap-1">
          <CalendarDays size={13} color={muted} strokeWidth={2.4} />
          <AppText variant="micro" tone="muted" numberOfLines={1}>
            {formatDateTime(result.playedAt)}
          </AppText>
        </View>
      </View>

      <View className="items-end gap-1.5">
        <OutcomeBadge outcome={result.outcome} />
        {earned ? (
          <View className="flex-row items-center gap-2">
            {result.coins > 0 && <Earned kind="coin" amount={result.coins} />}
            {result.gems > 0 && <Earned kind="gems" amount={result.gems} />}
          </View>
        ) : (
          <AppText variant="micro" tone="muted" numberOfLines={1}>
            {result.outcome === 'left' ? 'Left before the end' : `${result.winnerName} won`}
          </AppText>
        )}
      </View>
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Page numbers
// ---------------------------------------------------------------------------------------------------------

/** 1-based page numbers to show, with null for a "…" gap: always the first, last and the pages beside the current one. */
function pageItems(current: number, count: number): (number | null)[] {
  const wanted = new Set([1, count, current - 1, current, current + 1].filter((page) => page >= 1 && page <= count));
  const sorted = [...wanted].sort((a, b) => a - b);
  return sorted.flatMap((page, index) => (index > 0 && page - sorted[index - 1] > 1 ? [null, page] : [page]));
}

function PagerButton({ children, onPress, selected = false, disabled = false, label }: {
  children: ReactNode;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  label: string;
}) {
  return (
    <BouncyPressable
      onPress={onPress}
      disabled={disabled}
      scaleTo={pressScale.subtle}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      className={cn(
        'h-9 min-w-9 items-center justify-center rounded-sm border px-2',
        selected ? 'border-gold-pale bg-gradient-gold shadow-glow-gold' : 'border-gold-line bg-glass',
        disabled && 'opacity-40',
      )}>
      {children}
    </BouncyPressable>
  );
}

function Pager({ page, count, onChange }: { page: number; count: number; onChange: (page: number) => void }) {
  const gold = useThemeColor('--color-gold-light');
  const current = page + 1;
  return (
    <View className="flex-row items-center justify-center gap-1.5 pt-1">
      <PagerButton label="Previous page" disabled={page === 0} onPress={() => onChange(page - 1)}>
        <ChevronLeft size={18} color={gold} strokeWidth={2.6} />
      </PagerButton>
      {pageItems(current, count).map((item, index) =>
        item === null ? (
          <AppText key={`gap-${index}`} variant="title" tone="muted">
            …
          </AppText>
        ) : (
          <PagerButton key={item} label={`Page ${item}`} selected={item === current} onPress={() => onChange(item - 1)}>
            <AppText variant="title" tone={item === current ? 'onGold' : 'default'}>
              {item}
            </AppText>
          </PagerButton>
        ),
      )}
      <PagerButton label="Next page" disabled={current >= count} onPress={() => onChange(page + 1)}>
        <ChevronRight size={18} color={gold} strokeWidth={2.6} />
      </PagerButton>
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------------------------------------

const EMPTY_TEXT: Record<HistoryFilter, { title: string; message: string }> = {
  all: { title: 'No games yet', message: 'Finish a match and it will show up here with your rewards.' },
  won: { title: 'No wins yet', message: 'Your victories will show up here. Go get the first one!' },
  lost: { title: 'No losses', message: 'Not a single defeat so far. Keep it that way!' },
  played: { title: 'No Pass & Play games', message: 'Games played together on this phone show up here.' },
  left: { title: 'No games left early', message: 'You have finished every game you started. Nice!' },
};

/** One page of one filter's games. Keyed by both, so each page loads (and animates in) fresh. */
function HistoryPageView({ filter, page, onPage }: { filter: HistoryFilter; page: number; onPage: (page: number) => void }) {
  const load = useCallback(() => fetchHistory(filter, page), [filter, page]);
  const state = useLoadable(load);
  return (
    <LoadGate state={state}>
      {({ results, total }) =>
        results.length === 0 ? (
          <EmptyState
            icon={History}
            title={EMPTY_TEXT[filter].title}
            message={EMPTY_TEXT[filter].message}
            action={filter === 'all' ? { label: 'Play Now', onPress: () => router.push('/play/game-modes') } : undefined}
          />
        ) : (
          <View className="gap-2.5">
            {results.map((result, index) => (
              <MatchCard key={result.id} result={result} index={index} />
            ))}
            {total > HISTORY_PAGE_SIZE && <Pager page={page} count={Math.ceil(total / HISTORY_PAGE_SIZE)} onChange={onPage} />}
          </View>
        )
      }
    </LoadGate>
  );
}

/** Every finished game with its result and rewards, plus the player's overall record. */
export default function GameHistoryScreen() {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [page, setPage] = useState(0);
  const record = useLoadable(fetchMyRecord);
  const [gold, error, bronze] = useThemeColors(['--color-gold-light', '--color-error', '--color-bronze-light']);

  const filters: readonly PillOption<HistoryFilter>[] = [
    { value: 'all', label: 'All Games' },
    { value: 'won', label: 'Wins', icon: Trophy, iconColor: gold },
    { value: 'lost', label: 'Losses', icon: CircleX, iconColor: error },
    { value: 'left', label: 'Left', icon: LogOut, iconColor: bronze },
  ];
  const changeFilter = (next: HistoryFilter) => {
    setFilter(next);
    setPage(0);
  };

  return (
    <PlayerPage title="Game History" tab="games" logo titleIcon={Gamepad2} subtitle="View your past games and results">
      <LoadGate state={record}>{(data) => <SummaryCard record={data} />}</LoadGate>
      <PillTabs options={filters} value={filter} onChange={changeFilter} separated />
      <HistoryPageView key={`${filter}-${page}`} filter={filter} page={page} onPage={setPage} />
    </PlayerPage>
  );
}
