import { create } from 'zustand';
import type { RunViewState } from '../game/core/types';

const defaultRunView: RunViewState = {
  ready: false,
  player: {
    position: { x: 0, y: 0 },
    hp: 1,
    barrier: 0,
    maxBarrier: 1,
    xp: 0,
    nextXp: 1,
    level: 1,
    skillPoints: 0,
    attackCooldown: 0,
    skillCooldowns: [0, 0],
    inventory: [],
    equipment: {
      weapon: null,
      helm: null,
      chest: null,
      ring: null,
      charm: null,
    },
    unlockedSkills: [],
  },
  floor: 1,
  biome: 'Ashfall Halls',
  enemiesRemaining: 0,
  isFloorCleared: false,
  inventoryCapacity: 20,
  campfire: {
    active: false,
    vendorStock: [],
    canReroll: true,
  },
  notification: 'Loading dungeon...',
  selectedLoot: [],
};

type RunStore = RunViewState & {
  setRunView: (state: RunViewState) => void;
};

export const useRunStore = create<RunStore>((set) => ({
  ...defaultRunView,
  setRunView: (state) => set(state),
}));
