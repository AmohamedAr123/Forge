import type { Blueprint, EquipmentTypeId, EquipmentTypeMeta } from '../types/wiki';
import { ARMOR_AND_SHIELD_PATTERNS } from './blueprints/armorAndShields';
import { MAGIC_AND_ACCESSORY_PATTERNS } from './blueprints/magicAndAccessories';
import { buildBlueprintCatalog, EQUIPMENT_TYPES } from './blueprints/shared';
import { TOOL_PATTERNS } from './blueprints/tools';
import { WEAPON_PATTERNS } from './blueprints/weapons';

export { EQUIPMENT_TYPES };

export const ALL_BLUEPRINTS: Blueprint[] = buildBlueprintCatalog({
  ...WEAPON_PATTERNS,
  ...MAGIC_AND_ACCESSORY_PATTERNS,
  ...ARMOR_AND_SHIELD_PATTERNS,
  ...TOOL_PATTERNS,
});

export const STARTER_BLUEPRINTS: Blueprint[] = ALL_BLUEPRINTS.filter((b) => b.isStarter);

export const BLUEPRINT_BY_ID: Record<string, Blueprint> = Object.fromEntries(
  ALL_BLUEPRINTS.map((bp) => [bp.id, bp])
);

export function getBlueprintById(id: string): Blueprint | undefined {
  return BLUEPRINT_BY_ID[id];
}

export function getBlueprintsByType(typeId: EquipmentTypeId): Blueprint[] {
  return ALL_BLUEPRINTS.filter((b) => b.typeId === typeId);
}

export function getEquipmentTypeMeta(typeId: EquipmentTypeId): EquipmentTypeMeta | undefined {
  return EQUIPMENT_TYPES.find((t) => t.id === typeId);
}
