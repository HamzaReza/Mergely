// Versioned migrations for persisted stores. Each store has its own version;
// migrate() brings any older persisted shape up to the current one. Pure, so
// it is unit-tested without AsyncStorage.

export const PROGRESS_VERSION = 1;
export const SETTINGS_VERSION = 1;
export const GAME_VERSION = 1;

type Persisted = Record<string, unknown>;

/** Fills fields missing from an older or partial save with current defaults. */
export function withDefaults<T extends object>(persisted: unknown, defaults: T): T {
  const src = (typeof persisted === 'object' && persisted !== null ? persisted : {}) as Persisted;
  const out = { ...defaults } as Record<string, unknown>;
  for (const key of Object.keys(defaults)) {
    if (key in src && src[key] !== undefined) out[key] = src[key];
  }
  return out as T;
}

export function migrateProgress<T extends object>(
  persisted: unknown,
  version: number,
  defaults: T,
): T {
  // v1 is the first schema; later versions add steps here, oldest first.
  void version;
  return withDefaults(persisted, defaults);
}

export function migrateSettings<T extends object>(
  persisted: unknown,
  version: number,
  defaults: T,
): T {
  void version;
  return withDefaults(persisted, defaults);
}
