import { useEffect, useRef } from 'react';

import { pushBackHandler } from '@/utils/backStack';

/**
 * While `active`, Back calls `onBack` (and nothing below it). Returns true from
 * the handler by default, so Back is consumed.
 */
export function useBackHandler(active: boolean, onBack: () => void): void {
  const ref = useRef(onBack);
  useEffect(() => {
    ref.current = onBack;
  });
  useEffect(() => {
    if (!active) return undefined;
    return pushBackHandler(() => {
      ref.current();
      return true;
    });
  }, [active]);
}
