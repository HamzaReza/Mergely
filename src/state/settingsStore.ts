import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { SETTINGS_VERSION, migrateSettings } from './migrations';
import { jsonStorage } from './storage';

export type ReducedMotionSetting = 'system' | 'on' | 'off';
export type QualitySetting = 'auto' | 'high' | 'low';

export interface SettingsState {
  sound: boolean;
  vibration: boolean;
  /** In-game reminders toggle (the system permission is separate). */
  notifications: boolean;
  colorBlind: boolean;
  reducedMotion: ReducedMotionSetting;
  quality: QualitySetting;
  language: 'system' | string;
  /** Set by the adaptive quality monitor when 'auto' measured a slow device. */
  autoQualityLow: boolean;
}

export const DEFAULT_SETTINGS: SettingsState = {
  sound: true,
  vibration: true,
  notifications: true,
  colorBlind: false,
  reducedMotion: 'system',
  quality: 'auto',
  language: 'system',
  autoQualityLow: false,
};

interface SettingsActions {
  set: <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => void;
}

let settingListener: ((key: string, value: string) => void) | null = null;
/** Analytics hook for setting changes (set by the analytics service). */
export function onSettingChanged(l: (key: string, value: string) => void): void {
  settingListener = l;
}

export const useSettings = create<SettingsState & SettingsActions>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) => {
        set({ [key]: value } as Partial<SettingsState>);
        settingListener?.(String(key), String(value));
      },
    }),
    {
      name: 'mergely.settings',
      version: SETTINGS_VERSION,
      storage: jsonStorage,
      partialize: ({ set: _set, ...state }) => state,
      migrate: (persisted, version) => migrateSettings(persisted, version, DEFAULT_SETTINGS),
    },
  ),
);

/** Effective low-quality mode: manual Low, or Auto after the monitor tripped. */
export function isLowQuality(s: Pick<SettingsState, 'quality' | 'autoQualityLow'>): boolean {
  return s.quality === 'low' || (s.quality === 'auto' && s.autoQualityLow);
}
