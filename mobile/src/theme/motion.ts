import { Easing, FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';

/** Motion tokens: every animation in the app pulls timing from here. */
export const duration = {
  instant: 90,
  fast: 180,
  base: 260,
  slow: 420,
  shimmer: 1100,
  shimmerPause: 1900,
  float: 1800,
  diceRoll: 2600,
  /** One hop of a token walking cell by cell. */
  tokenStep: 150,
  ambient: 9000,
  splash: 3200,
} as const;

export const spring = {
  press: { damping: 14, stiffness: 340, mass: 0.6 },
  bouncy: { damping: 8, stiffness: 180, mass: 0.8 },
  gentle: { damping: 18, stiffness: 120, mass: 1 },
} as const;

export const easing = {
  standard: Easing.bezier(0.2, 0, 0, 1),
  inOut: Easing.inOut(Easing.sin),
  overshoot: Easing.out(Easing.back(1.6)),
  linear: Easing.linear,
} as const;

export const pressScale = {
  button: 0.95,
  subtle: 0.97,
} as const;

const STAGGER_MS = 80;

/** Entrance presets for Reanimated `entering`, staggered by index. */
export const enter = {
  fadeUp: (index = 0) =>
    FadeInDown.delay(index * STAGGER_MS)
      .springify()
      .damping(spring.gentle.damping)
      .stiffness(spring.gentle.stiffness),
  pop: (index = 0) =>
    ZoomIn.delay(index * STAGGER_MS)
      .springify()
      .damping(spring.bouncy.damping)
      .stiffness(spring.bouncy.stiffness),
  fade: (index = 0) => FadeIn.delay(index * STAGGER_MS).duration(duration.slow),
} as const;
