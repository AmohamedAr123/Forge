export type QualityClassId =
  | 'Ruined'
  | 'Common'
  | 'Uncommon'
  | 'Rare'
  | 'Very Rare'
  | 'Epic'
  | 'Unique'
  | 'Legendary'
  | 'Mysterious';

export type EquipmentTypeId =
  | 'daggers'
  | 'shortswords'
  | 'longswords'
  | 'greatswords'
  | 'axes'
  | 'warhammers'
  | 'spears'
  | 'bows'
  | 'crossbows'
  | 'staves'
  | 'orbs'
  | 'shields'
  | 'helmets'
  | 'chestplates'
  | 'light_armor'
  | 'gauntlets'
  | 'greaves'
  | 'cloaks'
  | 'jewelry'
  | 'forge_hammers'
  | 'pickaxes';

export type BlueprintTier =
  | 'Starter'
  | 'Apprentice'
  | 'Journeyman'
  | 'Veteran'
  | 'Master'
  | 'Mythic';

export type BlueprintSlotKind =
  | 'metal'
  | 'wood'
  | 'hide'
  | 'structural'
  | 'monster_core'
  | 'gemstone'
  | 'runic';

export interface BlueprintSlotSpec {
  slotIndex: number;
  label: string;
  kind: BlueprintSlotKind;
  quantity: number;
  description: string;
}

export type BlueprintDifficultyBand =
  | 'Beginner'
  | 'Intermediate'
  | 'Veteran'
  | 'Master & Mythic';

export interface BlueprintStatProfile {
  powerMult: number;
  attackSpeedMult?: number;
  critChanceBonus?: number;
  critDmgBonus?: number;
  armorPenBonus?: number;
  stunBonus?: number;
  bleedBonus?: number;
  rangeOverride?: number;
  defenseMult?: number;
  dodgeBonus?: number;
  weightMult?: number;
  durabilityMult?: number;
  magicPowerMult?: number;
  castSpeedBonus?: number;
  manaRegenBonus?: number;
  miningPowerMult?: number;
  gatherYieldBonus?: number;
  rareDropBonus?: number;
  craftSpeedBonus?: number;
  qualityBonus?: number;
}

export interface BlueprintStatCeilings {
  primaryStatMax: number;
  attackPowerMax?: number;
  magicPowerMax?: number;
  defenseMax?: number;
  miningPowerMax?: number;
  craftingSpeedMax?: number;
  armorPenMax?: number;
  critChanceMax?: number;
}

export interface ResearchCost {
  effort: number;
  days: number;
  gold: number;
  prerequisiteName: string | null;
}

export interface Blueprint {
  id: string;
  name: string;
  typeId: EquipmentTypeId;
  typeName: string;
  tier: BlueprintTier;
  silhouette: string;
  lore: string;
  maxMaterialSlots: number;
  slotQuantities: number[];
  slotSpecs: BlueprintSlotSpec[];
  difficulty: number;
  archetypeDifficultyBand: BlueprintDifficultyBand;
  recommendedMainXp: number;
  recommendedTypeXp: number;
  requiredMainXpLevel: number;
  requiredTypeXpLevel: number;
  requiredParentQuality: QualityClassId | null;
  maxQualityClass: QualityClassId;
  exceptionalQualityClass?: QualityClassId;
  statCeilings: BlueprintStatCeilings;
  statProfile: BlueprintStatProfile;
  mechanicalNotes: string;
  baseVolume: number;
  primaryStatLabel: 'Attack' | 'Defense' | 'Arcane Power' | 'Forge Precision' | 'Mining Power';
  basePowerMin: number;
  basePowerMax: number;
  isStarter: boolean;
  researchCost: ResearchCost;
  setId: string | null;
  unlockSource: string;
}

export interface EquipmentTypeMeta {
  id: EquipmentTypeId;
  name: string;
  group:
    | 'Bladed Weapons'
    | 'Impact & Polearms'
    | 'Ranged & Arcane'
    | 'Defense & Armor'
    | 'Trinkets & Forge Tools';
  summary: string;
  weightBehavior: string;
  preferredBy: string[];
  primaryStatLabel: 'Attack' | 'Defense' | 'Arcane Power' | 'Forge Precision' | 'Mining Power';
}

export type MaterialFamily =
  | 'Metals & Alloys'
  | 'Hardwoods & Shafts'
  | 'Hides & Scales'
  | 'Monster Cores'
  | 'Gemstones & Runes'
  | 'Forge Fuels & Fluxes';

export type MaterialPurityId =
  | 'Cracked'
  | 'Impure'
  | 'Standard'
  | 'Pure'
  | 'Radiant'
  | 'Primordial';

export type MaterialRarityLabel =
  | 'Common'
  | 'Uncommon'
  | 'Rare'
  | 'Very Rare'
  | 'Super Rare'
  | 'Mythic Artifact';

export type WorldEntityType = 'ore_vein' | 'mob' | 'boss' | 'harvest_node';

export interface WorldEntitySpec {
  id: string;
  name: string;
  entityType: WorldEntityType;
  biomeId: string;
  expeditionZoneId?: string;
  tier: number;
  difficulty: number;
  requiredRole: 'Miner' | 'Hunter' | 'Adventurer';
  requiredPower: number;
  requirementText: string;
  dropMaterialIds: string[];
  rareDropMaterialId?: string;
  behaviors: string;
  lore: string;
}

export interface Material {
  id: string;
  name: string;
  family: MaterialFamily;
  forgeRole?: 'fuel' | 'flux' | 'quench';
  tier: number;
  shopTier: 1 | 2 | 3; // 1 = Basic (3x-4x markup), 2 = Rare/Limited, 3 = Expedition/Crucible Only
  shopAvailable: boolean;
  isAlloy?: boolean;
  rarityLabel: MaterialRarityLabel;
  obtainDifficulty: number; // 1 to 100 scale
  requirements: string;
  sourceEntityIds: string[];
  density: number; // kg per unit volume
  baseMarketCost: number;
  optimalHeat: number; // 1-100
  instability: number; // 0-40 adds variance & slag risk
  colorHex: string;
  statBiases: string[];
  specialEffects: string[];
  buyerAppeals: string[];
  sourceHint: string;
  lore: string;
}

export interface AlloyRecipe {
  id: string;
  name: string;
  outputMaterialId: string;
  outputQty: number;
  inputs: string[];
  inputRequirements: { materialId: string; qty: number }[];
  fluxRequired: string;
  fluxMaterialId?: string;
  fuelMaterialId: string;
  minFurnaceTier: number;
  heatBand: string;
  inheritedEffects: string[];
  riskNote: string;
}

export interface EquipmentSet {
  id: string;
  name: string;
  theme: string;
  pieceCount: number;
  includedTypes: EquipmentTypeId[];
  combatBonuses: { threshold: string; effect: string }[];
  shopPedestalEffect: string;
  preferredGuild: string;
}

export interface QualityClassSpec {
  id: QualityClassId;
  tierOrder: number;
  isFailure: boolean;
  auctionEligible: boolean;
  colorClass: string;
  borderClass: string;
  statProfile: string;
  howItHappens: string;
  valuationNote: string;
}

export interface RiskModifierSpec {
  id: string;
  name: string;
  description: string;
  ceilingBonus: number;
  slagRiskPenalty: number;
  traitBonusChance: number;
  weightShift: number;
}

export interface EmployeeClassSpec {
  id: WorkerRole;
  title: string;
  roleSummary: string;
  tracksThreeTierXp: boolean;
  equipsPlayerCraftedGear: string;
  wageRange: string;
  trainingFocus: string[];
  riskAndLoyalty: string;
}

export interface GuildSpec {
  id: string;
  name: string;
  alignment: string;
  calibrationAxes: string[];
  preferredCharacteristics: string[];
  rivalryNote: string;
  tierUnlocks: string[];
}

export interface BiomeSpec {
  id: string;
  name: string;
  tierRange: string;
  dangerRating: number;
  recommendedWeightClass: string;
  keyHazards: string[];
  harvestableMaterials: string[];
  entityIds: string[];
  bossCore: string;
}

export type ElementType = 'Fire' | 'Ice' | 'Lightning' | 'Poison' | 'Arcane';

export interface ElementalDamageAffix {
  type: ElementType;
  amount: number;
}

export interface RpgItemStats {
  category: 'weapon' | 'magic' | 'armor' | 'shield' | 'pickaxe' | 'hammer';
  // Physical weapon
  attackPower?: number;
  attackSpeed?: number; // strikes per second
  critChance?: number; // %
  critDamage?: number; // %
  armorPen?: number; // %
  range?: number; // meters / reach
  // Magic weapon / focus
  magicPower?: number;
  castSpeed?: number; // %
  manaCapacity?: number;
  manaRegen?: number;
  // Armor & shield
  defense?: number;
  magicResist?: number;
  blockChance?: number; // %
  blockPower?: number;
  dodgeMoveSpeed?: number; // % (negative for heavy armor)
  maxHealth?: number;
  // Pickaxes
  miningPower?: number;
  gatherYieldPct?: number;
  rareDropChancePct?: number;
  // Blacksmith Hammers
  craftingSpeedPct?: number;
  qualityBonusPct?: number;
  // Elemental & Status Affixes
  elementalDamage?: ElementalDamageAffix | null;
  bleedDamage?: number;
  stunChance?: number; // %
  lifestealPct?: number; // %
}

export type WorkerRole = 'blacksmith' | 'merchant' | 'miner' | 'hunter';

export interface MarketEventSpec {
  id: string;
  name: string;
  durationDays: number;
  effect: string;
  strategy: string;
  familyMultipliers: Partial<Record<MaterialFamily, number>>;
  materialMultipliers: Record<string, number>;
  sellTypeMultipliers: Partial<Record<EquipmentTypeId, number>>;
  minerRiskDelta: number;
  auctionFameMult: number;
}

export interface ExpeditionZoneSpec {
  id: string;
  name: string;
  workerRole: 'miner' | 'hunter';
  biomeId: string;
  tierLabel: string;
  difficulty: number;
  hardnessOrDangerReq: number;
  minMiningPower?: number;
  minAttackPower?: number;
  minArmorPen?: number;
  minDefense?: number;
  feeGold: number;
  rareDropTargetId: string;
  rareDropBaseRate: number; // percentage e.g. 12 = 12%
  secondaryDropIds: string[];
  entityIds: string[];
  summary: string;
}

export interface GuildContractSpec {
  id: string;
  guildId: string;
  title: string;
  requiredTypeIds: EquipmentTypeId[];
  minQualityTier: number; // index from QUALITY_CLASSES
  maxWeightKg?: number;
  minDurability?: number;
  rewardGold: number;
  rewardReputation: number;
  rewardFame: number;
  unlockNote: string;
}
