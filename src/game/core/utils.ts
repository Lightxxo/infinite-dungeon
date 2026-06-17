import type { DerivedStats, ItemStats, Rect, Vector2 } from './types';

export const zeroVector = (): Vector2 => ({ x: 0, y: 0 });

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const length = (value: Vector2) => Math.hypot(value.x, value.y);

export const normalize = (value: Vector2): Vector2 => {
  const size = length(value);
  if (size <= 0.0001) {
    return { x: 0, y: 0 };
  }
  return { x: value.x / size, y: value.y / size };
};

export const scale = (value: Vector2, factor: number): Vector2 => ({ x: value.x * factor, y: value.y * factor });

export const add = (left: Vector2, right: Vector2): Vector2 => ({ x: left.x + right.x, y: left.y + right.y });

export const subtract = (left: Vector2, right: Vector2): Vector2 => ({ x: left.x - right.x, y: left.y - right.y });

export const distance = (left: Vector2, right: Vector2) => length(subtract(left, right));

export const directionTo = (from: Vector2, to: Vector2) => normalize(subtract(to, from));

export const mergeStats = (...entries: ItemStats[]): DerivedStats => {
  const result: DerivedStats = {
    maxHp: 140,
    armor: 0,
    moveSpeed: 220,
    attackDamage: 20,
    attackInterval: 0.72,
    attackRange: 70,
    critChance: 0.08,
    critMultiplier: 1.6,
    projectileSpeed: 520,
    projectileSize: 10,
    projectileCount: 1,
    cleaveRadius: 88,
    lifesteal: 0,
    chainCount: 0,
    splashDamage: 0,
    goldPickupRadius: 52,
    cooldownReduction: 0,
    shieldOnKill: 0,
  };

  for (const entry of entries) {
    for (const [key, value] of Object.entries(entry) as [keyof DerivedStats, number][]) {
      result[key] += value;
    }
  }

  result.critChance = clamp(result.critChance, 0, 0.75);
  result.cooldownReduction = clamp(result.cooldownReduction, 0, 0.6);
  result.projectileCount = Math.max(1, Math.round(result.projectileCount));
  result.chainCount = Math.max(0, Math.round(result.chainCount));
  return result;
};

export const xpForLevel = (level: number) => 55 + level * level * 18;

export const floorScale = (floor: number) => 1 + (floor - 1) * 0.14;

export const rectContainsPoint = (rect: Rect, point: Vector2) =>
  point.x >= rect.x &&
  point.x <= rect.x + rect.width &&
  point.y >= rect.y &&
  point.y <= rect.y + rect.height;

export const pushOutOfRect = (rect: Rect, point: Vector2, radius: number): Vector2 => {
  if (!rectContainsPoint(rect, point)) {
    return point;
  }

  const left = Math.abs(point.x - rect.x);
  const right = Math.abs(rect.x + rect.width - point.x);
  const top = Math.abs(point.y - rect.y);
  const bottom = Math.abs(rect.y + rect.height - point.y);
  const min = Math.min(left, right, top, bottom);

  if (min === left) {
    return { x: rect.x - radius, y: point.y };
  }
  if (min === right) {
    return { x: rect.x + rect.width + radius, y: point.y };
  }
  if (min === top) {
    return { x: point.x, y: rect.y - radius };
  }
  return { x: point.x, y: rect.y + rect.height + radius };
};

export const formatPercent = (value: number) => `${Math.round(value * 100)}%`;

export const rarityColor = (rarity: string) => {
  switch (rarity) {
    case 'magic':
      return '#62a8ff';
    case 'rare':
      return '#f7d56c';
    case 'legendary':
      return '#ff9a3d';
    case 'unique':
      return '#ff5e3a';
    default:
      return '#e8edf7';
  }
};

export const statsToLines = (stats: ItemStats): string[] => {
  const lines: string[] = [];
  for (const [key, value] of Object.entries(stats) as [keyof DerivedStats, number][]) {
    if (!value) {
      continue;
    }
    switch (key) {
      case 'maxHp':
        lines.push(`+${value} life`);
        break;
      case 'armor':
        lines.push(`+${value} armor`);
        break;
      case 'moveSpeed':
        lines.push(`+${value} move speed`);
        break;
      case 'attackDamage':
        lines.push(`+${value} damage`);
        break;
      case 'attackInterval':
        lines.push(`${value < 0 ? '' : '+'}${value.toFixed(2)} attack interval`);
        break;
      case 'attackRange':
        lines.push(`+${value} range`);
        break;
      case 'critChance':
        lines.push(`+${Math.round(value * 100)}% crit chance`);
        break;
      case 'critMultiplier':
        lines.push(`+${Math.round((value - 1) * 100)}% crit multiplier`);
        break;
      case 'projectileCount':
        lines.push(`+${value} projectile`);
        break;
      case 'projectileSpeed':
        lines.push(`+${value} projectile speed`);
        break;
      case 'projectileSize':
        lines.push(`+${value} projectile size`);
        break;
      case 'lifesteal':
        lines.push(`+${Math.round(value * 100)}% lifesteal`);
        break;
      case 'chainCount':
        lines.push(`Chains ${value} target`);
        break;
      case 'splashDamage':
        lines.push(`+${Math.round(value * 100)}% splash`);
        break;
      case 'cooldownReduction':
        lines.push(`+${Math.round(value * 100)}% cooldown recovery`);
        break;
      case 'shieldOnKill':
        lines.push(`Gain ${value} barrier on kill`);
        break;
      case 'goldPickupRadius':
        lines.push(`+${value} pickup radius`);
        break;
      default:
        break;
    }
  }
  return lines;
};
