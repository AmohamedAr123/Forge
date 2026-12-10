import type { StationType } from '../components/IsometricWorkshop3D';

export type ShopFurnitureKind =
  | 'display_shelf'
  | 'weapon_rack'
  | 'armor_stand'
  | 'arcane_pedestal'
  | 'workstation';

export interface ShopFurnitureCatalogItem {
  id: string;
  name: string;
  kind: ShopFurnitureKind;
  category: 'Display & Showcase' | 'Workstations';
  costGold: number;
  slotCapacity: number;
  stationType?: StationType;
  trafficBonusPct: number;
  description: string;
  footprintRadius: number;
}

export interface ShopExpansionTierSpec {
  level: 0 | 1 | 2;
  name: string;
  costGold: number;
  dimensionsLabel: string;
  trafficBonusPct: number;
  researchBonus: number;
  description: string;
}

export const SHOP_EXPANSION_TIERS: ShopExpansionTierSpec[] = [
  {
    level: 0,
    name: 'Starter Stone Smithy',
    costGold: 0,
    dimensionsLabel: '9.4m × 9.8m Hall',
    trafficBonusPct: 0,
    researchBonus: 0,
    description: 'Cozy stone hearth workshop and merchant counter with room for core stations and your first display shelf.',
  },
  {
    level: 1,
    name: 'East Showroom Gallery Wing',
    costGold: 650,
    dimensionsLabel: '15.4m × 9.8m (+East Wing)',
    trafficBonusPct: 20,
    researchBonus: 4,
    description: 'Opens an arched timber-and-stone East Gallery (+6m wide) designed for oak display shelves, weapon racks, and armor stands.',
  },
  {
    level: 2,
    name: 'Grand Foundry & North Vault Annex',
    costGold: 1400,
    dimensionsLabel: '21.4m × 14.4m (+West & North)',
    trafficBonusPct: 40,
    researchBonus: 12,
    description: 'Builds a heavy West Foundry wing (+6m) and vaulted North Hall (+4.6m) for extra Crucibles, Furnaces, Silos, and Relic Pedestals.',
  },
];

export const SHOP_FURNITURE_CATALOG: ShopFurnitureCatalogItem[] = [
  {
    id: 'oak_display_shelf',
    name: 'Oak Display Shelf',
    kind: 'display_shelf',
    category: 'Display & Showcase',
    costGold: 135,
    slotCapacity: 3,
    stationType: 'shelf',
    trafficBonusPct: 8,
    description: 'Three-tier oak shop shelf showcasing up to 3 crafted weapons, orbs, tools, or armor pieces directly in 3D.',
    footprintRadius: 0.85,
  },
  {
    id: 'velvet_weapon_rack',
    name: 'Velvet Guild Weapon Rack',
    kind: 'weapon_rack',
    category: 'Display & Showcase',
    costGold: 210,
    slotCapacity: 3,
    stationType: 'shelf',
    trafficBonusPct: 12,
    description: 'Crimson-felt vertical rack displaying up to 3 forged blades, axes, spears, or hammers to draw patrons.',
    footprintRadius: 0.85,
  },
  {
    id: 'armor_mannequin',
    name: "Armorer's Plate Stand",
    kind: 'armor_stand',
    category: 'Display & Showcase',
    costGold: 245,
    slotCapacity: 2,
    stationType: 'pedestal',
    trafficBonusPct: 14,
    description: 'Brass-trimmed mannequin stand showcasing crafted armor, helms, shields, and war-gear in your storefront.',
    footprintRadius: 0.78,
  },
  {
    id: 'arcane_pedestal',
    name: 'Arcane Relic Pedestal',
    kind: 'arcane_pedestal',
    category: 'Display & Showcase',
    costGold: 320,
    slotCapacity: 1,
    stationType: 'pedestal',
    trafficBonusPct: 18,
    description: 'Floating crystal plinth crafted to spotlight Epic+ masterpieces, arcane orbs, staves, and Set treasures.',
    footprintRadius: 0.75,
  },
  {
    id: 'ws_hearth_furnace',
    name: 'Stone Hearth Furnace',
    kind: 'workstation',
    category: 'Workstations',
    costGold: 220,
    slotCapacity: 0,
    stationType: 'furnace',
    trafficBonusPct: 0,
    description: 'Adds a live 3D hearth station and +1 Furnace capacity toward high-tier alloy smelting & heat retention.',
    footprintRadius: 0.95,
  },
  {
    id: 'ws_crucible_smelter',
    name: 'Crucible Alloy Smelter',
    kind: 'workstation',
    category: 'Workstations',
    costGold: 320,
    slotCapacity: 0,
    stationType: 'crucible',
    trafficBonusPct: 0,
    description: 'Adds +2 Crucible Tier Power—unlocking Solar Orichalcum, Astral Adamant, and Chrono-Void Titanium smelting.',
    footprintRadius: 0.85,
  },
  {
    id: 'ws_master_anvil',
    name: 'Master Steel Anvil',
    kind: 'workstation',
    category: 'Workstations',
    costGold: 165,
    slotCapacity: 0,
    stationType: 'anvil',
    trafficBonusPct: 0,
    description: 'Additional tempered London-pattern anvil block for expanding your smithy floor and crew capacity.',
    footprintRadius: 0.75,
  },
  {
    id: 'ws_quench_barrel',
    name: 'Tempering Quench Tub',
    kind: 'workstation',
    category: 'Workstations',
    costGold: 145,
    slotCapacity: 0,
    stationType: 'quench',
    trafficBonusPct: 0,
    description: 'Oak-and-iron quench station boosting workshop Temper Precision (+10%) beside nearby anvils.',
    footprintRadius: 0.75,
  },
  {
    id: 'ws_drafting_desk',
    name: 'Scholar Drafting Desk',
    kind: 'workstation',
    category: 'Workstations',
    costGold: 195,
    slotCapacity: 0,
    stationType: 'desk',
    trafficBonusPct: 0,
    description: 'Quiet blueprint study desk increasing daily Research Effort (+15% when placed away from noisy anvils).',
    footprintRadius: 0.85,
  },
  {
    id: 'ws_material_silo',
    name: 'Reinforced Material Silo',
    kind: 'workstation',
    category: 'Workstations',
    costGold: 175,
    slotCapacity: 0,
    stationType: 'silo',
    trafficBonusPct: 0,
    description: 'Iron-banded ingot & ore storage crates feeding nearby furnaces to cut hauling delays.',
    footprintRadius: 0.85,
  },
  {
    id: 'ws_gem_altar',
    name: 'Arcane Gemcutting & Socketing Altar',
    kind: 'workstation',
    category: 'Workstations',
    costGold: 260,
    slotCapacity: 0,
    stationType: 'gem_altar',
    trafficBonusPct: 4,
    description:
      'Dedicated jeweler’s altar: merge 2 identical Enchantment Gems to upgrade (+1 Lv) and socket Veteran (2), Master (4), or Mythic (6) gear.',
    footprintRadius: 0.82,
  },
];

export function getDynamicFurnitureCost(
  spec: Pick<ShopFurnitureCatalogItem, 'id' | 'costGold'>,
  shopFurniture: ReadonlyArray<{ catalogId: string }>
): { effectiveCost: number; ownedCount: number } {
  const ownedCount = shopFurniture.filter((f) => f.catalogId === spec.id).length;
  const effectiveCost = Math.round(spec.costGold * Math.pow(1.85, ownedCount));
  return { effectiveCost, ownedCount };
}

export type CoreStationId =
  | 'forge_anvil'
  | 'dictionary_tome'
  | 'drafting_desk'
  | 'material_chest'
  | 'shop_counter'
  | 'display_pedestal'
  | 'layout_board';

export interface StationTransform {
  x: number;
  z: number;
  rotY: number;
}

export const DEFAULT_CORE_STATION_TRANSFORMS: Record<CoreStationId, StationTransform> = {
  forge_anvil: { x: -3.1, z: -0.6, rotY: 0 },
  dictionary_tome: { x: 2.9, z: 0.75, rotY: -Math.PI / 2 },
  drafting_desk: { x: 3.2, z: -1.8, rotY: -Math.PI / 2 },
  material_chest: { x: -0.8, z: -3.7, rotY: 0 },
  shop_counter: { x: 0, z: 2.75, rotY: 0 },
  display_pedestal: { x: -3.1, z: 3.1, rotY: 0 },
  layout_board: { x: 4.45, z: -2.3, rotY: 0 },
};

export interface ShopFloorBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function getShopInteriorBounds(expansionLevel: 0 | 1 | 2): ShopFloorBounds {
  if (expansionLevel >= 2) {
    return { minX: -9.8, maxX: 9.8, minZ: -8.8, maxZ: 4.35 };
  }
  if (expansionLevel === 1) {
    return { minX: -4.15, maxX: 9.8, minZ: -4.35, maxZ: 4.35 };
  }
  return { minX: -4.15, maxX: 4.15, minZ: -4.35, maxZ: 4.35 };
}
