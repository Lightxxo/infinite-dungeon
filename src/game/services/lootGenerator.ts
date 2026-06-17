import { affixes } from '../content/affixes';
import { itemTemplates } from '../content/items';
import type { AffixDefinition, ItemInstance, ItemTemplate, Rarity } from '../core/types';
import { rarityColor } from '../core/utils';
import { RngService } from './rng';

const rarityWeights = (floor: number): { rarity: Rarity; weight: number }[] => [
  { rarity: 'common', weight: Math.max(24 - floor, 10) },
  { rarity: 'magic', weight: 16 + floor },
  { rarity: 'rare', weight: Math.max(4 + floor, 6) },
  { rarity: 'legendary', weight: Math.max(floor - 2, 1) },
  { rarity: 'unique', weight: floor >= 6 ? 1 : 0 },
];

const chooseRarity = (rng: RngService, floor: number): Rarity => {
  const table = rarityWeights(floor).filter((entry) => entry.weight > 0);
  const total = table.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = rng.next() * total;
  for (const entry of table) {
    roll -= entry.weight;
    if (roll <= 0) {
      return entry.rarity;
    }
  }
  return 'common';
};

const chooseAffixes = (rng: RngService, floor: number, count: number) => {
  const pool = affixes.filter((entry) => entry.minFloor <= floor);
  const chosen: AffixDefinition[] = [];

  while (chosen.length < count && pool.length > 0) {
    const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = rng.next() * total;
    let next = pool[0];
    for (const entry of pool) {
      roll -= entry.weight;
      if (roll <= 0) {
        next = entry;
        break;
      }
    }
    chosen.push(next);
    const index = pool.findIndex((entry) => entry.id === next.id);
    pool.splice(index, 1);
  }

  return chosen.map((entry) => ({
    id: entry.id,
    name: entry.name,
    kind: entry.kind,
    description: entry.description,
    stats: entry.stats,
  }));
};

const buildName = (template: ItemTemplate, rarity: Rarity, affixNames: string[]) => {
  if (rarity === 'unique') {
    return template.name;
  }
  const prefix = affixNames.find((name) => !name.startsWith('of '));
  const suffix = affixNames.find((name) => name.startsWith('of '));
  return [prefix, template.name, suffix].filter(Boolean).join(' ');
};

export const generateItem = (rng: RngService, floor: number, forcedRarity?: Rarity): ItemInstance => {
  const rarity = forcedRarity ?? chooseRarity(rng, floor);

  if (rarity === 'unique') {
    const uniques = itemTemplates.filter((entry) => entry.fixedRarity === 'unique' && entry.levelRequirement <= floor + 1);
    const template = rng.pick(uniques);
    return {
      id: `${template.id}-${Math.round(rng.next() * 1_000_000)}`,
      templateId: template.id,
      name: template.name,
      slot: template.slot,
      rarity: 'unique',
      description: template.description,
      levelRequirement: template.levelRequirement,
      value: template.baseValue,
      color: template.color,
      stats: template.baseStats,
      affixes: [],
      behavior: template.behavior,
      uniqueEffectId: template.uniqueEffectId,
      consumableEffect: template.id === 'minor-flask' ? 'heal-small' : template.id === 'charged-flask' ? 'heal-large' : undefined,
    };
  }

  const dropPool = itemTemplates.filter(
    (entry) => entry.canRoll && entry.levelRequirement <= floor + 1 && entry.fixedRarity !== 'unique',
  );
  const template = rng.weighted(dropPool);
  const affixCount = rarity === 'common' ? 0 : rarity === 'magic' ? rng.int(1, 2) : rarity === 'rare' ? rng.int(3, 4) : 5;
  const rolledAffixes = chooseAffixes(rng, floor, affixCount);
  const stats = { ...template.baseStats };

  for (const affix of rolledAffixes) {
    for (const [key, value] of Object.entries(affix.stats)) {
      const current = stats[key as keyof typeof stats] ?? 0;
      stats[key as keyof typeof stats] = current + (value as number);
    }
  }

  return {
    id: `${template.id}-${Math.round(rng.next() * 1_000_000)}`,
    templateId: template.id,
    name: buildName(template, rarity, rolledAffixes.map((entry) => entry.name)),
    slot: template.slot,
    rarity,
    description: template.description,
    levelRequirement: template.levelRequirement,
    value: Math.round(template.baseValue * (1 + affixCount * 0.55) * (1 + floor * 0.08)),
    color: rarityColor(rarity),
    stats,
    affixes: rolledAffixes,
    behavior: template.behavior,
    uniqueEffectId: rarity === 'legendary' ? template.uniqueEffectId : undefined,
    consumableEffect: template.id === 'minor-flask' ? 'heal-small' : template.id === 'charged-flask' ? 'heal-large' : undefined,
  };
};

export const rollLootDrop = (rng: RngService, floor: number) => {
  const gold = rng.int(4 + floor * 2, 12 + floor * 5);
  const itemChance = Math.min(0.48 + floor * 0.015, 0.82);
  const item = rng.chance(itemChance) ? generateItem(rng, floor) : null;
  return {
    gold,
    item,
  };
};
