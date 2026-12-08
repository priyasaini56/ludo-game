import { useEffect, useRef, useState } from 'react';

import { duration } from '@/theme/motion';

const TICK_MS = 50;

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

/** Drives the splash loading bar from 0 to 1, then calls onComplete once. */
export function useSplashProgress(onComplete: () => void): number {
  const [progress, setProgress] = useState(0);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const startedAt = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.min(1, (Date.now() - startedAt) / duration.splash);
      setProgress(easeOutCubic(elapsed));
      if (elapsed >= 1) {
        clearInterval(timer);
        onCompleteRef.current();
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, []);

  return progress;
}
