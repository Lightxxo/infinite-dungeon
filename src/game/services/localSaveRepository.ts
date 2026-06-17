import { RUN_KEY, SAVE_KEY } from '../core/constants';
import type { MetaState, RunPersistenceState, SaveRepository } from '../core/types';

const defaultMetaState: MetaState = {
  gold: 0,
  stash: [],
  settings: {
    damageNumbers: true,
    reducedMotion: false,
  },
};

const safeRead = <T,>(key: string, fallback: T): T => {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const safeWrite = (key: string, value: unknown) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota and privacy mode failures.
  }
};

export const createLocalSaveRepository = (): SaveRepository => ({
  async loadMeta() {
    return safeRead(SAVE_KEY, defaultMetaState);
  },
  async saveMeta(meta) {
    safeWrite(SAVE_KEY, meta);
  },
  async loadRun() {
    return safeRead<RunPersistenceState | null>(RUN_KEY, null);
  },
  async saveRun(run) {
    safeWrite(RUN_KEY, run);
  },
  async clearRun() {
    try {
      window.localStorage.removeItem(RUN_KEY);
    } catch {
      // Ignore.
    }
  },
});
