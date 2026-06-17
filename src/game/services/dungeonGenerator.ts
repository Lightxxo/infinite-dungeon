import { floorTemplates } from '../content/floorTemplates';
import type { FloorTemplate } from '../core/types';

export const pickFloorTemplate = (floor: number): FloorTemplate => {
  return floorTemplates[(floor - 1) % floorTemplates.length];
};
