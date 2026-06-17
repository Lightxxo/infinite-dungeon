export type Vector2 = {
  x: number;
  y: number;
};

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Rarity = 'common' | 'magic' | 'rare' | 'legendary' | 'unique';
export type ItemSlot = 'weapon' | 'helm' | 'chest' | 'ring' | 'charm' | 'consumable';
export type WeaponBehavior = 'slash' | 'projectile' | 'cleave' | 'stab' | 'arrow' | 'lance';
export type EnemyBehavior = 'melee' | 'fast' | 'tank' | 'ranged' | 'caster';
export type EffectId =
  | 'chain'
  | 'splash'
  | 'lifesteal'
  | 'shieldOnKill'
  | 'slashWave'
  | 'killBurst'
  | 'cooldownFlow'
  | 'fortify'
  | 'projectileVolley';

export type DerivedStats = {
  maxHp: number;
  armor: number;
  moveSpeed: number;
  attackDamage: number;
  attackInterval: number;
  attackRange: number;
  critChance: number;
  critMultiplier: number;
  projectileSpeed: number;
  projectileSize: number;
  projectileCount: number;
  cleaveRadius: number;
  lifesteal: number;
  chainCount: number;
  splashDamage: number;
  goldPickupRadius: number;
  cooldownReduction: number;
  shieldOnKill: number;
};

export type ItemStats = Partial<DerivedStats>;

export type AffixDefinition = {
  id: string;
  name: string;
  kind: 'prefix' | 'suffix';
  description: string;
  stats: ItemStats;
  minFloor: number;
  weight: number;
};

export type RolledAffix = {
  id: string;
  name: string;
  kind: 'prefix' | 'suffix';
  description: string;
  stats: ItemStats;
};

export type ItemTemplate = {
  id: string;
  name: string;
  slot: ItemSlot;
  description: string;
  levelRequirement: number;
  baseValue: number;
  color: string;
  baseStats: ItemStats;
  behavior?: WeaponBehavior;
  uniqueEffectId?: EffectId;
  dropWeight: number;
  canRoll: boolean;
  fixedRarity?: Rarity;
};

export type ItemInstance = {
  id: string;
  templateId: string;
  name: string;
  slot: ItemSlot;
  rarity: Rarity;
  description: string;
  levelRequirement: number;
  value: number;
  color: string;
  stats: ItemStats;
  affixes: RolledAffix[];
  behavior?: WeaponBehavior;
  uniqueEffectId?: EffectId;
  consumableEffect?: 'heal-small' | 'heal-large' | 'dash-reset';
};

export type SkillNodeDefinition = {
  id: string;
  name: string;
  description: string;
  x: number;
  y: number;
  requires: string[];
  stats?: ItemStats;
  effectId?: EffectId;
};

export type EnemyDefinition = {
  id: string;
  name: string;
  behavior: EnemyBehavior;
  color: string;
  radius: number;
  baseHp: number;
  baseDamage: number;
  speed: number;
  attackRange: number;
  attackInterval: number;
  xp: number;
  introFloor: number;
  dropWeight: number;
  telegraphTime?: number;
  projectileSpeed?: number;
  counterplay: string;
};

export type FloorTemplate = {
  id: string;
  name: string;
  biome: string;
  obstacles: Rect[];
  spawns: Vector2[];
  playerStart: Vector2;
  exit: Vector2;
  accentColor: string;
};

export type EnemyEntity = {
  id: string;
  defId: string;
  position: Vector2;
  velocity: Vector2;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  telegraphTimer: number;
  hurtTimer: number;
};

export type ProjectileEntity = {
  id: string;
  position: Vector2;
  velocity: Vector2;
  ttl: number;
  radius: number;
  damage: number;
  from: 'player' | 'enemy';
  color: string;
  pierce: number;
  chain: number;
  splash: number;
};

export type TelegraphEntity = {
  id: string;
  sourceId: string;
  position: Vector2;
  radius: number;
  ttl: number;
  damage: number;
};

export type LootDrop = {
  id: string;
  position: Vector2;
  gold: number;
  item: ItemInstance | null;
  rarity: Rarity;
  label: string;
  age: number;
};

export type FloatingText = {
  id: string;
  position: Vector2;
  value: string;
  color: string;
  ttl: number;
};

export type EquipmentState = Record<Exclude<ItemSlot, 'consumable'>, ItemInstance | null>;

export type PlayerRuntime = {
  position: Vector2;
  hp: number;
  barrier: number;
  maxBarrier: number;
  xp: number;
  nextXp: number;
  level: number;
  skillPoints: number;
  attackCooldown: number;
  skillCooldowns: [number, number];
  inventory: ItemInstance[];
  equipment: EquipmentState;
  unlockedSkills: string[];
};

export type CampfireState = {
  active: boolean;
  vendorStock: ItemInstance[];
  canReroll: boolean;
};

export type MetaState = {
  gold: number;
  stash: ItemInstance[];
  settings: {
    damageNumbers: boolean;
    reducedMotion: boolean;
  };
};

export type RunPersistenceState = {
  player: PlayerRuntime;
  floor: number;
  floorTemplateId: string;
  campfire: CampfireState;
};

export type RunViewState = {
  ready: boolean;
  player: PlayerRuntime;
  floor: number;
  biome: string;
  enemiesRemaining: number;
  isFloorCleared: boolean;
  inventoryCapacity: number;
  campfire: CampfireState;
  notification: string;
  selectedLoot: LootDrop[];
};

export type WorldSnapshot = {
  floor: number;
  template: FloorTemplate;
  player: PlayerRuntime;
  playerStats: DerivedStats;
  playerFacing: Vector2;
  playerMoving: boolean;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  telegraphs: TelegraphEntity[];
  loot: LootDrop[];
  floatingText: FloatingText[];
  exitUnlocked: boolean;
};

export type SaveRepository = {
  loadMeta: () => Promise<MetaState>;
  saveMeta: (meta: MetaState) => Promise<void>;
  loadRun: () => Promise<RunPersistenceState | null>;
  saveRun: (run: RunPersistenceState) => Promise<void>;
  clearRun: () => Promise<void>;
};
