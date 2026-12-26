import type { EndingId, MetaState, SaveState } from '../types/game';

export const SAVE_STORAGE_KEY = 'dbfl2026_save';
export const META_STORAGE_KEY = 'dbfl2026_meta';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const memoryFallback = new Map<string, string>();

const fallbackStorage: KeyValueStorage = {
  getItem: (key) => memoryFallback.get(key) ?? null,
  setItem: (key, value) => {
    memoryFallback.set(key, value);
  },
  removeItem: (key) => {
    memoryFallback.delete(key);
  },
};

function getStorage(custom?: KeyValueStorage): KeyValueStorage {
  if (custom) return custom;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Private browsing or blocked storage fallback
  }
  return fallbackStorage;
}

export const DEFAULT_META_STATE: MetaState = {
  introIzlendi: false,
  completedRuns: 0,
  unlockedEndings: [],
};

export function loadMeta(storage?: KeyValueStorage): MetaState {
  const store = getStorage(storage);
  try {
    const raw = store.getItem(META_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_META_STATE, unlockedEndings: [] };
    const parsed = JSON.parse(raw) as Partial<MetaState>;
    return {
      introIzlendi: Boolean(parsed.introIzlendi),
      completedRuns:
        typeof parsed.completedRuns === 'number' && parsed.completedRuns >= 0
          ? parsed.completedRuns
          : 0,
      unlockedEndings: Array.isArray(parsed.unlockedEndings)
        ? (parsed.unlockedEndings as EndingId[])
        : [],
    };
  } catch {
    return { ...DEFAULT_META_STATE, unlockedEndings: [] };
  }
}

export function writeMeta(meta: MetaState, storage?: KeyValueStorage): MetaState {
  const store = getStorage(storage);
  try {
    store.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore quota errors gracefully
  }
  return meta;
}

export function markIntroWatched(storage?: KeyValueStorage): MetaState {
  const current = loadMeta(storage);
  if (current.introIzlendi) return current;
  return writeMeta({ ...current, introIzlendi: true }, storage);
}

export function recordEndingUnlocked(
  endingId: EndingId,
  storage?: KeyValueStorage
): MetaState {
  const current = loadMeta(storage);
  const unlockedSet = new Set<EndingId>(current.unlockedEndings);
  unlockedSet.add(endingId);
  return writeMeta(
    {
      introIzlendi: true,
      completedRuns: current.completedRuns + 1,
      unlockedEndings: Array.from(unlockedSet),
    },
    storage
  );
}

export function loadSave(storage?: KeyValueStorage): SaveState | null {
  const store = getStorage(storage);
  try {
    const raw = store.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveState;
    if (!parsed || typeof parsed !== 'object' || !parsed.codes || !parsed.squad) {
      return null;
    }

    const pinToScene = (pin: string, fallback: SaveState['currentScene']): SaveState['currentScene'] => {
      if (pin === 'pansiyon') return 'pansiyon';
      if (pin === 'konferans_sahne') return 'konferans_sahne';
      if (pin === 'halisaha') return 'halisaha';
      if (pin === 'bahce') return 'bahce';
      return fallback;
    };

    const hydratedSquad = { ...parsed.squad };
    (['osman', 'kerem', 'ebubekir', 'sefa'] as const).forEach((id) => {
      const m = hydratedSquad[id];
      if (m) {
        hydratedSquad[id] = {
          ...m,
          trust: typeof m.trust === 'number' ? m.trust : 100,
          locationScene:
            m.locationScene ??
            (id === 'osman'
              ? parsed.currentScene ?? 'bahce'
              : pinToScene(m.locationPin, parsed.currentScene ?? 'bahce')),
          scoutDangerCount: typeof m.scoutDangerCount === 'number' ? m.scoutDangerCount : 0,
        };
      }
    });

    return {
      ...parsed,
      ammo:
        typeof parsed.ammo === 'number'
          ? Math.max(0, Math.min(2, Math.floor(parsed.ammo)))
          : 2,
      funValue:
        typeof parsed.funValue === 'number' &&
        parsed.funValue >= 1 &&
        parsed.funValue <= 100
          ? Math.floor(parsed.funValue)
          : 42,
      paranoiaMode: Boolean(parsed.paranoiaMode),
      squad: hydratedSquad,
      triggeredCrisisMilestones: Array.isArray(parsed.triggeredCrisisMilestones)
        ? parsed.triggeredCrisisMilestones
        : [],
      afsinLocation: parsed.afsinLocation ?? 'konferans_sahne',
      activeRescue: parsed.activeRescue ?? null,
    };
  } catch {
    return null;
  }
}

export function writeSave(state: SaveState, storage?: KeyValueStorage): void {
  const store = getStorage(storage);
  try {
    store.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function clearSave(storage?: KeyValueStorage): void {
  const store = getStorage(storage);
  try {
    store.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore errors
  }
}

export function hasSave(storage?: KeyValueStorage): boolean {
  return loadSave(storage) !== null;
}
