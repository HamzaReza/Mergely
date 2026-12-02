import { useReducedMotion } from 'react-native-reanimated';

import { useSettings } from '@/state/settingsStore';

/** Effective reduced motion: the in-game setting, or the system one on 'system'. */
export function useReducedMotionSetting(): boolean {
  const system = useReducedMotion();
  const setting = useSettings((s) => s.reducedMotion);
  return setting === 'system' ? system : setting === 'on';
}
