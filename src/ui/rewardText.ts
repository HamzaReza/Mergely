import type { TFunction } from 'i18next';

import type { Reward } from '@/config/economy';

/** "60 coins + 1 hammer" in the current language. */
export function rewardText(t: TFunction, r: Reward): string {
  const parts: string[] = [];
  if (r.coins) parts.push(t('rewards.coins', { count: r.coins }));
  if (r.hammers) parts.push(t('rewards.hammers', { count: r.hammers }));
  if (r.shakes) parts.push(t('rewards.shakes', { count: r.shakes }));
  if (r.rerolls) parts.push(t('rewards.rerolls', { count: r.rerolls }));
  return parts.join(' + ');
}
