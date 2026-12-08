import { View } from 'react-native';

import type { DiceValue } from '@/types/game';
import { cn } from '@/utils/class-names';

type GridIndex = 0 | 1 | 2;
type PipPosition = readonly [column: GridIndex, row: GridIndex];

const PIP_LAYOUTS: Record<DiceValue, readonly PipPosition[]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};

export interface DiceProps {
  value: DiceValue;
  size?: number;
  className?: string;
}

/** Glossy 3D die face; purely visual, so the game screen drives its value and motion. */
export function Dice({ value, size = 64, className }: DiceProps) {
  const radius = size * 0.24;
  const depth = size * 0.08;
  const pipSize = size * 0.17;
  const inset = size * 0.2;
  const step = (size - inset * 2 - pipSize) / 2;

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`Dice showing ${value}`}
      className={cn('shadow-soft', className)}
      style={{ width: size, height: size + depth }}>
      <View
        className="absolute inset-x-0 bottom-0 bg-dice-side"
        style={{ height: size, borderRadius: radius }}
      />
      <View
        className="overflow-hidden bg-gradient-dice"
        style={{ width: size, height: size, borderRadius: radius }}>
        <View
          className="absolute inset-x-0 top-0 bg-gradient-gloss"
          style={{ height: size * 0.45 }}
        />
        {PIP_LAYOUTS[value].map(([column, row]) => (
          <View
            key={`${column}-${row}`}
            className="absolute rounded-full bg-dice-pip"
            style={{
              width: pipSize,
              height: pipSize,
              left: inset + column * step,
              top: inset + row * step,
            }}
          />
        ))}
      </View>
    </View>
  );
}
