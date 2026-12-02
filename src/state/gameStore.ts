import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { SavedGame } from '@/game/controller';

import { GAME_VERSION } from './migrations';
import { jsonStorage } from './storage';

export interface PendingDaily {
  replay: { v: 1; dateKey: string; seed: number; drops: [number, number][]; endStep: number };
  score: number;
  tier: number;
  localDate: string;
}

interface GameStoreState {
  /** The in-progress Classic game, saved after each drop and on background. */
  saved: SavedGame | null;
  setSaved: (g: SavedGame | null) => void;
  /** A scored daily not yet accepted by the server (offline); retried later. */
  pendingDaily: PendingDaily | null;
  setPendingDaily: (p: PendingDaily | null) => void;
}

export const useGameStore = create<GameStoreState>()(
  persist(
    (set) => ({
      saved: null,
      setSaved: (saved) => set({ saved }),
      pendingDaily: null,
      setPendingDaily: (pendingDaily) => set({ pendingDaily }),
    }),
    {
      name: 'mergely.game',
      version: GAME_VERSION,
      storage: jsonStorage,
      partialize: (s) => ({ saved: s.saved, pendingDaily: s.pendingDaily }),
      // An unreadable or older save is dropped rather than resumed wrongly.
      migrate: (persisted, version) =>
        version === GAME_VERSION
          ? (persisted as { saved: SavedGame | null; pendingDaily: PendingDaily | null })
          : { saved: null, pendingDaily: null },
    },
  ),
);
