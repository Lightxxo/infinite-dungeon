import { create } from 'zustand';
import type { MetaState } from '../game/core/types';

const defaultMetaState: MetaState = {
  gold: 0,
  stash: [],
  settings: {
    damageNumbers: true,
    reducedMotion: false,
  },
};

type MetaStore = MetaState & {
  setMeta: (state: MetaState) => void;
};

export const useMetaStore = create<MetaStore>((set) => ({
  ...defaultMetaState,
  setMeta: (state) => set(state),
}));
