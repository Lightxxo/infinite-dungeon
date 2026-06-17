export type SpriteAnimation = {
  start: number;
  count: number;
  fps: number;
  loop?: boolean;
};

export type SpriteSheetDefinition = {
  src: string;
  frameWidth: number;
  frameHeight: number;
  anchorX: number;
  anchorY: number;
  scale: number;
  animations: Record<string, SpriteAnimation>;
};

export type TileSheetDefinition = {
  src: string;
  tileSize: number;
  variants: number;
};

export const actorSprites: Record<string, SpriteSheetDefinition> = {
  player: {
    src: '/assets/sprites/player-adventurer.svg',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 42,
    scale: 1.45,
    animations: {
      idle: { start: 0, count: 2, fps: 2 },
      walk: { start: 2, count: 4, fps: 8 },
      attack: { start: 6, count: 3, fps: 12 },
    },
  },
  bruiser: {
    src: '/assets/sprites/enemy-bruiser.svg',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 40,
    scale: 1.3,
    animations: {
      idle: { start: 0, count: 2, fps: 2 },
      walk: { start: 0, count: 4, fps: 6 },
      attack: { start: 2, count: 2, fps: 8 },
    },
  },
  bulwark: {
    src: '/assets/sprites/enemy-bulwark.svg',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 42,
    scale: 1.45,
    animations: {
      idle: { start: 0, count: 2, fps: 2 },
      walk: { start: 0, count: 4, fps: 5 },
      attack: { start: 2, count: 2, fps: 7 },
    },
  },
  skitter: {
    src: '/assets/sprites/enemy-skitter.svg',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 38,
    scale: 1.15,
    animations: {
      idle: { start: 0, count: 2, fps: 3 },
      walk: { start: 0, count: 4, fps: 10 },
      attack: { start: 2, count: 2, fps: 12 },
    },
  },
  archer: {
    src: '/assets/sprites/enemy-archer.svg',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 40,
    scale: 1.25,
    animations: {
      idle: { start: 0, count: 2, fps: 2 },
      walk: { start: 0, count: 4, fps: 6 },
      attack: { start: 2, count: 2, fps: 8 },
    },
  },
  hexcaster: {
    src: '/assets/sprites/enemy-hexcaster.svg',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 42,
    scale: 1.35,
    animations: {
      idle: { start: 0, count: 2, fps: 2 },
      walk: { start: 0, count: 2, fps: 4 },
      attack: { start: 2, count: 2, fps: 6 },
    },
  },
};

export const terrainSheets: Record<string, TileSheetDefinition> = {
  'Ashfall Halls': { src: '/assets/tiles/terrain-ashfall.svg', tileSize: 48, variants: 3 },
  'Sanctum Ruins': { src: '/assets/tiles/terrain-sanctum.svg', tileSize: 48, variants: 3 },
  'Blight Garden': { src: '/assets/tiles/terrain-blight.svg', tileSize: 48, variants: 3 },
};

export const obstacleSheets: Record<string, TileSheetDefinition> = {
  'Ashfall Halls': { src: '/assets/tiles/obstacle-ashfall.svg', tileSize: 48, variants: 2 },
  'Sanctum Ruins': { src: '/assets/tiles/obstacle-sanctum.svg', tileSize: 48, variants: 2 },
  'Blight Garden': { src: '/assets/tiles/obstacle-blight.svg', tileSize: 48, variants: 2 },
};

export const lootSheet: TileSheetDefinition = {
  src: '/assets/ui/loot-icons.svg',
  tileSize: 32,
  variants: 6,
};

export const stairsSheet: TileSheetDefinition = {
  src: '/assets/ui/stairs-sheet.svg',
  tileSize: 48,
  variants: 2,
};

export const allAssetSources = [
  ...new Set([
    ...Object.values(actorSprites).map((entry) => entry.src),
    ...Object.values(terrainSheets).map((entry) => entry.src),
    ...Object.values(obstacleSheets).map((entry) => entry.src),
    lootSheet.src,
    stairsSheet.src,
  ]),
];
