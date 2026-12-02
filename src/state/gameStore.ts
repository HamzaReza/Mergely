import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { SavedGame } from '@/game/controller';

import { GAME_VERSION } from './migrations';
import { jsonStorage } from './storage';

interface GameStoreState {
  /** The in-progress Classic game, saved after each drop and on background. */
  saved: SavedGame | null;
  setSaved: (g: SavedGame | null) => void;
}

export const useGameStore = create<GameStoreState>()(
  persist(
    (set) => ({
      saved: null,
      setSaved: (saved) => set({ saved }),
    }),
    {
      name: 'mergely.game',
      version: GAME_VERSION,
      storage: jsonStorage,
      partialize: (s) => ({ saved: s.saved }),
      // An unreadable or older save is dropped rather than resumed wrongly.
      migrate: (persisted, version) =>
        version === GAME_VERSION ? (persisted as { saved: SavedGame | null }) : { saved: null },
    },
  ),
);
