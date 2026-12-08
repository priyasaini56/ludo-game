import { useWindowDimensions } from 'react-native';

/** Below this height, fixed-height screens tighten spacing so nothing needs to scroll. */
const COMPACT_HEIGHT = 780;

export function useIsSmallScreen(): boolean {
  const { height } = useWindowDimensions();
  return height < COMPACT_HEIGHT;
}
