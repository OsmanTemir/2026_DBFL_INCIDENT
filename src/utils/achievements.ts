import type { AchievementId, UnlockedAchievement } from '../types/game';
import type { KeyValueStorage } from './storage';

export const ACHIEVEMENTS_STORAGE_KEY = 'dbfl_achievements';

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  description: string;
  accent: 'amber' | 'emerald' | 'red' | 'zinc';
}

export const ACHIEVEMENT_DEFINITIONS: Record<AchievementId, AchievementDefinition> = {
  tetik_parmagi: {
    id: 'tetik_parmagi',
    title: 'TETİK PARMAĞI',
    description: "Nadir QTE'de Afşin üstüne atlarken ateş et",
    accent: 'amber',
  },
  gercek_merhamet: {
    id: 'gercek_merhamet',
    title: 'GERÇEK MERHAMET',
    description: "Hiçbir arkadaşını vurmadan finalde Afşin'i bağışla",
    accent: 'emerald',
  },
  sogukkanli: {
    id: 'sogukkanli',
    title: 'SOĞUKKANLI',
    description: "Finalde sakladığın mermiyle Afşin'in sinyalini bitir",
    accent: 'zinc',
  },
  sifir_bpm: {
    id: 'sifir_bpm',
    title: '0 BPM',
    description: 'Paranoyaya kapılıp gerçek bir arkadaşını vur',
    accent: 'red',
  },
};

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

function getStore(custom?: KeyValueStorage): KeyValueStorage {
  if (custom) return custom;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Fallback for restricted storage
  }
  return fallbackStorage;
}

export function loadUnlockedAchievements(
  storage?: KeyValueStorage
): UnlockedAchievement[] {
  const store = getStore(storage);
  try {
    const raw = store.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is UnlockedAchievement =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        item.id in ACHIEVEMENT_DEFINITIONS &&
        typeof item.title === 'string' &&
        typeof item.unlockedAt === 'string'
    );
  } catch {
    return [];
  }
}

export function hasAchievement(
  id: AchievementId,
  storage?: KeyValueStorage
): boolean {
  return loadUnlockedAchievements(storage).some((item) => item.id === id);
}

export interface UnlockAchievementResult {
  unlocked: boolean;
  record: UnlockedAchievement;
  all: UnlockedAchievement[];
}

/**
 * Unlocks an achievement once and persists to localStorage (`dbfl_achievements`).
 * Never emits `unlocked: true` twice for the same achievement ID.
 */
export function unlockAchievement(
  id: AchievementId,
  storage?: KeyValueStorage,
  nowIso: string = new Date().toISOString()
): UnlockAchievementResult {
  const store = getStore(storage);
  const current = loadUnlockedAchievements(store);
  const existing = current.find((item) => item.id === id);
  if (existing) {
    return { unlocked: false, record: existing, all: current };
  }

  const def = ACHIEVEMENT_DEFINITIONS[id];
  const record: UnlockedAchievement = {
    id: def.id,
    title: def.title,
    unlockedAt: nowIso,
  };
  const next = [...current, record];

  try {
    store.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Gracefully ignore quota errors
  }

  return { unlocked: true, record, all: next };
}

/** Clean sync payload helper for future EkipChat / Supabase integration */
export function exportAchievementsSyncPayload(storage?: KeyValueStorage): {
  storageKey: string;
  achievements: UnlockedAchievement[];
} {
  return {
    storageKey: ACHIEVEMENTS_STORAGE_KEY,
    achievements: loadUnlockedAchievements(storage),
  };
}
