import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { PlacedStation, StationType } from '../components/IsometricWorkshop3D';
import type { SaveStatus, WorldMeta } from '../types/save';
import { buildWorldMeta, createWorldId, saveStorage } from '../utils/saveStorage';
import { ALL_BLUEPRINTS, STARTER_BLUEPRINTS } from '../data/blueprints';
import {
  applyGemsToStatsAndPower,
  ENCHANTMENT_GEM_BY_ID,
  gemStorageKey,
  getMaxGemSlotsForTier,
  parseGemStorageKey,
  rollMobGemDrops,
} from '../data/enchantmentGems';
import { ALLOY_RECIPES, MATERIALS } from '../data/materials';
import {
  createDefaultTownNpcs,
  generateRandomNpc,
  getRelationshipTierLabel,
  TOWN_NPC_ROLES,
  type GeneratedNpc,
  type NpcTraits,
} from '../data/npcParts';
import {
  aggregateSkillBonuses,
  getSkillResetGoldCost,
  getSkillSpentSp,
  isSkillNodeUnlocked,
  SKILL_NODE_BY_ID,
  type AggregatedSkillBonuses,
} from '../data/skillsTree';
import {
  BIOMES,
  DYNAMIC_MARKET_EVENTS,
  EXPEDITION_ZONES,
  GUILD_CONTRACTS,
  QUALITY_CLASSES,
} from '../data/systemsAndLore';
import type {
  Blueprint,
  BlueprintTier,
  DetailedExpeditionReport,
  ElementType,
  EnchantmentGemDropSummary,
  EquipmentTypeId,
  ExpeditionDispatchMode,
  ExpeditionFocus,
  ExpeditionZoneSpec,
  ExternalGuildId,
  GemLevel,
  MarketEventSpec,
  MaterialPurityId,
  ProvisionTierId,
  QualityClassId,
  RpgItemStats,
  SocketedGemEntry,
  WorkerRole,
} from '../types/wiki';
import {
  DEFAULT_CORE_STATION_TRANSFORMS,
  getShopInteriorBounds,
  SHOP_EXPANSION_TIERS,
  SHOP_FURNITURE_CATALOG,
  type CoreStationId,
  type ShopFurnitureKind,
  type StationTransform,
} from '../data/shopFurnitureCatalog';
import {
  computeRpgBaseValue,
  getQualityTierOrder,
  getRpgCategory,
} from '../utils/forgeSimulator';
import {
  getEmployeeRank,
  getGuildLevelFromXp,
  getMaxConcurrentExpeditions,
  getMaxPartySizeForGuildLevel,
  simulateSquadExpedition,
} from '../engine/expeditionEngine';
import { getProvisionTierById, getWorldBiomeById } from '../data/biomes';
import {
  clampShopPurity,
  computeToolQualityScore,
  rollGatheredMaterialPurity,
  type ShopMaterialPurityId,
} from '../utils/materialPurity';
import {
  applyProgressionXpGain,
  getBlueprintResearchXpCost,
  getGuildLevelSpReward,
} from '../utils/progressionXp';

export type TextureQuality = 256 | 512 | 1024;
export type TimeSpeed = 0 | 1 | 2;
export type CustomerArchetypeClass =
  | 'Warrior'
  | 'Rogue'
  | 'Mage'
  | 'Paladin'
  | 'Ranger'
  | 'Miner Captain';

export interface ActiveCustomerCommission {
  id: string;
  npc: GeneratedNpc;
  remainingMinutes: number; // starts at 60 (1 in-game hour before leaving)
  maxStayMinutes: number; // 60
  chatCount: number; // capped at 2 per visit
  giftGiven: boolean; // capped at 1 per visit
  expectedClass: CustomerArchetypeClass;
  title: string;
  blueprintId: string;
  blueprintName: string;
  typeId: EquipmentTypeId;
  requiredQty: number;
  deliveredGearIds: string[];
  minQualityTier: number;
  minQualityLabel: QualityClassId;
  minPrimaryStat: number;
  primaryStatName: string;
  maxWeightKg: number | null;
  desiredElement: ElementType | null;
  minDurability: number;
  minArmorPen?: number;
  minCritChance?: number;
  minCastSpeed?: number;
  minMiningPower?: number;
  minLifestealPct?: number;
  specializedSpecSummary?: string;
  loreNote: string;
  rewardGoldPerItem: number;
  bonusGoldOnCompletion: number;
  bonusFame: number;
  completed: boolean;
}

export type PurityBuckets = Record<MaterialPurityId, number>;

export interface VaultGearItem {
  id: string;
  blueprintId?: string;
  name: string;
  typeId: EquipmentTypeId;
  silhouette: string;
  tier: BlueprintTier;
  qualityClass: QualityClassId;
  primaryStatLabel: 'Attack' | 'Defense' | 'Arcane Power' | 'Forge Precision' | 'Mining Power';
  weightKg: number;
  power: number;
  durability: number;
  maxDurability: number;
  rpgStats: RpgItemStats;
  baseRpgStats?: RpgItemStats;
  basePower?: number;
  baseEstimatedValue?: number;
  socketedGems?: SocketedGemEntry[];
  emergedTraits: string[];
  slotColors?: string[];
  slotMaterialIds?: string[];
  materialCost: number;
  estimatedValue: number;
  auctionEligible: boolean;
  setId: string | null;
  source: 'forged' | 'purchased';
  createdDay: number;
  stockedOnShelf?: boolean;
  assignedToWorkerId?: string | null;
}

export interface HiredWorker {
  id: string;
  name: string;
  role: WorkerRole;
  level: number;
  xp: number;
  dailyWage: number;
  morale: number; // 0-100
  traits: NpcTraits;
  equippedPrimaryId: string | null;
  equippedArmorId: string | null;
  specialty: string;
  injuredDaysLeft?: number;
}

export interface HireCandidate {
  id: string;
  name: string;
  role: WorkerRole;
  level: number;
  hireCost: number;
  dailyWage: number;
  traits: NpcTraits;
  specialty: string;
}

export interface ActiveResearchProject {
  blueprintId: string;
  name: string;
  requiredEffort: number;
  accumulatedEffort: number;
  goldPaid: number;
  researchXpPaid: number;
  startedDay: number;
}

export interface RefiningJob {
  id: string;
  materialId: string;
  fromPurity: MaterialPurityId;
  toPurity: MaterialPurityId;
  qty: number;
  daysLeft: number;
}

export interface ActiveForgeJob {
  id: string;
  blueprintId: string;
  blueprintName: string;
  typeId: EquipmentTypeId;
  silhouette: string;
  tier: BlueprintTier;
  totalSeconds: number;
  remainingSeconds: number;
  vaultItem: VaultGearItem;
  fameGain: number;
  mainXpGain: number;
  typeXpGain: number;
  blueprintXpGain: number;
  newHammerTier?: number;
  slotColors: string[];
  slotMaterialIds: string[];
}

export interface CompletedForgePickup {
  id: string;
  blueprintId: string;
  blueprintName: string;
  typeId: EquipmentTypeId;
  vaultItem: VaultGearItem;
  fameGain: number;
  mainXpGain: number;
  typeXpGain: number;
  blueprintXpGain: number;
  newHammerTier?: number;
  completedAtMs: number;
}

export interface ActiveSmeltJob {
  id: string;
  recipeId: string;
  recipeName: string;
  outputMaterialId: string;
  outputQty: number;
  totalSeconds: number;
  remainingSeconds: number;
}

export interface CompletedSmeltNotice {
  id: string;
  recipeName: string;
  outputMaterialId: string;
  outputQty: number;
  remainingNoticeSec: number;
}

export interface DailyLedgerEntry {
  day: number;
  salesIncome: number;
  expeditionIncomeEstimate: number;
  wagesPaid: number;
  hearthFuelCost: number;
  charcoalUsed: number;
  researchEffortDone: number;
  completedResearchName: string | null;
  refinedCompletedCount: number;
  netCashflow: number;
  endingGold: number;
  lowTreasuryWarning: boolean;
}

export interface ExpeditionForecast {
  successChance: number;
  rareDropChance: number;
  levelVsDiffScore: number;
  gearPowerScore: number;
  gearRequirement: number;
  gearRequirementMet: boolean;
  unmetStatRequirements: string[];
  pityBonus: number;
  warningText: string | null;
}

export interface ExpeditionResultReport {
  id: string;
  day: number;
  zoneName: string;
  workerName: string;
  stance: 'cautious' | 'deep';
  success: boolean;
  rareDropped: boolean;
  rareItemName: string | null;
  gainedMaterials: { materialId: string; name: string; qty: number; purity: MaterialPurityId }[];
  gainedGems?: EnchantmentGemDropSummary[];
  durabilityLost: number;
  xpGained: number;
  leveledUp: boolean;
  newPityBonus: number;
  summary: string;
}

export interface PlayerLoadout {
  weaponId: string | null;
  armorId: string | null;
  offhandId: string | null;
  ringId: string | null;
  braceletId: string | null;
  necklaceId: string | null;
}

export interface PlayerXpState {
  mainXp: number;
  typeXp: Partial<Record<EquipmentTypeId, number>>;
  blueprintXp: Record<string, number>;
  mainProgress: number;
  typeProgress: Partial<Record<EquipmentTypeId, number>>;
  blueprintProgress: Record<string, number>;
  researchPoints: number;
  hammerTier: number;
}

export interface PlacedShopFurniture {
  id: string;
  catalogId: string;
  name: string;
  kind: ShopFurnitureKind;
  stationType?: StationType;
  x: number;
  z: number;
  rotY: number;
  slotCapacity: number;
  displayedGearIds: string[];
  linkedStationId?: string;
}

export interface WorkshopSynergies {
  hotAnvils: number;
  quenchedAnvils: number;
  fedFurnaces: number;
  southDisplays: number;
  quietDesks: number;
  noisyDesks: number;
  heatRetentionPct: number;
  temperPrecisionPct: number;
  haulingSavingsPct: number;
  shopTrafficPct: number;
  researchBonusPct: number;
}

export interface ActiveExpeditionSlot {
  id: string;
  biomeId: string;
  biomeName: string;
  focus: ExpeditionFocus;
  dispatchMode?: ExpeditionDispatchMode;
  externalGuildId?: ExternalGuildId;
  provisionTierId: ProvisionTierId;
  provisionName: string;
  withHazardSupplies: boolean;
  workerIds: string[];
  launchedDay: number;
  travelHoursRoundTrip?: number;
  onSiteDurationHours?: number;
  durationHours: number;
  hoursRemaining: number;
  totalGoldPaid: number;
}

export interface GameState {
  gold: number;
  fame: number;
  guildXp: number;
  guildLevel: number;
  day: number;
  xp: PlayerXpState;
  materials: Record<string, number>;
  materialPurities: Record<string, PurityBuckets>;
  gemInventory: Record<string, number>;
  unlockedBlueprintIds: string[];
  forgedBlueprintMaxQuality: Record<string, number>;
  activeResearch: ActiveResearchProject | null;
  researchQueue: ActiveResearchProject[];
  refiningJobs: RefiningJob[];
  gearVault: VaultGearItem[];
  workshopStations: PlacedStation[];
  workers: HiredWorker[];
  hireCandidates: HireCandidate[];
  expeditionPity: Record<string, number>;
  lastExpeditionReport: ExpeditionResultReport | null;
  activeExpeditions: ActiveExpeditionSlot[];
  lastDetailedExpeditionReport: DetailedExpeditionReport | null;
  detailedExpeditionHistory: DetailedExpeditionReport[];
  activeMarketEvent: {
    eventId: string;
    daysRemaining: number;
    rareShopMaterialIds: string[];
    rareShopStock: Record<string, number>;
  };
  guildStandings: Record<string, number>;
  completedContractIds: string[];
  playerSkillRanks: Record<string, number>;
  playerLoadout: PlayerLoadout;
  endlessDepthUnlocked: number;
  dailySalesTrack: number;
  lastLedger: DailyLedgerEntry | null;
  ledgerHistory: DailyLedgerEntry[];
  textureQuality: TextureQuality;
  textureQualityExplicit?: boolean;
  shopExpansionLevel: 0 | 1 | 2;
  coreStationTransforms: Record<CoreStationId, StationTransform>;
  shopFurniture: PlacedShopFurniture[];
  timeSpeed: TimeSpeed;
  shopClockMinutes: number; // 480 (08:00 AM) to 1320 (10:00 PM)
  customerSeed: number;
  activeCustomer: ActiveCustomerCommission;
  dailyNpcChats: Record<string, number>;
  dailyNpcGifts: Record<string, number>;
  townNpcTrust: Record<string, number>;
  townNpcs: GeneratedNpc[];
  activeForgeJob: ActiveForgeJob | null;
  completedForgePickup: CompletedForgePickup | null;
  heldGearId: string | null;
  activeSmeltJob: ActiveSmeltJob | null;
  completedSmeltNotice: CompletedSmeltNotice | null;
}

export const PURITY_ORDER: MaterialPurityId[] = [
  'Cracked',
  'Impure',
  'Standard',
  'Pure',
  'Radiant',
  'Primordial',
];

export function emptyPurityBuckets(): PurityBuckets {
  return {
    Cracked: 0,
    Impure: 0,
    Standard: 0,
    Pure: 0,
    Radiant: 0,
    Primordial: 0,
  };
}

function addGemUnits(
  gemInventory: Record<string, number>,
  gemId: string,
  level: GemLevel,
  qty: number
) {
  if (qty <= 0 || !ENCHANTMENT_GEM_BY_ID[gemId]) return;
  const key = gemStorageKey(gemId, level);
  gemInventory[key] = (gemInventory[key] ?? 0) + qty;
}

function consumeGemUnits(
  gemInventory: Record<string, number>,
  gemId: string,
  level: GemLevel,
  qty: number
): boolean {
  const key = gemStorageKey(gemId, level);
  const owned = gemInventory[key] ?? 0;
  if (owned < qty) return false;
  const next = owned - qty;
  if (next <= 0) {
    delete gemInventory[key];
  } else {
    gemInventory[key] = next;
  }
  return true;
}

export const DEFAULT_WORKSHOP_STATIONS: PlacedStation[] = [
  { id: 'bg-1', type: 'furnace', gx: 1, gz: 1, rotation: 0 },
  { id: 'bg-2', type: 'anvil', gx: 2, gz: 1, rotation: 0 },
  { id: 'bg-3', type: 'quench', gx: 3, gz: 1, rotation: 0 },
  { id: 'bg-4', type: 'crucible', gx: 1, gz: 2, rotation: 0 },
  { id: 'bg-5', type: 'silo', gx: 0, gz: 2, rotation: 1 },
  { id: 'bg-6', type: 'desk', gx: 6, gz: 1, rotation: 3 },
  { id: 'bg-7', type: 'shelf', gx: 2, gz: 6, rotation: 0 },
  { id: 'bg-8', type: 'pedestal', gx: 4, gz: 6, rotation: 0 },
  { id: 'bg-9', type: 'shelf', gx: 6, gz: 6, rotation: 0 },
];

const DEFAULT_STARTER_PURITIES: Record<string, Partial<PurityBuckets>> = {
  bog_iron: { Cracked: 4, Impure: 6, Standard: 4 },
  bronze: { Impure: 5, Standard: 5 },
  ashwood: { Impure: 4, Standard: 6 },
  boarhide: { Impure: 3, Standard: 5 },
  carbon_steel: { Impure: 3, Standard: 3 },
  ironbark: { Standard: 4 },
  wood_charcoal: { Standard: 12 },
  deep_coal: { Standard: 5 },
  limestone_flux: { Standard: 6 },
  cold_brine: { Standard: 6 },
};

function buildInitialMaterialMaps(): {
  materials: Record<string, number>;
  materialPurities: Record<string, PurityBuckets>;
} {
  const materials: Record<string, number> = {};
  const materialPurities: Record<string, PurityBuckets> = {};
  for (const [matId, partial] of Object.entries(DEFAULT_STARTER_PURITIES)) {
    const buckets = { ...emptyPurityBuckets(), ...partial };
    materialPurities[matId] = buckets;
    materials[matId] = PURITY_ORDER.reduce((sum, p) => sum + buckets[p], 0);
  }
  return { materials, materialPurities };
}

function addMaterialUnits(
  materials: Record<string, number>,
  purities: Record<string, PurityBuckets>,
  matId: string,
  qty: number,
  purity: MaterialPurityId = 'Standard'
) {
  if (qty <= 0) return;
  const currentBuckets = purities[matId] ? { ...purities[matId] } : emptyPurityBuckets();
  currentBuckets[purity] = (currentBuckets[purity] ?? 0) + qty;
  purities[matId] = currentBuckets;
  materials[matId] = PURITY_ORDER.reduce((sum, p) => sum + (currentBuckets[p] ?? 0), 0);
}

function consumeMaterialUnits(
  materials: Record<string, number>,
  purities: Record<string, PurityBuckets>,
  matId: string,
  qty: number,
  preferredPurity?: MaterialPurityId
): boolean {
  if (qty <= 0) return true;
  const totalOwned = materials[matId] ?? 0;
  if (totalOwned < qty) return false;

  const buckets = purities[matId]
    ? { ...purities[matId] }
    : { ...emptyPurityBuckets(), Standard: totalOwned };

  let remaining = qty;
  if (preferredPurity && buckets[preferredPurity] > 0) {
    const take = Math.min(remaining, buckets[preferredPurity]);
    buckets[preferredPurity] -= take;
    remaining -= take;
  }

  // Fallback draw from Standard -> Impure -> Cracked -> Pure -> Radiant -> Primordial
  const drawOrder: MaterialPurityId[] = [
    'Standard',
    'Impure',
    'Cracked',
    'Pure',
    'Radiant',
    'Primordial',
  ];
  for (const p of drawOrder) {
    if (remaining <= 0) break;
    const avail = buckets[p] ?? 0;
    if (avail > 0) {
      const take = Math.min(remaining, avail);
      buckets[p] -= take;
      remaining -= take;
    }
  }

  if (remaining > 0) return false;
  purities[matId] = buckets;
  materials[matId] = PURITY_ORDER.reduce((sum, p) => sum + (buckets[p] ?? 0), 0);
  return true;
}

export function synthesizeRpgStatsForItem(
  typeId: EquipmentTypeId,
  power: number,
  weightKg: number,
  qualityClass: QualityClassId
): { rpgStats: RpgItemStats; maxDurability: number } {
  const category = getRpgCategory(typeId);
  const qSpec = QUALITY_CLASSES.find((q) => q.id === qualityClass) ?? QUALITY_CLASSES[1];
  const maxDurability = Math.max(50, Math.round(80 + power * 0.5 + qSpec.tierOrder * 10));

  if (category === 'pickaxe') {
    return {
      maxDurability,
      rpgStats: {
        category: 'pickaxe',
        miningPower: Math.max(12, Math.round(power * 1.15)),
        gatherYieldPct: 12 + qSpec.tierOrder * 6,
        rareDropChancePct: 4 + qSpec.tierOrder * 2,
      },
    };
  }
  if (category === 'hammer') {
    return {
      maxDurability,
      rpgStats: {
        category: 'hammer',
        craftingSpeedPct: 10 + qSpec.tierOrder * 5,
        qualityBonusPct: 6 + qSpec.tierOrder * 4,
      },
    };
  }
  if (category === 'magic') {
    if (typeId === 'rings' || typeId === 'bracelets' || typeId === 'necklaces') {
      const minimalPower = Math.max(3, Math.min(18, Math.round(power * 0.45)));
      return {
        maxDurability,
        rpgStats: {
          category: 'magic',
          magicPower: minimalPower,
          castSpeed: Math.max(2, Math.min(8, 2 + Math.round(qSpec.tierOrder * 0.65))),
          manaCapacity: 8 + qSpec.tierOrder * 3,
          manaRegen: Number((0.4 + qSpec.tierOrder * 0.2).toFixed(1)),
        },
      };
    }
    return {
      maxDurability,
      rpgStats: {
        category: 'magic',
        magicPower: power,
        castSpeed: Math.max(6, Math.round(14 - weightKg * 2 + qSpec.tierOrder * 3)),
        manaCapacity: 28 + qSpec.tierOrder * 10,
        manaRegen: Number((2.5 + qSpec.tierOrder * 0.6).toFixed(1)),
        elementalDamage: { type: 'Arcane', amount: Math.max(4, Math.round(power * 0.28)) },
      },
    };
  }
  if (category === 'shield') {
    return {
      maxDurability,
      rpgStats: {
        category: 'shield',
        defense: Math.round(power * 0.9),
        magicResist: Math.round(power * 0.45),
        blockChance: Math.min(60, 18 + qSpec.tierOrder * 4),
        blockPower: Math.round(power * 1.1),
        dodgeMoveSpeed: -Math.round(Math.max(0, weightKg - 2.2) * 2),
        maxHealth: Math.round(20 + power * 0.8),
      },
    };
  }
  if (category === 'armor') {
    const isLight = typeId === 'light_armor' || typeId === 'cloaks';
    return {
      maxDurability,
      rpgStats: {
        category: 'armor',
        defense: power,
        magicResist: Math.round(power * (isLight ? 0.85 : 0.45)),
        dodgeMoveSpeed: isLight ? 14 + qSpec.tierOrder * 2 : Math.round((4.0 - weightKg) * 2),
        maxHealth: Math.round(24 + power * 1.05),
      },
    };
  }
  return {
    maxDurability,
    rpgStats: {
      category: 'weapon',
      attackPower: power,
      attackSpeed: Number(Math.max(0.65, Math.min(2.1, 1.45 - (weightKg - 1.5) * 0.14)).toFixed(2)),
      critChance: Math.min(45, 7 + qSpec.tierOrder * 2),
      critDamage: 150 + qSpec.tierOrder * 8,
      armorPen: 8 + qSpec.tierOrder * 3,
      range: typeId === 'spears' ? 3.1 : typeId === 'bows' || typeId === 'crossbows' ? 18 : 1.5,
    },
  };
}

function hydrateVaultItem(raw: Partial<VaultGearItem> & { id: string; name: string; typeId: EquipmentTypeId | 'jewelry' }): VaultGearItem {
  const safeTypeId: EquipmentTypeId =
    (raw.typeId as string) === 'jewelry' ? 'necklaces' : (raw.typeId as EquipmentTypeId) ?? 'longswords';
  const power = typeof raw.power === 'number' ? raw.power : 20;
  const weightKg = typeof raw.weightKg === 'number' ? raw.weightKg : 1.8;
  const qualityClass: QualityClassId = raw.qualityClass ?? 'Common';
  const synth = synthesizeRpgStatsForItem(safeTypeId, power, weightKg, qualityClass);
  const maxDur = typeof raw.maxDurability === 'number' ? raw.maxDurability : synth.maxDurability;
  const dur = typeof raw.durability === 'number' ? Math.min(maxDur, raw.durability) : maxDur;
  const baseRpgStats = raw.baseRpgStats;
  const basePower = typeof raw.basePower === 'number' ? raw.basePower : undefined;
  const baseEstimatedValue =
    typeof raw.baseEstimatedValue === 'number' ? raw.baseEstimatedValue : undefined;
  const socketedGems = Array.isArray(raw.socketedGems) ? raw.socketedGems : undefined;
  const activeSocketed = (socketedGems ?? []).filter((s): s is SocketedGemEntry => Boolean(s));

  let resolvedRpgStats = raw.rpgStats ?? synth.rpgStats;
  let resolvedPower = power;
  let resolvedEstimatedValue =
    typeof raw.estimatedValue === 'number' ? raw.estimatedValue : 45;

  if (
    baseRpgStats &&
    typeof basePower === 'number' &&
    typeof baseEstimatedValue === 'number' &&
    activeSocketed.length > 0
  ) {
    const applied = applyGemsToStatsAndPower({
      baseRpgStats,
      basePower,
      baseEstimatedValue,
      primaryStatLabel: raw.primaryStatLabel ?? 'Attack',
      socketedGems: activeSocketed,
      typeId: safeTypeId,
    });
    resolvedRpgStats = applied.rpgStats;
    resolvedPower = applied.power;
    resolvedEstimatedValue = applied.estimatedValue;
  }

  return {
    id: raw.id,
    blueprintId: raw.blueprintId,
    name: raw.name,
    typeId: safeTypeId,
    silhouette: raw.silhouette ?? 'Standard',
    tier: raw.tier ?? 'Apprentice',
    qualityClass,
    primaryStatLabel: raw.primaryStatLabel ?? 'Attack',
    weightKg,
    power: resolvedPower,
    durability: dur,
    maxDurability: maxDur,
    rpgStats: resolvedRpgStats,
    baseRpgStats,
    basePower,
    baseEstimatedValue,
    socketedGems,
    emergedTraits: Array.isArray(raw.emergedTraits) ? raw.emergedTraits : ['Workshop Temper'],
    slotColors: Array.isArray(raw.slotColors) ? raw.slotColors : undefined,
    slotMaterialIds: Array.isArray(raw.slotMaterialIds) ? raw.slotMaterialIds : undefined,
    materialCost: typeof raw.materialCost === 'number' ? raw.materialCost : 25,
    estimatedValue: resolvedEstimatedValue,
    auctionEligible: Boolean(raw.auctionEligible),
    setId: raw.setId ?? null,
    source: raw.source ?? 'forged',
    createdDay: typeof raw.createdDay === 'number' ? raw.createdDay : 1,
    stockedOnShelf: Boolean(raw.stockedOnShelf),
    assignedToWorkerId: raw.assignedToWorkerId ?? null,
  };
}

export interface BlueprintResearchPrereqStatus {
  ok: boolean;
  reason: string | null;
  prereqBlueprint: Blueprint | null;
  prereqUnlocked: boolean;
  requiredParentQuality: QualityClassId | null;
  parentMaxOrder: number;
  requiredParentOrder: number;
  parentQualityMet: boolean;
  currentMainXp: number;
  requiredMainXp: number;
  mainXpOk: boolean;
  currentTypeXp: number;
  requiredTypeXp: number;
  typeXpOk: boolean;
  currentResearchXp: number;
  requiredResearchXp: number;
  researchXpOk: boolean;
}

export function checkBlueprintResearchPrereqs(
  bp: Blueprint,
  state: GameState
): BlueprintResearchPrereqStatus {
  const prereqBlueprint = bp.researchCost.prerequisiteName
    ? ALL_BLUEPRINTS.find((b) => b.name === bp.researchCost.prerequisiteName) ?? null
    : null;
  const prereqUnlocked = !prereqBlueprint || state.unlockedBlueprintIds.includes(prereqBlueprint.id);
  const requiredParentQuality = bp.requiredParentQuality ?? null;
  const requiredParentOrder = requiredParentQuality
    ? getQualityTierOrder(requiredParentQuality)
    : 0;
  const parentMaxOrder = prereqBlueprint
    ? state.forgedBlueprintMaxQuality[prereqBlueprint.id] ?? 0
    : 0;
  const parentQualityMet =
    !requiredParentQuality || !prereqBlueprint || parentMaxOrder >= requiredParentOrder;

  const currentMainXp = state.xp.mainXp;
  const requiredMainXp = bp.requiredMainXpLevel;
  const mainXpOk = currentMainXp >= requiredMainXp;

  const currentTypeXp = state.xp.typeXp[bp.typeId] ?? 0;
  const requiredTypeXp = bp.requiredTypeXpLevel;
  const typeXpOk = currentTypeXp >= requiredTypeXp;

  const sb = aggregateSkillBonuses(state.playerSkillRanks);
  const currentResearchXp = state.xp.researchPoints;
  const baseRequiredSp =
    bp.researchCost.xpPoints ?? getBlueprintResearchXpCost(bp.tier, bp.isStarter);
  const requiredResearchXp =
    bp.isStarter || baseRequiredSp <= 0
      ? 0
      : Math.max(1, Math.round(baseRequiredSp * Math.max(0.5, 1 - sb.researchSpDiscountPct / 100)));
  const researchXpOk = currentResearchXp >= requiredResearchXp;

  const reasons: string[] = [];
  if (!prereqUnlocked && prereqBlueprint) {
    reasons.push(`Unlock "${prereqBlueprint.name}" first`);
  }
  if (prereqUnlocked && !parentQualityMet && prereqBlueprint && requiredParentQuality) {
    reasons.push(`Forge "${prereqBlueprint.name}" at ${requiredParentQuality}+ quality`);
  }
  if (!mainXpOk) {
    reasons.push(`Main Lv ${requiredMainXp} (now ${currentMainXp})`);
  }
  if (!typeXpOk) {
    reasons.push(`${bp.typeName} Lv ${requiredTypeXp} (now ${currentTypeXp})`);
  }
  if (!researchXpOk) {
    reasons.push(`${requiredResearchXp} Skill Points (now ${currentResearchXp} SP)`);
  }

  return {
    ok: prereqUnlocked && parentQualityMet && mainXpOk && typeXpOk && researchXpOk,
    reason: reasons.length > 0 ? `Locked: ${reasons.join(' · ')}.` : null,
    prereqBlueprint,
    prereqUnlocked,
    requiredParentQuality,
    parentMaxOrder,
    requiredParentOrder,
    parentQualityMet,
    currentMainXp,
    requiredMainXp,
    mainXpOk,
    currentTypeXp,
    requiredTypeXp,
    typeXpOk,
    currentResearchXp,
    requiredResearchXp,
    researchXpOk,
  };
}

function stationDistance(a: PlacedStation, b: PlacedStation): number {
  return Math.hypot(a.gx - b.gx, a.gz - b.gz);
}

export function computeWorkshopSynergies(
  stations: PlacedStation[],
  shopFurniture: PlacedShopFurniture[] = [],
  expansionLevel: 0 | 1 | 2 = 0,
  gearVault: VaultGearItem[] = []
): WorkshopSynergies {
  const furnaces = stations.filter((s) => s.type === 'furnace');
  const anvils = stations.filter((s) => s.type === 'anvil');
  const quenches = stations.filter((s) => s.type === 'quench');
  const crucibles = stations.filter((s) => s.type === 'crucible');
  const silos = stations.filter((s) => s.type === 'silo');
  const desks = stations.filter((s) => s.type === 'desk');
  const shopItems = stations.filter((s) => s.type === 'shelf' || s.type === 'pedestal');

  const hotAnvils = anvils.filter((a) => furnaces.some((f) => stationDistance(a, f) <= 1.5)).length;
  const quenchedAnvils = anvils.filter((a) =>
    quenches.some((q) => stationDistance(a, q) <= 1.5)
  ).length;
  const fedFurnaces = [...furnaces, ...crucibles].filter((h) =>
    silos.some((s) => stationDistance(h, s) <= 2.1)
  ).length;
  const southDisplays = shopItems.filter((d) => d.gz >= 5).length;

  const furnitureTraffic = shopFurniture.reduce((sum, f) => {
    const spec = SHOP_FURNITURE_CATALOG.find((c) => c.id === f.catalogId);
    const displayedCount = f.displayedGearIds.filter(Boolean).length;
    const epicBoost = f.displayedGearIds.reduce((acc, gId) => {
      const g = gearVault.find((v) => v.id === gId);
      return acc + (g?.auctionEligible ? 4 : 0);
    }, 0);
    return sum + (spec?.trafficBonusPct ?? 0) + displayedCount * 6 + epicBoost;
  }, 0);
  const expSpec = SHOP_EXPANSION_TIERS[expansionLevel];

  let quietDesks = 0;
  let noisyDesks = 0;
  desks.forEach((d) => {
    const nearAnvil = anvils.some((a) => stationDistance(a, d) < 2.5);
    if (nearAnvil) noisyDesks += 1;
    else quietDesks += 1;
  });

  return {
    hotAnvils,
    quenchedAnvils,
    fedFurnaces,
    southDisplays,
    quietDesks,
    noisyDesks,
    heatRetentionPct: hotAnvils * 12,
    temperPrecisionPct: quenchedAnvils * 10,
    haulingSavingsPct: Math.min(45, fedFurnaces * 15),
    shopTrafficPct: southDisplays * 18 + furnitureTraffic + (expSpec?.trafficBonusPct ?? 0),
    researchBonusPct: quietDesks * 15 - noisyDesks * 10,
  };
}

function rollRareShopRotation(daySeed: number): {
  rareShopMaterialIds: string[];
  rareShopStock: Record<string, number>;
} {
  const tier2Mats = MATERIALS.filter((m) => m.shopTier === 2 && m.shopAvailable);
  const picks: string[] = [];
  const stock: Record<string, number> = {};
  const count = Math.min(4, tier2Mats.length);
  for (let i = 0; i < count; i++) {
    const idx = (daySeed * 5 + i * 3) % tier2Mats.length;
    const mat = tier2Mats[idx];
    if (!picks.includes(mat.id)) {
      picks.push(mat.id);
      stock[mat.id] = 2 + ((daySeed + i) % 3); // 2 to 4 units max per rotation
    }
  }
  return { rareShopMaterialIds: picks, rareShopStock: stock };
}

function generateHirePool(day: number, guildLevel = 1): HireCandidate[] {
  const specs: { role: WorkerRole; specialty: string; baseWage: number; hireCost: number }[] = [
    { role: 'blacksmith', specialty: 'Heat Discipline & Hammerwork', baseWage: 24, hireCost: 110 },
    { role: 'merchant', specialty: 'Noble Appraisals & Auction Haggling', baseWage: 22, hireCost: 105 },
    { role: 'miner', specialty: 'Deep-Seam Spotting & Vein Bracing', baseWage: 20, hireCost: 90 },
    { role: 'hunter', specialty: 'Beast Tracking & Core Extraction', baseWage: 25, hireCost: 120 },
  ];
  return specs.map((s, idx) => {
    const npcRole =
      s.role === 'miner'
        ? 'Miner'
        : s.role === 'hunter'
        ? 'Hunter'
        : s.role === 'merchant'
        ? 'Independent Merchant'
        : 'Hired Employee';
    const npc = generateRandomNpc(npcRole);

    // Scale candidate ranks cleanly alongside Guild Level while always offering affordable Rookies too
    let level = 1 + ((day + idx) % 4);
    if (guildLevel >= 32 && idx >= 2) {
      level = idx === 3 ? 36 + ((day + idx) % 5) : 24 + ((day + idx) % 6);
    } else if (guildLevel >= 20 && idx >= 2) {
      level = idx === 3 ? 23 + ((day + idx) % 5) : 13 + ((day + idx) % 6);
    } else if (guildLevel >= 9 && idx >= 2) {
      level = idx === 3 ? 11 + ((day + idx) % 4) : 5 + ((day + idx) % 5);
    } else if (guildLevel >= 5 && idx >= 2) {
      level = 3 + ((day + idx) % 4);
    }

    const rank = getEmployeeRank(level);
    return {
      id: `cand_${day}_${s.role}_${idx}`,
      name: npc.name,
      role: s.role,
      level,
      hireCost: Math.round((s.hireCost + (level - 1) * 32) * rank.wageMultiplier),
      dailyWage: Math.round(s.baseWage + (level - 1) * 3.5),
      traits: npc.traits,
      specialty: `${rank.label} · ${s.specialty}`,
    };
  });
}

function createStarterWorkers(): HiredWorker[] {
  const minerNpc = generateRandomNpc('Miner');
  const hunterNpc = generateRandomNpc('Hunter');
  return [
    {
      id: 'worker_starter_miner',
      name: minerNpc.name,
      role: 'miner',
      level: 2,
      xp: 0,
      dailyWage: 18,
      morale: 85,
      traits: minerNpc.traits,
      equippedPrimaryId: null,
      equippedArmorId: null,
      specialty: 'Quarry Veteran (+Ore Yield)',
    },
    {
      id: 'worker_starter_hunter',
      name: hunterNpc.name,
      role: 'hunter',
      level: 2,
      xp: 0,
      dailyWage: 20,
      morale: 85,
      traits: hunterNpc.traits,
      equippedPrimaryId: null,
      equippedArmorId: null,
      specialty: 'Fringe Tracker (+Hide & Core Drops)',
    },
  ];
}

export function evaluateExpeditionForecast(
  worker: HiredWorker,
  zone: ExpeditionZoneSpec,
  stance: 'cautious' | 'deep',
  gearVault: VaultGearItem[],
  marketEvent: MarketEventSpec | null,
  pityBonus: number
): ExpeditionForecast {
  const primaryGear = worker.equippedPrimaryId
    ? gearVault.find((g) => g.id === worker.equippedPrimaryId) ?? null
    : null;
  const armorGear = worker.equippedArmorId
    ? gearVault.find((g) => g.id === worker.equippedArmorId) ?? null
    : null;

  const primaryBroken = primaryGear ? primaryGear.durability <= 0 : false;
  const armorBroken = armorGear ? armorGear.durability <= 0 : false;

  const pickStats = primaryGear && !primaryBroken ? primaryGear.rpgStats : null;
  const weapStats = primaryGear && !primaryBroken ? primaryGear.rpgStats : null;
  const armStats = armorGear && !armorBroken ? armorGear.rpgStats : null;

  let gearPowerScore = 8; // bare hands baseline
  let gearRareBonus = 0;
  if (worker.role === 'miner') {
    gearPowerScore =
      (pickStats?.miningPower ?? 8) +
      (armStats ? Math.round((armStats.defense ?? 0) * 0.45) : 0);
    gearRareBonus = pickStats?.rareDropChancePct ?? 0;
  } else {
    const weapScore = weapStats
      ? (weapStats.attackPower ?? weapStats.magicPower ?? 10) +
        (weapStats.attackSpeed ?? 1) * 8 +
        (weapStats.critChance ?? 5) * 0.4
      : 8;
    const armScore = armStats
      ? (armStats.defense ?? 0) * 0.7 + (armStats.maxHealth ?? 0) * 0.15
      : 0;
    gearPowerScore = Math.round(weapScore + armScore);
    gearRareBonus = weapStats
      ? Math.round((weapStats.critChance ?? 5) * 0.35 + (weapStats.elementalDamage ? 4 : 0))
      : 0;
  }

  const unmetStatRequirements: string[] = [];
  if (worker.role === 'miner' && zone.minMiningPower !== undefined) {
    const curMine = pickStats?.miningPower ?? 8;
    if (curMine < zone.minMiningPower) {
      unmetStatRequirements.push(
        `Needs ${zone.minMiningPower}+ Mining Power (now ${curMine})`
      );
    }
  }
  if (worker.role === 'hunter' && zone.minAttackPower !== undefined) {
    const curAtk = Math.max(weapStats?.attackPower ?? 0, weapStats?.magicPower ?? 0, 8);
    if (curAtk < zone.minAttackPower) {
      unmetStatRequirements.push(
        `Needs ${zone.minAttackPower}+ Attack Power (now ${curAtk})`
      );
    }
  }
  if (worker.role === 'hunter' && zone.minArmorPen !== undefined) {
    const curPen = weapStats?.armorPen ?? 0;
    if (curPen < zone.minArmorPen) {
      unmetStatRequirements.push(
        `Needs ${zone.minArmorPen}%+ Armor Pen (now ${curPen}%)`
      );
    }
  }
  if (zone.minDefense !== undefined && zone.minDefense > 0) {
    const curDef = armStats?.defense ?? 0;
    if (curDef < zone.minDefense) {
      unmetStatRequirements.push(
        `Needs ${zone.minDefense}+ Armor Defense (now ${curDef})`
      );
    }
  }

  const levelVsDiffScore = Math.round(worker.level * 11 - zone.difficulty);
  const gearRequirement = zone.hardnessOrDangerReq;
  const gearRequirementMet =
    gearPowerScore >= gearRequirement && unmetStatRequirements.length === 0;

  const gearDelta = gearPowerScore - gearRequirement;
  const stanceSuccessShift = stance === 'cautious' ? 14 : -10;
  const stanceRareShift = stance === 'deep' ? 7 : 0;
  const marketRiskShift =
    worker.role === 'miner' && marketEvent ? marketEvent.minerRiskDelta : 0;

  let rawSuccess =
    66 +
    levelVsDiffScore * 0.65 +
    (gearDelta >= 0 ? Math.min(24, gearDelta * 0.45) : gearDelta * 1.15) +
    stanceSuccessShift -
    marketRiskShift +
    (worker.morale - 65) * 0.15;

  if (!gearRequirementMet) {
    rawSuccess = Math.min(rawSuccess, unmetStatRequirements.length > 0 ? 26 : 38);
  }

  const successChance = Math.max(8, Math.min(97, Math.round(rawSuccess)));
  const rareDropChance = Math.max(
    4,
    Math.min(88, Math.round(zone.rareDropBaseRate + pityBonus + gearRareBonus + stanceRareShift))
  );

  let warningText: string | null = null;
  if (primaryBroken || armorBroken) {
    warningText = 'Equipped gear has 0 Durability! Repair it in the Vault before dispatching.';
  } else if (unmetStatRequirements.length > 0) {
    warningText = `Zone Gear Gate Locked: ${unmetStatRequirements.join(' · ')}. Research & forge higher-tier blueprints!`;
  } else if (!gearRequirementMet) {
    warningText =
      worker.role === 'miner'
        ? `Mining Power (${gearPowerScore}) is below vein hardness (${gearRequirement}). Forge/equip a stronger Pickaxe!`
        : `Combat Readiness (${gearPowerScore}) is below beast threat (${gearRequirement}). Equip better Weapon & Armor!`;
  } else if (levelVsDiffScore < -15) {
    warningText = `${worker.name} (Lv ${worker.level}) is under-leveled for Diff ${zone.difficulty}. Consider Cautious stance.`;
  }

  return {
    successChance,
    rareDropChance,
    levelVsDiffScore,
    gearPowerScore,
    gearRequirement,
    gearRequirementMet,
    unmetStatRequirements,
    pityBonus,
    warningText,
  };
}

const CLASS_COMMISSION_CONFIG: Record<
  CustomerArchetypeClass,
  {
    typeIds: EquipmentTypeId[];
    titles: string[];
    elements: (ElementType | null)[];
    weightCapBase: number | null;
    notes: string[];
  }
> = {
  Warrior: {
    typeIds: ['longswords', 'greatswords', 'axes', 'warhammers', 'chestplates', 'shields'],
    titles: ['Frontline Vanguard Contract', 'Siege Breakers Armament', 'Mercenary Company Requisition'],
    elements: [null, 'Fire', 'Lightning'],
    weightCapBase: null,
    notes: ['Needs heavy stopping power to break armored raiders on the border road.'],
  },
  Rogue: {
    typeIds: ['daggers', 'shortswords', 'bows', 'light_armor', 'cloaks'],
    titles: ['Shadow Scout Silent Order', 'Nightwatch Outfitting', 'Swift Blade Commission'],
    elements: [null, 'Poison', 'Ice'],
    weightCapBase: 1.9,
    notes: ['Demands nimble, low-weight gear that keeps dodge and critical strike speed high.'],
  },
  Mage: {
    typeIds: ['orbs', 'staves', 'rings', 'bracelets', 'necklaces', 'cloaks'],
    titles: ['Crimson Arcanum Conduit', 'Spellweaver Focus Order', 'Elemental Channeling Request'],
    elements: ['Fire', 'Ice', 'Arcane', 'Lightning'],
    weightCapBase: 1.6,
    notes: ['Requires clean arcane resonance and light balance for uninterrupted spellcasting.'],
  },
  Paladin: {
    typeIds: ['longswords', 'spears', 'shields', 'helmets', 'chestplates'],
    titles: ['Crown Garrison Patrol Supply', 'Bastion Guard Requisition', 'Border Fort Arms Order'],
    elements: [null, 'Fire', 'Arcane'],
    weightCapBase: null,
    notes: ['Inspects durability carefully before issuing arms to garrison squads.'],
  },
  Ranger: {
    typeIds: ['bows', 'crossbows', 'spears', 'shortswords', 'light_armor'],
    titles: ['Frontier Stalker Kit', 'Frostpeak Hunt Outfitting', 'Timberline Watch Order'],
    elements: [null, 'Ice', 'Poison'],
    weightCapBase: 2.5,
    notes: ['Outfitting a hunting party—values reliable reach, crit precision, and mobility.'],
  },
  'Miner Captain': {
    typeIds: ['pickaxes', 'helmets', 'warhammers', 'greaves'],
    titles: ['Deep-Seam Quarry Outfitting', 'Excavation Crew Requisition', 'Hard-Rock Vein Order'],
    elements: [null, 'Fire'],
    weightCapBase: null,
    notes: ['Seeks reinforced tools and headgear built to survive collapsing shafts.'],
  },
};

export function formatShopClock(minutes: number): string {
  const clamped = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
}

export function generateCustomerCommission(
  day: number,
  seed: number,
  unlockedIds: string[],
  fame = 0
): ActiveCustomerCommission {
  const npc = generateRandomNpc('Customer / Adventurer');
  const classes: CustomerArchetypeClass[] = [
    'Warrior',
    'Rogue',
    'Mage',
    'Paladin',
    'Ranger',
    'Miner Captain',
  ];
  const expectedClass = classes[Math.abs(seed + day) % classes.length];
  const cfg = CLASS_COMMISSION_CONFIG[expectedClass];

  // As Workshop Fame rises, patrons specifically seek researched patterns & high-tier silhouettes
  const unlockedSet = new Set(unlockedIds);
  const desiredTiers: BlueprintTier[] =
    fame >= 320
      ? ['Veteran', 'Master', 'Journeyman']
      : fame >= 160
      ? ['Journeyman', 'Veteran', 'Apprentice']
      : fame >= 60
      ? ['Apprentice', 'Journeyman']
      : ['Starter', 'Apprentice'];

  const fameTierPool = ALL_BLUEPRINTS.filter(
    (b) => cfg.typeIds.includes(b.typeId) && desiredTiers.includes(b.tier)
  );
  const unlockedHighPool = ALL_BLUEPRINTS.filter(
    (b) => cfg.typeIds.includes(b.typeId) && unlockedSet.has(b.id) && (!b.isStarter || fame < 80)
  );
  const iconicKeywords = ['flamberge', 'bodkin', 'arcane orb', 'astrolabe', 'runic', 'warhammer', 'halberd', 'rapier'];
  const iconicPool = fameTierPool.filter((b) =>
    iconicKeywords.some((kw) => b.name.toLowerCase().includes(kw) || b.silhouette.toLowerCase().includes(kw))
  );

  const candidates =
    fame >= 120 && iconicPool.length > 0 && Math.abs(seed) % 2 === 0
      ? iconicPool
      : unlockedHighPool.length > 0 && Math.abs(seed) % 3 !== 0
      ? unlockedHighPool
      : fameTierPool.length > 0
      ? fameTierPool
      : ALL_BLUEPRINTS.filter((b) => cfg.typeIds.includes(b.typeId));

  const bp = candidates[Math.abs(seed * 7 + day * 3) % candidates.length] ?? ALL_BLUEPRINTS[0];

  const multiEligible =
    bp.typeId === 'daggers' ||
    bp.typeId === 'shortswords' ||
    bp.typeId === 'spears' ||
    bp.typeId === 'axes' ||
    bp.typeId === 'bows' ||
    bp.typeId === 'pickaxes' ||
    bp.typeId === 'shields';
  const requiredQty = multiEligible
    ? Math.abs(seed) % 5 === 0
      ? 3
      : Math.abs(seed) % 2 === 0
      ? 2
      : 1
    : 1;

  const minQualityTier =
    fame >= 320 && (bp.tier === 'Veteran' || bp.tier === 'Master' || bp.tier === 'Mythic')
      ? 4 // Very Rare+
      : fame >= 160 || day >= 8
      ? 3 // Rare+
      : fame >= 60 || day >= 3
      ? 2 // Uncommon+
      : 1;
  const qSpec = QUALITY_CLASSES.find((q) => q.tierOrder === minQualityTier) ?? QUALITY_CLASSES[1];

  const midBasePower = Math.round((bp.basePowerMin + bp.basePowerMax) / 2);
  const minPrimaryStat = Math.min(
    bp.statCeilings.primaryStatMax,
    Math.max(10, Math.round(midBasePower * (0.9 + minQualityTier * 0.08)))
  );
  const maxWeightKg = cfg.weightCapBase
    ? Number(Math.max(cfg.weightCapBase, bp.baseVolume * 1.18).toFixed(2))
    : null;
  const desiredElement =
    bp.slotSpecs.some((s) => s.kind === 'monster_core' || s.kind === 'gemstone' || s.kind === 'runic') &&
    (fame >= 80 || day >= 2 || expectedClass === 'Mage')
      ? cfg.elements[Math.abs(seed + 2) % cfg.elements.length]
      : null;
  const minDurability = expectedClass === 'Paladin' || expectedClass === 'Miner Captain' ? 85 : 70;

  // Specialized RPG stat thresholds for Fame-scaled high-end buyers
  let minArmorPen: number | undefined;
  let minCritChance: number | undefined;
  let minCastSpeed: number | undefined;
  let minMiningPower: number | undefined;
  let minLifestealPct: number | undefined;
  const specTags: string[] = [];

  if (fame >= 90) {
    if (
      (expectedClass === 'Warrior' || expectedClass === 'Paladin') &&
      (bp.typeId === 'warhammers' || bp.typeId === 'axes' || bp.typeId === 'crossbows' || bp.typeId === 'longswords')
    ) {
      minArmorPen = bp.tier === 'Veteran' || bp.tier === 'Master' ? 22 : 14;
      specTags.push(`Armor Pen ≥ ${minArmorPen}%`);
    } else if (
      (expectedClass === 'Rogue' || expectedClass === 'Ranger') &&
      (bp.typeId === 'daggers' || bp.typeId === 'bows' || bp.typeId === 'crossbows' || bp.typeId === 'shortswords')
    ) {
      minCritChance = bp.tier === 'Veteran' || bp.tier === 'Master' ? 16 : 11;
      specTags.push(`Crit ≥ ${minCritChance}%`);
    } else if (
      expectedClass === 'Mage' &&
      (bp.typeId === 'orbs' || bp.typeId === 'staves')
    ) {
      minCastSpeed = bp.tier === 'Veteran' || bp.tier === 'Master' ? 16 : 10;
      specTags.push(`Cast Speed ≥ +${minCastSpeed}%`);
    } else if (expectedClass === 'Miner Captain' && bp.typeId === 'pickaxes') {
      minMiningPower = Math.min(bp.statCeilings.miningPowerMax ?? bp.statCeilings.primaryStatMax, minPrimaryStat);
      specTags.push(`Mining Power ≥ ${minMiningPower}`);
    }
    if (fame >= 240 && bp.slotSpecs.some((s) => s.kind === 'monster_core') && Math.abs(seed) % 4 === 0) {
      minLifestealPct = 2;
      specTags.push('Lifesteal ≥ 2%');
    }
  }

  const rewardGoldPerItem = Math.max(
    75,
    Math.round(
      75 +
        bp.difficulty * 9.5 +
        minQualityTier * 54 +
        (desiredElement ? 45 : 0) +
        specTags.length * 42
    )
  );
  const bonusGoldOnCompletion = Math.round(rewardGoldPerItem * requiredQty * (requiredQty > 1 ? 0.38 : 0.25));
  const bonusFame = 12 + requiredQty * 5 + minQualityTier * 5 + (bp.tier === 'Veteran' || bp.tier === 'Master' ? 8 : 0);

  return {
    id: `comm_${day}_${seed}_${Date.now().toString(36).slice(-4)}`,
    npc,
    remainingMinutes: 60,
    maxStayMinutes: 60,
    chatCount: 0,
    giftGiven: false,
    expectedClass,
    title: cfg.titles[Math.abs(seed) % cfg.titles.length],
    blueprintId: bp.id,
    blueprintName: bp.name,
    typeId: bp.typeId,
    requiredQty,
    deliveredGearIds: [],
    minQualityTier,
    minQualityLabel: qSpec.id,
    minPrimaryStat,
    primaryStatName: bp.primaryStatLabel,
    maxWeightKg,
    desiredElement,
    minDurability,
    minArmorPen,
    minCritChance,
    minCastSpeed,
    minMiningPower,
    minLifestealPct,
    specializedSpecSummary: specTags.length > 0 ? specTags.join(' · ') : undefined,
    loreNote:
      fame >= 140
        ? `At Fame ${fame}, ${expectedClass} patrons seek specialized ${bp.tier} patterns (${bp.name}). ${cfg.notes[0]}`
        : cfg.notes[0],
    rewardGoldPerItem,
    bonusGoldOnCompletion,
    bonusFame,
    completed: false,
  };
}

export function evaluateCommissionItemMatch(
  item: VaultGearItem,
  commission: ActiveCustomerCommission
): {
  canDeliver: boolean;
  exactBlueprint: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  if (item.assignedToWorkerId) {
    reasons.push('Equipped on Crew');
  }
  const exactBlueprint =
    item.blueprintId === commission.blueprintId ||
    item.name.toLowerCase().includes(commission.blueprintName.toLowerCase());
  if (!exactBlueprint && item.typeId !== commission.typeId) {
    reasons.push(`Needs ${commission.blueprintName} (${commission.typeId})`);
  }
  const qSpec = QUALITY_CLASSES.find((q) => q.id === item.qualityClass);
  const qTier = qSpec?.tierOrder ?? 0;
  if (qTier < commission.minQualityTier) {
    reasons.push(`Quality ${item.qualityClass} < ${commission.minQualityLabel}`);
  }
  if (item.power < commission.minPrimaryStat) {
    reasons.push(`${commission.primaryStatName} ${item.power} < ${commission.minPrimaryStat}`);
  }
  if (commission.maxWeightKg !== null && item.weightKg > commission.maxWeightKg) {
    reasons.push(`Weight ${item.weightKg}kg > ${commission.maxWeightKg}kg`);
  }
  if (item.durability < commission.minDurability) {
    reasons.push(`Durability ${item.durability} < ${commission.minDurability}`);
  }
  if (
    commission.desiredElement &&
    item.rpgStats.elementalDamage?.type !== commission.desiredElement
  ) {
    reasons.push(`Needs ${commission.desiredElement} socket affix`);
  }
  if (
    commission.minArmorPen !== undefined &&
    (item.rpgStats.armorPen ?? 0) < commission.minArmorPen
  ) {
    reasons.push(`Armor Pen ${item.rpgStats.armorPen ?? 0}% < ${commission.minArmorPen}%`);
  }
  if (
    commission.minCritChance !== undefined &&
    (item.rpgStats.critChance ?? 0) < commission.minCritChance
  ) {
    reasons.push(`Crit ${item.rpgStats.critChance ?? 0}% < ${commission.minCritChance}%`);
  }
  if (
    commission.minCastSpeed !== undefined &&
    (item.rpgStats.castSpeed ?? 0) < commission.minCastSpeed
  ) {
    reasons.push(`Cast Speed +${item.rpgStats.castSpeed ?? 0}% < +${commission.minCastSpeed}%`);
  }
  if (
    commission.minMiningPower !== undefined &&
    (item.rpgStats.miningPower ?? 0) < commission.minMiningPower
  ) {
    reasons.push(`Mining Power ${item.rpgStats.miningPower ?? 0} < ${commission.minMiningPower}`);
  }
  if (
    commission.minLifestealPct !== undefined &&
    (item.rpgStats.lifestealPct ?? 0) < commission.minLifestealPct
  ) {
    reasons.push(`Lifesteal ${item.rpgStats.lifestealPct ?? 0}% < ${commission.minLifestealPct}%`);
  }

  return {
    canDeliver: reasons.length === 0,
    exactBlueprint,
    reasons,
  };
}

const UNIFIED_STORAGE_KEY = 'ember_anvil_gamestate_v1';
const LEGACY_MIGRATED_FLAG_KEY = 'ember_anvil_legacy_migrated_v1';
const STARTER_IDS = STARTER_BLUEPRINTS.map((b) => b.id);

export function createDefaultGameState(): GameState {
  const { materials, materialPurities } = buildInitialMaterialMaps();
  const initialRotation = rollRareShopRotation(1);

  return {
    gold: 480,
    fame: 120,
    guildXp: 0,
    guildLevel: 1,
    day: 1,
    xp: {
      mainXp: 1,
      typeXp: {
        daggers: 1,
        shortswords: 1,
        shields: 1,
        forge_hammers: 1,
        pickaxes: 1,
      },
      blueprintXp: {},
      mainProgress: 0,
      typeProgress: {},
      blueprintProgress: {},
      researchPoints: 0,
      hammerTier: 2,
    },
    materials,
    materialPurities,
    gemInventory: {},
    unlockedBlueprintIds: [...STARTER_IDS],
    forgedBlueprintMaxQuality: {},
    activeResearch: null,
    researchQueue: [],
    refiningJobs: [],
    gearVault: [],
    workshopStations: DEFAULT_WORKSHOP_STATIONS.map((s) => ({ ...s })),
    workers: createStarterWorkers(),
    hireCandidates: generateHirePool(1, 1),
    expeditionPity: {},
    lastExpeditionReport: null,
    activeExpeditions: [],
    lastDetailedExpeditionReport: null,
    detailedExpeditionHistory: [],
    activeMarketEvent: {
      eventId: DYNAMIC_MARKET_EVENTS[0].id,
      daysRemaining: DYNAMIC_MARKET_EVENTS[0].durationDays,
      ...initialRotation,
    },
    guildStandings: {
      iron_vanguard: 10,
      crimson_arcanum: 10,
      gilded_cartel: 10,
      crown_garrison: 10,
      shadow_syndicate: 10,
    },
    completedContractIds: [],
    playerSkillRanks: {},
    playerLoadout: {
      weaponId: null,
      armorId: null,
      offhandId: null,
      ringId: null,
      braceletId: null,
      necklaceId: null,
    },
    endlessDepthUnlocked: 1,
    dailySalesTrack: 0,
    lastLedger: null,
    ledgerHistory: [],
    textureQuality: 512,
    textureQualityExplicit: false,
    shopExpansionLevel: 0,
    coreStationTransforms: { ...DEFAULT_CORE_STATION_TRANSFORMS },
    shopFurniture: [
      {
        id: 'furn_starter_shelf',
        catalogId: 'oak_display_shelf',
        name: 'Oak Display Shelf',
        kind: 'display_shelf',
        x: 3.1,
        z: 2.8,
        rotY: -Math.PI / 2,
        slotCapacity: 3,
        displayedGearIds: [],
      },
    ],
    timeSpeed: 1,
    shopClockMinutes: 480,
    customerSeed: 101,
    activeCustomer: generateCustomerCommission(1, 101, STARTER_IDS, 120),
    dailyNpcChats: {},
    dailyNpcGifts: {},
    townNpcTrust: {},
    townNpcs: createDefaultTownNpcs(),
    activeForgeJob: null,
    completedForgePickup: null,
    heldGearId: null,
    activeSmeltJob: null,
    completedSmeltNotice: null,
  };
}

export function hydrateGameState(parsed: Partial<GameState> | null | undefined): GameState {
  const baseState = createDefaultGameState();
  if (!parsed || typeof parsed !== 'object' || typeof parsed.gold !== 'number') {
    return baseState;
  }

  const validBpIds = new Set(ALL_BLUEPRINTS.map((b) => b.id));
  const mergedUnlocked = Array.from(
    new Set([
      ...STARTER_IDS,
      ...(Array.isArray(parsed.unlockedBlueprintIds)
        ? parsed.unlockedBlueprintIds.filter((id) => validBpIds.has(id))
        : []),
    ])
  );
  const loadedMaterials =
    parsed.materials && typeof parsed.materials === 'object'
      ? parsed.materials
      : baseState.materials;

  const loadedPurities: Record<string, PurityBuckets> =
    parsed.materialPurities && typeof parsed.materialPurities === 'object'
      ? { ...parsed.materialPurities }
      : {};
  for (const [mId, total] of Object.entries(loadedMaterials)) {
    if (!loadedPurities[mId]) {
      loadedPurities[mId] = { ...emptyPurityBuckets(), Standard: total };
    }
  }

  const hydratedVault = Array.isArray(parsed.gearVault)
    ? parsed.gearVault.map((g) => hydrateVaultItem(g))
    : [];

  const forgedMax: Record<string, number> = {};
  if (parsed.forgedBlueprintMaxQuality && typeof parsed.forgedBlueprintMaxQuality === 'object') {
    for (const [bpId, order] of Object.entries(parsed.forgedBlueprintMaxQuality)) {
      if (validBpIds.has(bpId) && typeof order === 'number') {
        forgedMax[bpId] = order;
      }
    }
  }
  hydratedVault.forEach((g) => {
    if (g.blueprintId && validBpIds.has(g.blueprintId) && g.qualityClass !== 'Ruined') {
      forgedMax[g.blueprintId] = Math.max(
        forgedMax[g.blueprintId] ?? 0,
        getQualityTierOrder(g.qualityClass)
      );
    }
  });

  const parsedActiveResearch =
    parsed.activeResearch && validBpIds.has(parsed.activeResearch.blueprintId)
      ? {
          ...parsed.activeResearch,
          researchXpPaid: parsed.activeResearch.researchXpPaid ?? 0,
        }
      : null;
  const parsedQueue = Array.isArray(parsed.researchQueue)
    ? parsed.researchQueue
        .filter((q) => validBpIds.has(q.blueprintId))
        .map((q) => ({ ...q, researchXpPaid: q.researchXpPaid ?? 0 }))
    : [];

  const loadedGuildXp =
    typeof parsed.guildXp === 'number'
      ? Math.max(0, parsed.guildXp)
      : Math.max(0, Math.round(((typeof parsed.fame === 'number' ? parsed.fame : 120) - 120) * 2));
  const loadedGuildLevel = getGuildLevelFromXp(loadedGuildXp);

  const isUntouchedLegacyStarterSave =
    (parsed.day ?? 1) === 1 &&
    hydratedVault.length === 0 &&
    parsed.xp?.mainXp === 14 &&
    parsed.xp?.researchPoints === 16 &&
    (parsed.xp?.mainProgress ?? 0) === 0 &&
    !parsedActiveResearch &&
    parsedQueue.length === 0;

  return {
    ...baseState,
    gold: Math.max(0, parsed.gold),
    fame: Math.max(0, typeof parsed.fame === 'number' ? parsed.fame : baseState.fame),
    guildXp: loadedGuildXp,
    guildLevel: loadedGuildLevel,
    day: Math.max(1, typeof parsed.day === 'number' ? parsed.day : baseState.day),
    xp: {
      mainXp: isUntouchedLegacyStarterSave
        ? baseState.xp.mainXp
        : parsed.xp?.mainXp ?? baseState.xp.mainXp,
      typeXp: isUntouchedLegacyStarterSave
        ? baseState.xp.typeXp
        : parsed.xp?.typeXp && typeof parsed.xp.typeXp === 'object'
          ? (Object.fromEntries(
              Object.entries(parsed.xp.typeXp).filter(([k]) => k !== 'jewelry')
            ) as Partial<Record<EquipmentTypeId, number>>)
          : baseState.xp.typeXp,
      blueprintXp: parsed.xp?.blueprintXp ?? {},
      mainProgress: typeof parsed.xp?.mainProgress === 'number' ? parsed.xp.mainProgress : 0,
      typeProgress:
        parsed.xp?.typeProgress && typeof parsed.xp.typeProgress === 'object'
          ? (Object.fromEntries(
              Object.entries(parsed.xp.typeProgress).filter(([k]) => k !== 'jewelry')
            ) as Partial<Record<EquipmentTypeId, number>>)
          : {},
      blueprintProgress:
        parsed.xp?.blueprintProgress && typeof parsed.xp.blueprintProgress === 'object'
          ? parsed.xp.blueprintProgress
          : {},
      researchPoints: isUntouchedLegacyStarterSave
        ? 0
        : typeof parsed.xp?.researchPoints === 'number'
          ? Math.max(0, Math.floor(parsed.xp.researchPoints))
          : Math.max(0, Math.max(0, (parsed.xp?.mainXp ?? 1) - 1) * 12),
      hammerTier: Math.max(1, Math.min(10, parsed.xp?.hammerTier ?? baseState.xp.hammerTier)),
    },
    materials: loadedMaterials,
    materialPurities: loadedPurities,
    gemInventory: (() => {
      const raw = parsed.gemInventory;
      const out: Record<string, number> = {};
      if (raw && typeof raw === 'object') {
        for (const [k, v] of Object.entries(raw)) {
          const parsedKey = parseGemStorageKey(k);
          if (parsedKey && ENCHANTMENT_GEM_BY_ID[parsedKey.gemId] && typeof v === 'number' && v > 0) {
            out[k] = Math.floor(v);
          }
        }
      }
      return out;
    })(),
    unlockedBlueprintIds: mergedUnlocked,
    forgedBlueprintMaxQuality: forgedMax,
    activeResearch: parsedActiveResearch,
    researchQueue: parsedQueue,
    refiningJobs: Array.isArray(parsed.refiningJobs) ? parsed.refiningJobs : [],
    gearVault: hydratedVault,
    workshopStations:
      Array.isArray(parsed.workshopStations) && parsed.workshopStations.length > 0
        ? parsed.workshopStations
        : baseState.workshopStations,
    workers:
      Array.isArray(parsed.workers) && parsed.workers.length > 0
        ? parsed.workers.map((w) => ({ ...w, injuredDaysLeft: w.injuredDaysLeft ?? 0 }))
        : baseState.workers,
    hireCandidates:
      Array.isArray(parsed.hireCandidates) && parsed.hireCandidates.length > 0
        ? parsed.hireCandidates
        : baseState.hireCandidates,
    expeditionPity: parsed.expeditionPity ?? {},
    lastExpeditionReport: parsed.lastExpeditionReport ?? null,
    activeExpeditions: Array.isArray(parsed.activeExpeditions) ? parsed.activeExpeditions : [],
    lastDetailedExpeditionReport: parsed.lastDetailedExpeditionReport ?? null,
    detailedExpeditionHistory: Array.isArray(parsed.detailedExpeditionHistory)
      ? parsed.detailedExpeditionHistory
      : [],
    activeMarketEvent: parsed.activeMarketEvent ?? baseState.activeMarketEvent,
    guildStandings: parsed.guildStandings ?? baseState.guildStandings,
    completedContractIds: Array.isArray(parsed.completedContractIds)
      ? parsed.completedContractIds
      : [],
    playerSkillRanks: (() => {
      const raw = parsed.playerSkillRanks;
      const out: Record<string, number> = {};
      if (raw && typeof raw === 'object') {
        for (const [k, v] of Object.entries(raw)) {
          const node = SKILL_NODE_BY_ID[k];
          if (node && typeof v === 'number' && v > 0) {
            out[k] = Math.min(node.maxRank, Math.floor(v));
          }
        }
      }
      return out;
    })(),
    playerLoadout: (() => {
      const rawLoadout = (parsed.playerLoadout ?? {}) as Partial<PlayerLoadout> & {
        trinketId?: string | null;
      };
      return {
        weaponId: rawLoadout.weaponId ?? null,
        armorId: rawLoadout.armorId ?? null,
        offhandId: rawLoadout.offhandId ?? null,
        ringId: rawLoadout.ringId ?? null,
        braceletId: rawLoadout.braceletId ?? null,
        necklaceId: rawLoadout.necklaceId ?? rawLoadout.trinketId ?? null,
      };
    })(),
    endlessDepthUnlocked:
      typeof parsed.endlessDepthUnlocked === 'number' ? parsed.endlessDepthUnlocked : 1,
    dailySalesTrack: typeof parsed.dailySalesTrack === 'number' ? parsed.dailySalesTrack : 0,
    lastLedger: parsed.lastLedger ?? null,
    ledgerHistory: Array.isArray(parsed.ledgerHistory) ? parsed.ledgerHistory : [],
    textureQuality: (() => {
      if (!parsed.textureQualityExplicit) return 512;
      const rawQ = parsed.textureQuality as unknown;
      if (rawQ === 256 || rawQ === 512 || rawQ === 1024) return rawQ;
      if (rawQ === 'high') return 1024;
      return 512;
    })(),
    textureQualityExplicit: Boolean(parsed.textureQualityExplicit),
    shopExpansionLevel:
      parsed.shopExpansionLevel === 1 || parsed.shopExpansionLevel === 2
        ? parsed.shopExpansionLevel
        : 0,
    coreStationTransforms:
      parsed.coreStationTransforms && typeof parsed.coreStationTransforms === 'object'
        ? { ...DEFAULT_CORE_STATION_TRANSFORMS, ...parsed.coreStationTransforms }
        : { ...DEFAULT_CORE_STATION_TRANSFORMS },
    shopFurniture:
      Array.isArray(parsed.shopFurniture) ? parsed.shopFurniture : baseState.shopFurniture,
    timeSpeed:
      parsed.timeSpeed === 0 || parsed.timeSpeed === 1 || parsed.timeSpeed === 2
        ? parsed.timeSpeed
        : 1,
    shopClockMinutes:
      typeof parsed.shopClockMinutes === 'number' ? parsed.shopClockMinutes : 480,
    customerSeed: typeof parsed.customerSeed === 'number' ? parsed.customerSeed : 101,
    activeCustomer:
      parsed.activeCustomer &&
      parsed.activeCustomer.npc &&
      typeof parsed.activeCustomer.remainingMinutes === 'number'
        ? parsed.activeCustomer
        : generateCustomerCommission(
            typeof parsed.day === 'number' ? parsed.day : 1,
            typeof parsed.customerSeed === 'number' ? parsed.customerSeed : 101,
            mergedUnlocked,
            typeof parsed.fame === 'number' ? parsed.fame : baseState.fame
          ),
    dailyNpcChats:
      parsed.dailyNpcChats && typeof parsed.dailyNpcChats === 'object' ? parsed.dailyNpcChats : {},
    dailyNpcGifts:
      parsed.dailyNpcGifts && typeof parsed.dailyNpcGifts === 'object' ? parsed.dailyNpcGifts : {},
    townNpcTrust:
      parsed.townNpcTrust && typeof parsed.townNpcTrust === 'object' ? parsed.townNpcTrust : {},
    townNpcs: (() => {
      const defaults = createDefaultTownNpcs();
      const rawList = Array.isArray(parsed.townNpcs) ? parsed.townNpcs : [];
      const trustMap =
        parsed.townNpcTrust && typeof parsed.townNpcTrust === 'object' ? parsed.townNpcTrust : {};
      return TOWN_NPC_ROLES.map((role, idx) => {
        const candidate = rawList[idx];
        const npc =
          candidate && typeof candidate === 'object' && typeof candidate.id === 'string' && candidate.traits
            ? candidate
            : defaults[idx] ?? generateRandomNpc(role);
        const savedTrust = typeof trustMap[npc.id] === 'number' ? trustMap[npc.id] : npc.relationshipScore;
        const clampedScore = Math.max(-100, Math.min(100, savedTrust));
        return {
          ...npc,
          relationshipScore: clampedScore,
          relationshipTier: getRelationshipTierLabel(clampedScore),
        };
      });
    })(),
    activeForgeJob:
      parsed.activeForgeJob && typeof parsed.activeForgeJob.remainingSeconds === 'number'
        ? parsed.activeForgeJob
        : null,
    completedForgePickup:
      parsed.completedForgePickup && parsed.completedForgePickup.vaultItem
        ? {
            ...parsed.completedForgePickup,
            vaultItem: hydrateVaultItem(parsed.completedForgePickup.vaultItem),
          }
        : null,
    heldGearId: (() => {
      if (typeof parsed.heldGearId !== 'string' || !parsed.heldGearId) return null;
      const match = hydratedVault.find((g) => g.id === parsed.heldGearId);
      if (!match || match.assignedToWorkerId || match.stockedOnShelf) return null;
      return match.id;
    })(),
    activeSmeltJob:
      parsed.activeSmeltJob && typeof parsed.activeSmeltJob.remainingSeconds === 'number'
        ? parsed.activeSmeltJob
        : null,
    completedSmeltNotice:
      parsed.completedSmeltNotice && typeof parsed.completedSmeltNotice.outputQty === 'number'
        ? parsed.completedSmeltNotice
        : null,
  };
}

export async function migrateLegacySaveIfEmpty(existingWorlds: WorldMeta[]): Promise<WorldMeta | null> {
  if (existingWorlds.length > 0) return null;
  try {
    if (localStorage.getItem(LEGACY_MIGRATED_FLAG_KEY) === '1') return null;
    const raw = localStorage.getItem(UNIFIED_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (!parsed || typeof parsed.gold !== 'number') return null;

    const hydrated = hydrateGameState(parsed);
    const id = 'legacy_forge';
    const meta = buildWorldMeta(id, 'Legacy Forge', new Date().toISOString(), hydrated);
    const savedMeta = await saveStorage.saveWorld(id, meta, hydrated);
    localStorage.setItem(LEGACY_MIGRATED_FLAG_KEY, '1');
    return savedMeta;
  } catch {
    return null;
  }
}

export type GameAction =
  | { type: 'HYDRATE_WORLD'; state: GameState }
  | { type: 'ADJUST_STATS'; deltaGold: number; deltaFame: number; advanceDay?: boolean }
  | { type: 'ADVANCE_DAY' }
  | { type: 'BUY_MATERIAL'; materialId: string; qty: number; totalCost: number; isRareShop?: boolean; purity?: ShopMaterialPurityId }
  | { type: 'SELL_MATERIAL'; materialId: string; qty: number; goldEarned: number }
  | { type: 'BUY_GEAR'; item: Omit<VaultGearItem, 'createdDay' | 'source'> }
  | {
      type: 'START_RESEARCH';
      blueprintId: string;
      name: string;
      requiredEffort: number;
      goldCost: number;
      researchXpCost?: number;
    }
  | { type: 'CANCEL_RESEARCH'; blueprintId: string }
  | {
      type: 'START_REFINING_JOB';
      materialId: string;
      fromPurity: MaterialPurityId;
      toPurity: MaterialPurityId;
      qty: number;
      fuelId: string;
      fuelQty: number;
    }
  | { type: 'SMELT_ALLOY'; recipeId: string }
  | {
      type: 'RECORD_FORGE';
      blueprintId: string;
      typeId: EquipmentTypeId;
      consumedSlots: { materialId: string; qty: number; purity: MaterialPurityId }[];
      consumedExtras: Record<string, number | { qty: number; purity?: MaterialPurityId }>;
      vaultItem: VaultGearItem;
      fameGain: number;
      mainXpGain: number;
      typeXpGain: number;
      blueprintXpGain: number;
      newHammerTier?: number;
      freeTestMode: boolean;
    }
  | { type: 'SELL_VAULT_GEAR'; gearId: string; saleGold: number; fameGain: number; advanceDay?: boolean }
  | { type: 'REPAIR_VAULT_GEAR'; gearId: string; repairCost: number }
  | { type: 'TOGGLE_SHELF_STOCK'; gearId: string }
  | { type: 'SET_WORKSHOP_STATIONS'; stations: PlacedStation[] }
  | { type: 'SET_TEXTURE_QUALITY'; quality: TextureQuality }
  | { type: 'HIRE_WORKER'; candidateId: string }
  | { type: 'FIRE_WORKER'; workerId: string }
  | {
      type: 'EQUIP_WORKER_GEAR';
      workerId: string;
      slot: 'primary' | 'armor';
      gearId: string | null;
    }
  | {
      type: 'RUN_WORKER_EXPEDITION';
      workerId: string;
      zoneId: string;
      stance: 'cautious' | 'deep';
    }
  | {
      type: 'DISPATCH_SQUAD_EXPEDITION';
      biomeId: string;
      workerIds: string[];
      focus: ExpeditionFocus;
      dispatchMode?: ExpeditionDispatchMode;
      externalGuildId?: ExternalGuildId;
      provisionTierId: ProvisionTierId;
      withHazardSupplies: boolean;
      totalGoldCost: number;
      durationHours: number;
      resolveImmediately?: boolean;
    }
  | { type: 'RESOLVE_ACTIVE_EXPEDITION'; expeditionId: string }
  | { type: 'HEAL_WORKER'; workerId: string; costGold: number }
  | { type: 'FULFILL_GUILD_CONTRACT'; contractId: string; gearId: string }
  | { type: 'EQUIP_PLAYER_LOADOUT'; slot: keyof PlayerLoadout; gearId: string | null }
  | {
      type: 'COMPLETE_BIOME_RUN';
      biomeId: string;
      victory: boolean;
      goldCost?: number;
      goldReward: number;
      fameReward: number;
      guildXpGain?: number;
      lootMaterials: { materialId: string; qty: number; purity: MaterialPurityId }[];
      lootGems?: { gemId: string; level: GemLevel; qty: number }[];
      durabilityLoss: number;
      advanceEndless?: boolean;
    }
  | { type: 'SET_TIME_SPEED'; speed: TimeSpeed }
  | { type: 'TICK_TIME'; deltaMinutes: number }
  | { type: 'NEXT_CUSTOMER' }
  | { type: 'CHAT_CUSTOMER' }
  | { type: 'GIFT_CUSTOMER' }
  | { type: 'DELIVER_COMMISSION_ITEM'; gearId: string }
  | {
      type: 'COUNTER_HAGGLE_RESULT';
      accepted: boolean;
      goldEarned: number;
      fameGain: number;
      trustDelta: number;
    }
  | { type: 'TOWN_NPC_CHAT'; npcKey: string; npcId?: string; currentScore: number }
  | { type: 'TOWN_NPC_GIFT'; npcKey: string; npcId?: string; currentScore: number }
  | { type: 'UPDATE_TOWN_NPC'; npcId: string; patch: Partial<GeneratedNpc> }
  | { type: 'MOVE_SHOP_OBJECT'; id: string; isCore: boolean; x: number; z: number; rotY?: number }
  | { type: 'BUY_SHOP_FURNITURE'; catalogId: string }
  | { type: 'UPGRADE_SHOP_EXPANSION'; targetLevel: 1 | 2 }
  | { type: 'ASSIGN_SHELF_GEAR'; furnitureId: string; slotIndex: number; gearId: string | null }
  | { type: 'REFRESH_HIRE_POOL'; costGold: number }
  | { type: 'MERGE_ENCHANTMENT_GEMS'; gemId: string; level: 1 | 2 | 3 }
  | { type: 'SOCKET_GEAR_GEM'; gearId: string; slotIndex: number; gemId: string; level: GemLevel }
  | { type: 'REMOVE_GEAR_GEM'; gearId: string; slotIndex: number }
  | {
      type: 'START_FORGE_JOB';
      job: ActiveForgeJob;
      consumedSlots: { materialId: string; qty: number; purity: MaterialPurityId }[];
      consumedExtras: Record<string, number | { qty: number; purity?: MaterialPurityId }>;
    }
  | {
      type: 'COLLECT_FORGED_ITEM';
      target: 'hand' | 'storage' | 'shelf';
      furnitureId?: string;
      slotIndex?: number;
    }
  | { type: 'SET_HELD_GEAR'; gearId: string | null }
  | {
      type: 'START_SMELT_JOB';
      job: ActiveSmeltJob;
    }
  | { type: 'TICK_CRAFT_JOBS'; deltaSeconds: number }
  | { type: 'DISMISS_SMELT_NOTICE' }
  | { type: 'ALLOCATE_SKILL_POINT'; nodeId: string }
  | { type: 'RESET_PLAYER_SKILLS'; freeTestMode?: boolean };

function applyGuildXpWithSp(
  prevGuildXp: number,
  addedGuildXp: number,
  prevResearchPoints: number
): {
  nextGuildXp: number;
  nextGuildLevel: number;
  nextResearchPoints: number;
  guildSpGained: number;
} {
  const safeAdd = Math.max(0, Math.round(addedGuildXp));
  const oldLevel = getGuildLevelFromXp(prevGuildXp);
  const nextGuildXp = prevGuildXp + safeAdd;
  const nextGuildLevel = getGuildLevelFromXp(nextGuildXp);
  let guildSpGained = 0;
  for (let lv = oldLevel + 1; lv <= nextGuildLevel; lv++) {
    guildSpGained += getGuildLevelSpReward(lv);
  }
  return {
    nextGuildXp,
    nextGuildLevel,
    nextResearchPoints: prevResearchPoints + guildSpGained,
    guildSpGained,
  };
}

function computeResearchEffortPerDay(state: GameState, synergies: WorkshopSynergies): number {
  const sb = aggregateSkillBonuses(state.playerSkillRanks);
  const baseEffort = 18;
  const deskPct =
    synergies.researchBonusPct > 0
      ? synergies.researchBonusPct * (1 + sb.draftingSynergyMultPct / 100)
      : synergies.researchBonusPct;
  const deskFactor = Math.max(0.55, 1 + deskPct / 100);
  const blacksmithEffort = state.workers
    .filter((w) => w.role === 'blacksmith')
    .reduce((acc, w) => {
      const hammer = w.equippedPrimaryId
        ? state.gearVault.find((g) => g.id === w.equippedPrimaryId)
        : null;
      const hammerPct = hammer && hammer.durability > 0 ? hammer.rpgStats.craftingSpeedPct ?? 0 : 0;
      return acc + 8 + w.level * 2 + Math.round(hammerPct * 0.2);
    }, 0);
  const arcanumStanding = state.guildStandings['crimson_arcanum'] ?? 0;
  const guildBoost = Math.floor(arcanumStanding * 0.2);
  const expResearch = SHOP_EXPANSION_TIERS[state.shopExpansionLevel]?.researchBonus ?? 0;
  const rawTotal = baseEffort * deskFactor + blacksmithEffort + guildBoost + expResearch;
  return Math.max(8, Math.round(rawTotal * (1 + sb.researchEffortPct / 100)));
}

function computeHearthFuelCost(state: GameState): { goldCost: number; charcoalPotential: number } {
  const sb = aggregateSkillBonuses(state.playerSkillRanks);
  const furnaceCount = state.workshopStations.filter(
    (s) => s.type === 'furnace' || s.type === 'crucible'
  ).length;
  const base = 12 + Math.max(1, furnaceCount) * 6;
  const goldCost = Math.max(4, Math.round(base * Math.max(0.45, 1 - sb.upkeepSavingsPct / 100)));
  return { goldCost, charcoalPotential: Math.min(2, Math.max(1, furnaceCount)) };
}

function advanceSingleDay(state: GameState, extraSalesGold = 0): GameState {
  const sb = aggregateSkillBonuses(state.playerSkillRanks);
  const synergies = computeWorkshopSynergies(
    state.workshopStations,
    state.shopFurniture,
    state.shopExpansionLevel,
    state.gearVault
  );
  const nextMaterials = { ...state.materials };
  const nextPurities: Record<string, PurityBuckets> = { ...state.materialPurities };

  // 1. Hearth fuel upkeep (consumes up to 1 wood_charcoal to halve gold upkeep)
  const { goldCost: rawHearthGold } = computeHearthFuelCost(state);
  let charcoalUsed = 0;
  let hearthFuelCost = rawHearthGold;
  if ((nextMaterials['wood_charcoal'] ?? 0) >= 1) {
    consumeMaterialUnits(nextMaterials, nextPurities, 'wood_charcoal', 1, 'Standard');
    charcoalUsed = 1;
    hearthFuelCost = Math.round(rawHearthGold * 0.45);
  }

  // 2. Worker daily payroll + passive blacksmith/merchant income (Branch II Commerce skills)
  const rawWagesPaid = state.workers.reduce((sum, w) => sum + w.dailyWage, 0);
  const wagesPaid = Math.round(rawWagesPaid * Math.max(0.5, 1 - sb.wageSavingsPct / 100));
  const rawMerchantPassive = state.workers
    .filter((w) => w.role === 'merchant')
    .reduce((sum, w) => sum + 14 + w.level * 6, 0);
  const merchantPassiveSales = Math.round(rawMerchantPassive * (1 + sb.merchantPassivePct / 100));

  const totalSalesIncome = state.dailySalesTrack + extraSalesGold + merchantPassiveSales;
  const totalExpenses = wagesPaid + hearthFuelCost;
  const availableAfterIncome = state.gold + extraSalesGold + merchantPassiveSales;
  const lowTreasuryWarning = availableAfterIncome < totalExpenses;
  const endingGold = Math.max(0, availableAfterIncome - totalExpenses);

  // Adjust worker morale + recover injured workers by 1 day
  let nextWorkers = state.workers.map((w) => ({
    ...w,
    morale: lowTreasuryWarning
      ? Math.max(15, w.morale - 10)
      : Math.min(100, w.morale + 2),
    injuredDaysLeft: Math.max(0, (w.injuredDaysLeft ?? 0) - 1),
  }));

  // 3. Active Research Progress (no instant day-skip!)
  const effortToday = computeResearchEffortPerDay(state, synergies);
  let nextActiveResearch = state.activeResearch ? { ...state.activeResearch } : null;
  let nextQueue = [...state.researchQueue];
  let nextUnlocked = [...state.unlockedBlueprintIds];
  let completedResearchName: string | null = null;

  if (nextActiveResearch) {
    nextActiveResearch.accumulatedEffort += effortToday;
    if (nextActiveResearch.accumulatedEffort >= nextActiveResearch.requiredEffort) {
      if (!nextUnlocked.includes(nextActiveResearch.blueprintId)) {
        nextUnlocked.push(nextActiveResearch.blueprintId);
      }
      completedResearchName = nextActiveResearch.name;
      nextActiveResearch = nextQueue.length > 0 ? nextQueue[0] : null;
      nextQueue = nextQueue.slice(1);
    }
  } else if (nextQueue.length > 0) {
    nextActiveResearch = { ...nextQueue[0] };
    nextQueue = nextQueue.slice(1);
  }

  // 4. Ore Refining Jobs
  let refinedCompletedCount = 0;
  const nextRefiningJobs: RefiningJob[] = [];
  for (const job of state.refiningJobs) {
    const left = job.daysLeft - 1;
    if (left <= 0) {
      addMaterialUnits(nextMaterials, nextPurities, job.materialId, job.qty, job.toPurity);
      refinedCompletedCount += job.qty;
    } else {
      nextRefiningJobs.push({ ...job, daysLeft: left });
    }
  }

  // 4b. Advance Active Squad & External Charter Expeditions by 14h on Day End
  let nextVault = state.gearVault;
  const nextGemInventory = { ...state.gemInventory };
  let nextGuildXp = state.guildXp;
  let nextFame = state.fame;
  const nextGuildStandings = { ...state.guildStandings };
  let nextLastDetailedReport = state.lastDetailedExpeditionReport;
  let nextDetailedHistory = state.detailedExpeditionHistory;
  const remainingActiveExpeditions: ActiveExpeditionSlot[] = [];
  let expeditionIncomeEstimate = 0;
  const marketSpec =
    DYNAMIC_MARKET_EVENTS.find((e) => e.id === state.activeMarketEvent.eventId) ?? null;

  for (const exp of state.activeExpeditions) {
    const hoursLeft = Math.max(0, Number((exp.hoursRemaining - 14).toFixed(1)));
    if (hoursLeft > 0) {
      remainingActiveExpeditions.push({ ...exp, hoursRemaining: hoursLeft });
      continue;
    }
    const mode: ExpeditionDispatchMode = exp.dispatchMode ?? 'own_guild';
    const squad =
      mode === 'external_charter'
        ? []
        : nextWorkers.filter((w) => exp.workerIds.includes(w.id));
    if (mode === 'own_guild' && squad.length === 0) continue;

    const charterStanding =
      mode === 'external_charter' && exp.externalGuildId
        ? nextGuildStandings[exp.externalGuildId] ?? 0
        : 0;

    const report = simulateSquadExpedition({
      day: state.day,
      biomeId: exp.biomeId,
      squad,
      gearVault: nextVault,
      focus: exp.focus,
      provisionTierId: exp.provisionTierId,
      withHazardSupplies: exp.withHazardSupplies,
      guildLevel: getGuildLevelFromXp(nextGuildXp),
      marketRiskDelta: marketSpec?.minerRiskDelta ?? 0,
      skillBonuses: sb,
      dispatchMode: mode,
      externalGuildId: exp.externalGuildId,
      guildStanding: charterStanding,
    });
    report.totalGoldSpent = exp.totalGoldPaid;
    report.netProfitGold = report.estimatedLootValueGold - exp.totalGoldPaid;

    for (const drop of report.totalLoot) {
      addMaterialUnits(nextMaterials, nextPurities, drop.materialId, drop.qty, drop.purity);
    }
    if (report.totalGems) {
      for (const gDrop of report.totalGems) {
        addGemUnits(nextGemInventory, gDrop.gemId, gDrop.level, gDrop.qty);
      }
    }
    expeditionIncomeEstimate += report.estimatedLootValueGold;
    nextGuildXp += report.guildXpGained;
    const garrisonBonusMult =
      mode === 'external_charter' && exp.externalGuildId === 'crown_garrison' ? 1.25 : 1.0;
    const expFameBase =
      report.outcomeTier === 'triumphant' ? 14 : report.outcomeTier === 'completed' ? 6 : 0;
    nextFame += Math.round(expFameBase * garrisonBonusMult * (1 + sb.fameGainPct / 100));

    if (mode === 'external_charter' && exp.externalGuildId && report.outcomeTier !== 'critical_failure') {
      nextGuildStandings[exp.externalGuildId] = Math.min(
        150,
        (nextGuildStandings[exp.externalGuildId] ?? 0) + 2
      );
    }

    if (mode === 'own_guild' && report.durabilityLost > 0) {
      const squadGearIds = new Set<string>();
      squad.forEach((w) => {
        if (w.equippedPrimaryId) squadGearIds.add(w.equippedPrimaryId);
        if (w.equippedArmorId) squadGearIds.add(w.equippedArmorId);
      });
      nextVault = nextVault.map((g) =>
        squadGearIds.has(g.id)
          ? { ...g, durability: Math.max(0, g.durability - report.durabilityLost) }
          : g
      );

      const injuryMap = new Map(report.injuredWorkers.map((i) => [i.workerId, i.daysLeft]));
      const leveledNames: string[] = [];
      nextWorkers = nextWorkers.map((w) => {
        if (!exp.workerIds.includes(w.id)) return w;
        const totalXp = w.xp + report.workerXpGained;
        const levelsGained = Math.floor(totalXp / 100);
        if (levelsGained > 0) leveledNames.push(w.name);
        return {
          ...w,
          level: w.level + levelsGained,
          xp: totalXp % 100,
          dailyWage: w.dailyWage + levelsGained * 4,
          morale:
            report.outcomeTier === 'critical_failure'
              ? Math.max(15, w.morale - 10)
              : Math.min(100, w.morale + 3),
          injuredDaysLeft: Math.max(w.injuredDaysLeft ?? 0, injuryMap.get(w.id) ?? 0),
        };
      });
      report.leveledUpWorkerNames = leveledNames;
    }

    nextLastDetailedReport = report;
    nextDetailedHistory = [report, ...nextDetailedHistory].slice(0, 10);
  }
  const guildSpApplied = applyGuildXpWithSp(
    state.guildXp,
    nextGuildXp - state.guildXp,
    state.xp.researchPoints
  );
  const nextGuildLevel = guildSpApplied.nextGuildLevel;

  // 5. Dynamic Market Event rotation
  const nextDay = state.day + 1;
  let nextMarketEvent = { ...state.activeMarketEvent };
  if (nextMarketEvent.daysRemaining <= 1) {
    const currIdx = DYNAMIC_MARKET_EVENTS.findIndex((e) => e.id === nextMarketEvent.eventId);
    const nextSpec = DYNAMIC_MARKET_EVENTS[(currIdx + 1) % DYNAMIC_MARKET_EVENTS.length];
    const rot = rollRareShopRotation(nextDay);
    nextMarketEvent = {
      eventId: nextSpec.id,
      daysRemaining: nextSpec.durationDays,
      ...rot,
    };
  } else {
    nextMarketEvent = {
      ...nextMarketEvent,
      daysRemaining: nextMarketEvent.daysRemaining - 1,
    };
  }

  const netCashflow = totalSalesIncome - totalExpenses;
  const ledgerEntry: DailyLedgerEntry = {
    day: state.day,
    salesIncome: totalSalesIncome,
    expeditionIncomeEstimate,
    wagesPaid,
    hearthFuelCost,
    charcoalUsed,
    researchEffortDone: state.activeResearch ? effortToday : 0,
    completedResearchName,
    refinedCompletedCount,
    netCashflow,
    endingGold,
    lowTreasuryWarning,
  };

  const nextSeed = state.customerSeed + 41;
  return {
    ...state,
    gold: endingGold,
    fame: nextFame,
    guildXp: guildSpApplied.nextGuildXp,
    guildLevel: nextGuildLevel,
    xp:
      guildSpApplied.guildSpGained > 0
        ? { ...state.xp, researchPoints: guildSpApplied.nextResearchPoints }
        : state.xp,
    day: nextDay,
    shopClockMinutes: 480,
    customerSeed: nextSeed,
    activeCustomer: generateCustomerCommission(nextDay, nextSeed, nextUnlocked, nextFame),
    dailyNpcChats: {},
    dailyNpcGifts: {},
    materials: nextMaterials,
    materialPurities: nextPurities,
    gemInventory: nextGemInventory,
    unlockedBlueprintIds: nextUnlocked,
    activeResearch: nextActiveResearch,
    researchQueue: nextQueue,
    refiningJobs: nextRefiningJobs,
    gearVault: nextVault,
    workers: nextWorkers,
    activeExpeditions: remainingActiveExpeditions,
    lastDetailedExpeditionReport: nextLastDetailedReport,
    detailedExpeditionHistory: nextDetailedHistory,
    hireCandidates:
      nextDay % 3 === 1 ? generateHirePool(nextDay, nextGuildLevel) : state.hireCandidates,
    activeMarketEvent: nextMarketEvent,
    guildStandings: nextGuildStandings,
    dailySalesTrack: 0,
    lastLedger: ledgerEntry,
    ledgerHistory: [ledgerEntry, ...state.ledgerHistory].slice(0, 14),
  };
}

function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'HYDRATE_WORLD':
      return action.state;

    case 'ADJUST_STATS': {
      if (action.advanceDay) {
        const salesGain = action.deltaGold > 0 ? action.deltaGold : 0;
        const goldBase = action.deltaGold < 0 ? Math.max(0, state.gold + action.deltaGold) : state.gold;
        const prep: GameState = {
          ...state,
          gold: goldBase,
          fame: Math.max(0, state.fame + action.deltaFame),
        };
        return advanceSingleDay(prep, salesGain);
      }
      return {
        ...state,
        gold: Math.max(0, state.gold + action.deltaGold),
        fame: Math.max(0, state.fame + action.deltaFame),
        dailySalesTrack:
          action.deltaGold > 0 ? state.dailySalesTrack + action.deltaGold : state.dailySalesTrack,
      };
    }

    case 'ADVANCE_DAY':
      return advanceSingleDay(state, 0);

    case 'BUY_MATERIAL': {
      if (state.gold < action.totalCost) return state;
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      // Materials shop strictly sells only Q1 (Cracked) or Q2 (Impure) grades
      const boughtPurity = clampShopPurity(action.purity);
      addMaterialUnits(nextMaterials, nextPurities, action.materialId, action.qty, boughtPurity);

      const nextMarket = { ...state.activeMarketEvent };
      if (action.isRareShop && nextMarket.rareShopStock[action.materialId] !== undefined) {
        nextMarket.rareShopStock = {
          ...nextMarket.rareShopStock,
          [action.materialId]: Math.max(0, nextMarket.rareShopStock[action.materialId] - action.qty),
        };
      }

      return {
        ...state,
        gold: Math.max(0, state.gold - action.totalCost),
        materials: nextMaterials,
        materialPurities: nextPurities,
        activeMarketEvent: nextMarket,
      };
    }

    case 'SELL_MATERIAL': {
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      if (!consumeMaterialUnits(nextMaterials, nextPurities, action.materialId, action.qty)) {
        return state;
      }
      return {
        ...state,
        gold: state.gold + action.goldEarned,
        dailySalesTrack: state.dailySalesTrack + action.goldEarned,
        materials: nextMaterials,
        materialPurities: nextPurities,
      };
    }

    case 'BUY_GEAR': {
      if (state.gold < action.item.estimatedValue) return state;
      const newGear = hydrateVaultItem({
        ...action.item,
        source: 'purchased',
        createdDay: state.day,
      });
      return {
        ...state,
        gold: Math.max(0, state.gold - action.item.estimatedValue),
        gearVault: [newGear, ...state.gearVault],
      };
    }

    case 'START_RESEARCH': {
      const bp = ALL_BLUEPRINTS.find((b) => b.id === action.blueprintId);
      if (!bp) return state;
      if (state.unlockedBlueprintIds.includes(action.blueprintId)) return state;
      if (
        state.activeResearch?.blueprintId === action.blueprintId ||
        state.researchQueue.some((q) => q.blueprintId === action.blueprintId)
      ) {
        return state;
      }
      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const maxQueueSlots = 1 + sb.researchQueueBonus;
      if (state.activeResearch && state.researchQueue.length >= maxQueueSlots) {
        return state;
      }
      const prereqs = checkBlueprintResearchPrereqs(bp, state);
      if (!prereqs.ok) return state;
      const rpCost = action.researchXpCost ?? prereqs.requiredResearchXp;
      if (state.gold < action.goldCost || state.xp.researchPoints < rpCost) return state;

      const project: ActiveResearchProject = {
        blueprintId: action.blueprintId,
        name: action.name,
        requiredEffort: Math.max(8, action.requiredEffort),
        accumulatedEffort: 0,
        goldPaid: action.goldCost,
        researchXpPaid: rpCost,
        startedDay: state.day,
      };

      return {
        ...state,
        gold: Math.max(0, state.gold - action.goldCost),
        xp: {
          ...state.xp,
          researchPoints: Math.max(0, state.xp.researchPoints - rpCost),
        },
        activeResearch: state.activeResearch ? state.activeResearch : project,
        researchQueue: state.activeResearch
          ? [...state.researchQueue, project]
          : state.researchQueue,
      };
    }

    case 'CANCEL_RESEARCH': {
      if (state.activeResearch?.blueprintId === action.blueprintId) {
        const refund = Math.round(state.activeResearch.goldPaid * 0.5);
        const rpRefund = Math.round((state.activeResearch.researchXpPaid ?? 0) * 0.5);
        const [nextActive, ...restQueue] = state.researchQueue;
        return {
          ...state,
          gold: state.gold + refund,
          xp: {
            ...state.xp,
            researchPoints: state.xp.researchPoints + rpRefund,
          },
          activeResearch: nextActive ?? null,
          researchQueue: restQueue,
        };
      }
      const queued = state.researchQueue.find((q) => q.blueprintId === action.blueprintId);
      if (!queued) return state;
      const rpRefund = Math.round((queued.researchXpPaid ?? 0) * 0.8);
      return {
        ...state,
        gold: state.gold + Math.round(queued.goldPaid * 0.8),
        xp: {
          ...state.xp,
          researchPoints: state.xp.researchPoints + rpRefund,
        },
        researchQueue: state.researchQueue.filter((q) => q.blueprintId !== action.blueprintId),
      };
    }

    case 'START_REFINING_JOB': {
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      const ownedPurity = nextPurities[action.materialId]?.[action.fromPurity] ?? 0;
      if (ownedPurity < action.qty) return state;
      if ((nextMaterials[action.fuelId] ?? 0) < action.fuelQty) return state;

      if (!consumeMaterialUnits(nextMaterials, nextPurities, action.materialId, action.qty, action.fromPurity)) {
        return state;
      }
      if (!consumeMaterialUnits(nextMaterials, nextPurities, action.fuelId, action.fuelQty)) {
        return state;
      }

      const job: RefiningJob = {
        id: `ref_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        materialId: action.materialId,
        fromPurity: action.fromPurity,
        toPurity: action.toPurity,
        qty: action.qty,
        daysLeft: 1,
      };

      return {
        ...state,
        materials: nextMaterials,
        materialPurities: nextPurities,
        refiningJobs: [...state.refiningJobs, job],
      };
    }

    case 'SMELT_ALLOY': {
      const recipe = ALLOY_RECIPES.find((r) => r.id === action.recipeId);
      if (!recipe) return state;

      const cruciblePower = state.workshopStations.reduce((acc, s) => {
        if (s.type === 'crucible') return acc + 2;
        if (s.type === 'furnace') return acc + 1;
        return acc;
      }, 0);
      if (cruciblePower < recipe.minFurnaceTier) return state;

      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };

      for (const req of recipe.inputRequirements) {
        if (!consumeMaterialUnits(nextMaterials, nextPurities, req.materialId, req.qty)) {
          return state;
        }
      }
      if (recipe.fluxMaterialId) {
        if (!consumeMaterialUnits(nextMaterials, nextPurities, recipe.fluxMaterialId, 1)) {
          return state;
        }
      }
      if (!consumeMaterialUnits(nextMaterials, nextPurities, recipe.fuelMaterialId, 1)) {
        return state;
      }

      addMaterialUnits(
        nextMaterials,
        nextPurities,
        recipe.outputMaterialId,
        recipe.outputQty,
        'Standard'
      );

      return {
        ...state,
        materials: nextMaterials,
        materialPurities: nextPurities,
      };
    }

    case 'RECORD_FORGE': {
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };

      if (!action.freeTestMode) {
        for (const slot of action.consumedSlots) {
          if (
            !consumeMaterialUnits(
              nextMaterials,
              nextPurities,
              slot.materialId,
              slot.qty,
              slot.purity
            )
          ) {
            return state;
          }
        }
        for (const [matId, entry] of Object.entries(action.consumedExtras)) {
          const qty = typeof entry === 'number' ? entry : entry.qty;
          const purity = typeof entry === 'number' ? undefined : entry.purity;
          if (!consumeMaterialUnits(nextMaterials, nextPurities, matId, qty, purity)) {
            return state;
          }
        }
      }

      // Apply light durability wear to hired Blacksmith hammers
      const nextVaultBase = state.gearVault.map((g) => {
        if (!action.freeTestMode && g.typeId === 'forge_hammers' && g.assignedToWorkerId) {
          return { ...g, durability: Math.max(0, g.durability - 4) };
        }
        return g;
      });

      const forgedOrder =
        !action.freeTestMode && action.vaultItem.qualityClass !== 'Ruined'
          ? getQualityTierOrder(action.vaultItem.qualityClass)
          : 0;
      const nextForgedMax =
        forgedOrder > 0
          ? {
              ...state.forgedBlueprintMaxQuality,
              [action.blueprintId]: Math.max(
                state.forgedBlueprintMaxQuality[action.blueprintId] ?? 0,
                forgedOrder
              ),
            }
          : state.forgedBlueprintMaxQuality;

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const xpApplied = applyProgressionXpGain(state.xp, {
        typeId: action.typeId,
        blueprintId: action.blueprintId,
        mainRawXp: action.mainXpGain,
        typeRawXp: action.typeXpGain,
        blueprintRawXp: action.blueprintXpGain,
        xpMultiplier: 1 + sb.xpGainPct / 100,
      });

      const guildSp = applyGuildXpWithSp(
        state.guildXp,
        action.freeTestMode ? 0 : 14,
        xpApplied.nextXp.researchPoints
      );
      return {
        ...state,
        fame: state.fame + action.fameGain,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        materials: nextMaterials,
        materialPurities: nextPurities,
        forgedBlueprintMaxQuality: nextForgedMax,
        gearVault: [action.vaultItem, ...nextVaultBase],
        xp: {
          ...xpApplied.nextXp,
          researchPoints: guildSp.nextResearchPoints,
          hammerTier: Math.max(
            state.xp.hammerTier,
            action.newHammerTier ? Math.min(10, action.newHammerTier) : state.xp.hammerTier
          ),
        },
      };
    }

    case 'START_FORGE_JOB': {
      if (state.activeForgeJob || state.completedForgePickup) return state;
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };

      for (const slot of action.consumedSlots) {
        if (
          !consumeMaterialUnits(
            nextMaterials,
            nextPurities,
            slot.materialId,
            slot.qty,
            slot.purity
          )
        ) {
          return state;
        }
      }
      for (const [matId, entry] of Object.entries(action.consumedExtras)) {
        const qty = typeof entry === 'number' ? entry : entry.qty;
        const purity = typeof entry === 'number' ? undefined : entry.purity;
        if (!consumeMaterialUnits(nextMaterials, nextPurities, matId, qty, purity)) {
          return state;
        }
      }

      const nextVaultBase = state.gearVault.map((g) => {
        if (g.typeId === 'forge_hammers' && g.assignedToWorkerId) {
          return { ...g, durability: Math.max(0, g.durability - 4) };
        }
        return g;
      });

      return {
        ...state,
        materials: nextMaterials,
        materialPurities: nextPurities,
        gearVault: nextVaultBase,
        activeForgeJob: action.job,
      };
    }

    case 'COLLECT_FORGED_ITEM': {
      const pickup = state.completedForgePickup;
      if (!pickup) return state;

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const xpApplied = applyProgressionXpGain(state.xp, {
        typeId: pickup.typeId,
        blueprintId: pickup.blueprintId,
        mainRawXp: pickup.mainXpGain,
        typeRawXp: pickup.typeXpGain,
        blueprintRawXp: pickup.blueprintXpGain,
        xpMultiplier: 1 + sb.xpGainPct / 100,
      });

      const forgedOrder =
        pickup.vaultItem.qualityClass !== 'Ruined'
          ? getQualityTierOrder(pickup.vaultItem.qualityClass)
          : 0;
      const nextForgedMax =
        forgedOrder > 0
          ? {
              ...state.forgedBlueprintMaxQuality,
              [pickup.blueprintId]: Math.max(
                state.forgedBlueprintMaxQuality[pickup.blueprintId] ?? 0,
                forgedOrder
              ),
            }
          : state.forgedBlueprintMaxQuality;

      const guildSp = applyGuildXpWithSp(state.guildXp, 14, xpApplied.nextXp.researchPoints);
      let nextFurniture = state.shopFurniture;
      let stockedOnShelf = false;

      if (action.target === 'shelf') {
        let targetFurnId = action.furnitureId;
        let targetSlotIdx = action.slotIndex;

        if (!targetFurnId || targetSlotIdx === undefined) {
          for (const f of state.shopFurniture) {
            if (f.slotCapacity <= 0) continue;
            const emptyIdx = Array.from({ length: f.slotCapacity }, (_, i) => i).find(
              (i) => !(f.displayedGearIds[i] ?? '')
            );
            if (emptyIdx !== undefined) {
              targetFurnId = f.id;
              targetSlotIdx = emptyIdx;
              break;
            }
          }
        }

        if (targetFurnId && targetSlotIdx !== undefined) {
          nextFurniture = state.shopFurniture.map((f) => {
            if (f.id !== targetFurnId) return f;
            const slots = Array.from(
              { length: f.slotCapacity },
              (_, idx) => f.displayedGearIds[idx] ?? ''
            );
            if (targetSlotIdx! >= 0 && targetSlotIdx! < f.slotCapacity) {
              slots[targetSlotIdx!] = pickup.vaultItem.id;
              stockedOnShelf = true;
            }
            return { ...f, displayedGearIds: slots };
          });
        }
      }

      const displayedSet = new Set(
        nextFurniture.flatMap((f) => f.displayedGearIds).filter(Boolean)
      );
      const insertedItem: VaultGearItem = {
        ...pickup.vaultItem,
        stockedOnShelf: stockedOnShelf || displayedSet.has(pickup.vaultItem.id),
      };
      const nextVault = [insertedItem, ...state.gearVault].map((g) => ({
        ...g,
        stockedOnShelf: displayedSet.has(g.id),
      }));

      return {
        ...state,
        fame: state.fame + pickup.fameGain,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        forgedBlueprintMaxQuality: nextForgedMax,
        gearVault: nextVault,
        shopFurniture: nextFurniture,
        completedForgePickup: null,
        heldGearId: action.target === 'hand' ? insertedItem.id : state.heldGearId,
        xp: {
          ...xpApplied.nextXp,
          researchPoints: guildSp.nextResearchPoints,
          hammerTier: Math.max(
            state.xp.hammerTier,
            pickup.newHammerTier ? Math.min(10, pickup.newHammerTier) : state.xp.hammerTier
          ),
        },
      };
    }

    case 'SET_HELD_GEAR': {
      if (!action.gearId) {
        return state.heldGearId ? { ...state, heldGearId: null } : state;
      }
      const target = state.gearVault.find((g) => g.id === action.gearId);
      if (!target || target.assignedToWorkerId) return state;
      const nextFurniture = state.shopFurniture.map((f) => ({
        ...f,
        displayedGearIds: f.displayedGearIds.map((id) => (id === action.gearId ? '' : id)),
      }));
      const displayedSet = new Set(
        nextFurniture.flatMap((f) => f.displayedGearIds).filter(Boolean)
      );
      return {
        ...state,
        heldGearId: target.id,
        shopFurniture: nextFurniture,
        gearVault: state.gearVault.map((g) => ({
          ...g,
          stockedOnShelf: displayedSet.has(g.id),
        })),
      };
    }

    case 'START_SMELT_JOB': {
      if (state.activeSmeltJob) return state;
      const recipe = ALLOY_RECIPES.find((r) => r.id === action.job.recipeId);
      if (!recipe) return state;

      const cruciblePower = state.workshopStations.reduce((acc, s) => {
        if (s.type === 'crucible') return acc + 2;
        if (s.type === 'furnace') return acc + 1;
        return acc;
      }, 0);
      if (cruciblePower < recipe.minFurnaceTier) return state;

      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };

      for (const req of recipe.inputRequirements) {
        if (!consumeMaterialUnits(nextMaterials, nextPurities, req.materialId, req.qty)) {
          return state;
        }
      }
      if (recipe.fluxMaterialId) {
        if (!consumeMaterialUnits(nextMaterials, nextPurities, recipe.fluxMaterialId, 1)) {
          return state;
        }
      }
      if (!consumeMaterialUnits(nextMaterials, nextPurities, recipe.fuelMaterialId, 1)) {
        return state;
      }

      return {
        ...state,
        materials: nextMaterials,
        materialPurities: nextPurities,
        activeSmeltJob: action.job,
        completedSmeltNotice: null,
      };
    }

    case 'TICK_CRAFT_JOBS': {
      const hasAny =
        Boolean(state.activeForgeJob) ||
        Boolean(state.activeSmeltJob) ||
        Boolean(state.completedSmeltNotice);
      if (!hasAny) return state;

      const dt = Math.max(1, action.deltaSeconds);
      let nextForge = state.activeForgeJob;
      let nextPickup = state.completedForgePickup;
      let nextSmelt = state.activeSmeltJob;
      let nextSmeltNotice = state.completedSmeltNotice;
      let nextMaterials = state.materials;
      let nextPurities = state.materialPurities;

      if (nextForge) {
        const rem = nextForge.remainingSeconds - dt;
        if (rem <= 0) {
          nextPickup = {
            id: nextForge.id,
            blueprintId: nextForge.blueprintId,
            blueprintName: nextForge.blueprintName,
            typeId: nextForge.typeId,
            vaultItem: nextForge.vaultItem,
            fameGain: nextForge.fameGain,
            mainXpGain: nextForge.mainXpGain,
            typeXpGain: nextForge.typeXpGain,
            blueprintXpGain: nextForge.blueprintXpGain,
            newHammerTier: nextForge.newHammerTier,
            completedAtMs: Date.now(),
          };
          nextForge = null;
        } else {
          nextForge = { ...nextForge, remainingSeconds: rem };
        }
      }

      if (nextSmeltNotice) {
        const remNotice = nextSmeltNotice.remainingNoticeSec - 1;
        nextSmeltNotice =
          remNotice <= 0 ? null : { ...nextSmeltNotice, remainingNoticeSec: remNotice };
      }

      if (nextSmelt) {
        const rem = nextSmelt.remainingSeconds - dt;
        if (rem <= 0) {
          nextMaterials = { ...state.materials };
          nextPurities = { ...state.materialPurities };
          addMaterialUnits(
            nextMaterials,
            nextPurities,
            nextSmelt.outputMaterialId,
            nextSmelt.outputQty,
            'Standard'
          );
          nextSmeltNotice = {
            id: nextSmelt.id,
            recipeName: nextSmelt.recipeName,
            outputMaterialId: nextSmelt.outputMaterialId,
            outputQty: nextSmelt.outputQty,
            remainingNoticeSec: 14,
          };
          nextSmelt = null;
        } else {
          nextSmelt = { ...nextSmelt, remainingSeconds: rem };
        }
      }

      return {
        ...state,
        materials: nextMaterials,
        materialPurities: nextPurities,
        activeForgeJob: nextForge,
        completedForgePickup: nextPickup,
        activeSmeltJob: nextSmelt,
        completedSmeltNotice: nextSmeltNotice,
      };
    }

    case 'DISMISS_SMELT_NOTICE':
      return state.completedSmeltNotice ? { ...state, completedSmeltNotice: null } : state;

    case 'SELL_VAULT_GEAR': {
      const target = state.gearVault.find((g) => g.id === action.gearId);
      if (!target) return state;

      // Clear any worker, shelf display, or player loadout references
      const nextWorkers = state.workers.map((w) => ({
        ...w,
        equippedPrimaryId: w.equippedPrimaryId === action.gearId ? null : w.equippedPrimaryId,
        equippedArmorId: w.equippedArmorId === action.gearId ? null : w.equippedArmorId,
      }));
      const nextFurniture = state.shopFurniture.map((f) => ({
        ...f,
        displayedGearIds: f.displayedGearIds.map((id) => (id === action.gearId ? '' : id)),
      }));
      const nextLoadout: PlayerLoadout = {
        weaponId: state.playerLoadout.weaponId === action.gearId ? null : state.playerLoadout.weaponId,
        armorId: state.playerLoadout.armorId === action.gearId ? null : state.playerLoadout.armorId,
        offhandId: state.playerLoadout.offhandId === action.gearId ? null : state.playerLoadout.offhandId,
        ringId: state.playerLoadout.ringId === action.gearId ? null : state.playerLoadout.ringId,
        braceletId: state.playerLoadout.braceletId === action.gearId ? null : state.playerLoadout.braceletId,
        necklaceId: state.playerLoadout.necklaceId === action.gearId ? null : state.playerLoadout.necklaceId,
      };

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const effectiveFameGain = Math.round(action.fameGain * (1 + sb.fameGainPct / 100));
      const updated: GameState = {
        ...state,
        fame: Math.max(0, state.fame + effectiveFameGain),
        gearVault: state.gearVault.filter((g) => g.id !== action.gearId),
        heldGearId: state.heldGearId === action.gearId ? null : state.heldGearId,
        workers: nextWorkers,
        shopFurniture: nextFurniture,
        playerLoadout: nextLoadout,
      };

      if (action.advanceDay) {
        return advanceSingleDay(updated, action.saleGold);
      }
      return {
        ...updated,
        gold: Math.max(0, updated.gold + action.saleGold),
        dailySalesTrack: updated.dailySalesTrack + action.saleGold,
      };
    }

    case 'REPAIR_VAULT_GEAR': {
      if (state.gold < action.repairCost) return state;
      return {
        ...state,
        gold: Math.max(0, state.gold - action.repairCost),
        gearVault: state.gearVault.map((g) =>
          g.id === action.gearId ? { ...g, durability: g.maxDurability } : g
        ),
      };
    }

    case 'TOGGLE_SHELF_STOCK':
      return {
        ...state,
        gearVault: state.gearVault.map((g) =>
          g.id === action.gearId ? { ...g, stockedOnShelf: !g.stockedOnShelf } : g
        ),
      };

    case 'SET_WORKSHOP_STATIONS':
      return { ...state, workshopStations: action.stations };

    case 'SET_TEXTURE_QUALITY':
      return { ...state, textureQuality: action.quality, textureQualityExplicit: true };

    case 'HIRE_WORKER': {
      const cand = state.hireCandidates.find((c) => c.id === action.candidateId);
      if (!cand || state.gold < cand.hireCost) return state;
      const hired: HiredWorker = {
        id: `worker_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        name: cand.name,
        role: cand.role,
        level: cand.level,
        xp: 0,
        dailyWage: cand.dailyWage,
        morale: 85,
        traits: cand.traits,
        equippedPrimaryId: null,
        equippedArmorId: null,
        specialty: cand.specialty,
      };
      return {
        ...state,
        gold: Math.max(0, state.gold - cand.hireCost),
        workers: [...state.workers, hired],
        hireCandidates: state.hireCandidates.filter((c) => c.id !== cand.id),
      };
    }

    case 'FIRE_WORKER': {
      const target = state.workers.find((w) => w.id === action.workerId);
      if (!target) return state;
      return {
        ...state,
        workers: state.workers.filter((w) => w.id !== action.workerId),
        gearVault: state.gearVault.map((g) =>
          g.assignedToWorkerId === action.workerId ? { ...g, assignedToWorkerId: null } : g
        ),
      };
    }

    case 'EQUIP_WORKER_GEAR': {
      const worker = state.workers.find((w) => w.id === action.workerId);
      if (!worker) return state;

      const prevGearId =
        action.slot === 'primary' ? worker.equippedPrimaryId : worker.equippedArmorId;

      const nextWorkers = state.workers.map((w) => {
        // Detach the newly equipped gear from any other worker if needed
        let primary = w.equippedPrimaryId === action.gearId ? null : w.equippedPrimaryId;
        let armor = w.equippedArmorId === action.gearId ? null : w.equippedArmorId;
        if (w.id === action.workerId) {
          if (action.slot === 'primary') primary = action.gearId;
          else armor = action.gearId;
        }
        return { ...w, equippedPrimaryId: primary, equippedArmorId: armor };
      });

      const nextVault = state.gearVault.map((g) => {
        if (g.id === prevGearId) return { ...g, assignedToWorkerId: null };
        if (action.gearId && g.id === action.gearId) {
          return { ...g, assignedToWorkerId: action.workerId, stockedOnShelf: false };
        }
        return g;
      });

      const nextFurniture = action.gearId
        ? state.shopFurniture.map((f) => ({
            ...f,
            displayedGearIds: f.displayedGearIds.map((id) => (id === action.gearId ? '' : id)),
          }))
        : state.shopFurniture;

      return {
        ...state,
        workers: nextWorkers,
        gearVault: nextVault,
        shopFurniture: nextFurniture,
        heldGearId:
          action.gearId && state.heldGearId === action.gearId ? null : state.heldGearId,
      };
    }

    case 'RUN_WORKER_EXPEDITION': {
      const worker = state.workers.find((w) => w.id === action.workerId);
      const zone = EXPEDITION_ZONES.find((z) => z.id === action.zoneId);
      if (!worker || !zone || state.gold < zone.feeGold) return state;

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const marketSpec =
        DYNAMIC_MARKET_EVENTS.find((e) => e.id === state.activeMarketEvent.eventId) ?? null;
      const pityBonus = state.expeditionPity[zone.id] ?? 0;

      const forecast = evaluateExpeditionForecast(
        worker,
        zone,
        action.stance,
        state.gearVault,
        marketSpec,
        pityBonus
      );

      const effectiveSuccessChance = Math.min(98, forecast.successChance + Math.round(sb.hazardResistPct * 0.25));
      const effectiveRareChance = Math.min(95, forecast.rareDropChance + sb.rareDropChancePct);
      const rollSuccess = Math.random() * 100 <= effectiveSuccessChance;
      const rollRare = rollSuccess && Math.random() * 100 <= effectiveRareChance;

      const primaryGear = worker.equippedPrimaryId
        ? state.gearVault.find((g) => g.id === worker.equippedPrimaryId)
        : null;
      const yieldMult = 1 + ((primaryGear?.rpgStats.gatherYieldPct ?? 0) + sb.gatherYieldPct) / 100;
      const stanceYieldMult = action.stance === 'deep' ? 1.35 : 1.0;

      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      const gainedMaterials: ExpeditionResultReport['gainedMaterials'] = [];

      const rawDurLoss = action.stance === 'deep' ? 14 : 8;
      const durabilityLost = Math.max(
        2,
        Math.round(rawDurLoss * Math.max(0.4, 1 - sb.gearDurabilityPreservationPct / 100))
      );
      const nextVault = state.gearVault.map((g) => {
        if (g.id === worker.equippedPrimaryId || g.id === worker.equippedArmorId) {
          return { ...g, durability: Math.max(0, g.durability - durabilityLost) };
        }
        return g;
      });

      const armorGear = worker.equippedArmorId
        ? state.gearVault.find((g) => g.id === worker.equippedArmorId)
        : null;
      const { toolScore: workerToolScore } = computeToolQualityScore([
        primaryGear
          ? {
              name: primaryGear.name,
              tier: primaryGear.tier,
              qualityClass: primaryGear.qualityClass,
              power: primaryGear.power,
              miningPower: primaryGear.rpgStats.miningPower,
              rareDropChancePct: primaryGear.rpgStats.rareDropChancePct,
              durability: primaryGear.durability,
            }
          : null,
        armorGear
          ? {
              name: armorGear.name,
              tier: armorGear.tier,
              qualityClass: armorGear.qualityClass,
              power: armorGear.power,
              durability: armorGear.durability,
            }
          : null,
      ]);
      const zoneBiomeTier =
        zone.difficulty >= 75
          ? 'IV'
          : zone.difficulty >= 50
          ? 'III'
          : zone.difficulty >= 28
          ? 'II'
          : 'I';
      const workerPurityParams = {
        guildLevel: state.guildLevel,
        toolScore: workerToolScore,
        rareBonusPct: effectiveRareChance + sb.purityShiftBonus * 1.4,
        biomeTier: zoneBiomeTier as 'I' | 'II' | 'III' | 'IV',
        stanceBonus: action.stance === 'deep' ? 8 : -3,
      };

      let rareItemName: string | null = null;
      if (rollSuccess) {
        const secondaryCount = Math.max(
          2,
          Math.round((2 + Math.random() * 2.5) * yieldMult * stanceYieldMult)
        );
        for (let i = 0; i < 2; i++) {
          const matId =
            zone.secondaryDropIds[(Math.floor(Math.random() * zone.secondaryDropIds.length))];
          const mat = MATERIALS.find((m) => m.id === matId);
          const qty = i === 0 ? secondaryCount : Math.max(1, Math.floor(secondaryCount / 2));
          const purity = rollGatheredMaterialPurity(workerPurityParams);
          addMaterialUnits(nextMaterials, nextPurities, matId, qty, purity);
          gainedMaterials.push({
            materialId: matId,
            name: mat?.name ?? matId,
            qty,
            purity,
          });
        }

        if (rollRare) {
          const rareMat = MATERIALS.find((m) => m.id === zone.rareDropTargetId);
          const rareQty = action.stance === 'deep' && Math.random() < 0.3 ? 2 : 1;
          const rarePurity = rollGatheredMaterialPurity({
            ...workerPurityParams,
            isBoss: true,
          });
          addMaterialUnits(nextMaterials, nextPurities, zone.rareDropTargetId, rareQty, rarePurity);
          rareItemName = rareMat?.name ?? zone.rareDropTargetId;
          gainedMaterials.unshift({
            materialId: zone.rareDropTargetId,
            name: rareItemName,
            qty: rareQty,
            purity: rarePurity,
          });
        } else {
          // Softening consolation drop on rare miss
          const bonusMatId = zone.secondaryDropIds[0];
          const bonusMat = MATERIALS.find((m) => m.id === bonusMatId);
          const consolationPurity = rollGatheredMaterialPurity(workerPurityParams);
          addMaterialUnits(nextMaterials, nextPurities, bonusMatId, 2, consolationPurity);
          gainedMaterials.push({
            materialId: bonusMatId,
            name: bonusMat?.name ?? bonusMatId,
            qty: 2,
            purity: consolationPurity,
          });
        }
      } else {
        // Failed / ambushed trip: minor salvage if cautious
        if (action.stance === 'cautious') {
          const salvageId = zone.secondaryDropIds[0];
          const salvageMat = MATERIALS.find((m) => m.id === salvageId);
          addMaterialUnits(nextMaterials, nextPurities, salvageId, 1, 'Cracked');
          gainedMaterials.push({
            materialId: salvageId,
            name: salvageMat?.name ?? salvageId,
            qty: 1,
            purity: 'Cracked',
          });
        }
      }

      const nextGemInventory = { ...state.gemInventory };
      const gainedGems: EnchantmentGemDropSummary[] = [];
      if (rollSuccess && zone.workerRole === 'hunter' && zone.entityIds.length > 0) {
        for (const entId of zone.entityIds) {
          const drops = rollMobGemDrops(entId, effectiveRareChance);
          for (const d of drops) {
            addGemUnits(nextGemInventory, d.gemId, d.level, d.qty);
            gainedGems.push({
              gemId: d.gemId,
              gemName: ENCHANTMENT_GEM_BY_ID[d.gemId]?.name ?? d.gemId,
              level: d.level,
              qty: d.qty,
            });
          }
        }
      }

      const newPityBonus = rollRare ? 0 : Math.min(60, pityBonus + 5);
      const xpGained = rollSuccess ? (action.stance === 'deep' ? 35 : 24) : 12;
      const totalXp = worker.xp + xpGained;
      const leveledUp = totalXp >= 100;

      const nextWorkers = state.workers.map((w) => {
        if (w.id !== worker.id) return w;
        return {
          ...w,
          level: leveledUp ? w.level + 1 : w.level,
          xp: totalXp % 100,
          dailyWage: leveledUp ? w.dailyWage + 4 : w.dailyWage,
          morale: rollSuccess ? Math.min(100, w.morale + 3) : Math.max(20, w.morale - 8),
        };
      });

      const summary = rollRare
        ? `${worker.name} triumphed in ${zone.name} and secured ${rareItemName}! Tracking Pity reset to 0%.`
        : rollSuccess
        ? `${worker.name} returned from ${zone.name} with secondary haul (rare miss; Tracking Pity +5% -> +${newPityBonus}%).`
        : `${worker.name} encountered heavy hazard in ${zone.name}! Gear took -${durabilityLost} Durability; Pity +5% -> +${newPityBonus}%.`;

      const guildSp = applyGuildXpWithSp(
        state.guildXp,
        rollRare ? 55 : rollSuccess ? 35 : 12,
        state.xp.researchPoints
      );
      const fameAdd = Math.round((rollRare ? 12 : rollSuccess ? 4 : 0) * (1 + sb.fameGainPct / 100));
      return {
        ...state,
        gold: Math.max(0, state.gold - zone.feeGold),
        fame: state.fame + fameAdd,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        xp:
          guildSp.guildSpGained > 0
            ? { ...state.xp, researchPoints: guildSp.nextResearchPoints }
            : state.xp,
        materials: nextMaterials,
        materialPurities: nextPurities,
        gemInventory: nextGemInventory,
        gearVault: nextVault,
        workers: nextWorkers,
        expeditionPity: { ...state.expeditionPity, [zone.id]: newPityBonus },
        lastExpeditionReport: {
          id: `exp_${Date.now().toString(36)}`,
          day: state.day,
          zoneName: zone.name,
          workerName: worker.name,
          stance: action.stance,
          success: rollSuccess,
          rareDropped: rollRare,
          rareItemName,
          gainedMaterials,
          gainedGems: gainedGems.length > 0 ? gainedGems : undefined,
          durabilityLost,
          xpGained,
          leveledUp,
          newPityBonus,
          summary,
        },
      };
    }

    case 'DISPATCH_SQUAD_EXPEDITION': {
      const maxSlots = getMaxConcurrentExpeditions(state.guildLevel);
      const maxParty = getMaxPartySizeForGuildLevel(state.guildLevel);
      const mode: ExpeditionDispatchMode = action.dispatchMode ?? 'own_guild';
      if (state.gold < action.totalGoldCost) return state;

      let squad: HiredWorker[] = [];
      if (mode === 'own_guild') {
        if (action.workerIds.length === 0 || action.workerIds.length > maxParty) return state;
        const busyIds = new Set(state.activeExpeditions.flatMap((e) => e.workerIds));
        squad = state.workers.filter(
          (w) => action.workerIds.includes(w.id) && !busyIds.has(w.id) && (w.injuredDaysLeft ?? 0) <= 0
        );
        if (squad.length === 0) return state;
      }

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const biome = getWorldBiomeById(action.biomeId);
      const provision = getProvisionTierById(action.provisionTierId);
      const charterStanding =
        mode === 'external_charter' && action.externalGuildId
          ? state.guildStandings[action.externalGuildId] ?? 0
          : 0;

      if (action.resolveImmediately) {
        const marketSpec =
          DYNAMIC_MARKET_EVENTS.find((e) => e.id === state.activeMarketEvent.eventId) ?? null;
        const report = simulateSquadExpedition({
          day: state.day,
          biomeId: biome.id,
          squad,
          gearVault: state.gearVault,
          focus: action.focus,
          provisionTierId: action.provisionTierId,
          withHazardSupplies: action.withHazardSupplies,
          guildLevel: state.guildLevel,
          marketRiskDelta: marketSpec?.minerRiskDelta ?? 0,
          skillBonuses: sb,
          dispatchMode: mode,
          externalGuildId: action.externalGuildId,
          guildStanding: charterStanding,
        });
        report.totalGoldSpent = action.totalGoldCost;
        report.netProfitGold = report.estimatedLootValueGold - action.totalGoldCost;

        const nextMaterials = { ...state.materials };
        const nextPurities = { ...state.materialPurities };
        for (const drop of report.totalLoot) {
          addMaterialUnits(nextMaterials, nextPurities, drop.materialId, drop.qty, drop.purity);
        }
        const nextGemInventory = { ...state.gemInventory };
        if (report.totalGems) {
          for (const gDrop of report.totalGems) {
            addGemUnits(nextGemInventory, gDrop.gemId, gDrop.level, gDrop.qty);
          }
        }

        let nextVault = state.gearVault;
        let nextWorkers = state.workers;

        if (mode === 'own_guild' && report.durabilityLost > 0) {
          const squadGearIds = new Set<string>();
          squad.forEach((w) => {
            if (w.equippedPrimaryId) squadGearIds.add(w.equippedPrimaryId);
            if (w.equippedArmorId) squadGearIds.add(w.equippedArmorId);
          });
          nextVault = state.gearVault.map((g) =>
            squadGearIds.has(g.id)
              ? { ...g, durability: Math.max(0, g.durability - report.durabilityLost) }
              : g
          );

          const injuryMap = new Map(report.injuredWorkers.map((i) => [i.workerId, i.daysLeft]));
          const leveledNames: string[] = [];
          nextWorkers = state.workers.map((w) => {
            if (!action.workerIds.includes(w.id)) return w;
            const totalXp = w.xp + report.workerXpGained;
            const levelsGained = Math.floor(totalXp / 100);
            if (levelsGained > 0) leveledNames.push(w.name);
            return {
              ...w,
              level: w.level + levelsGained,
              xp: totalXp % 100,
              dailyWage: w.dailyWage + levelsGained * 4,
              morale:
                report.outcomeTier === 'critical_failure'
                  ? Math.max(15, w.morale - 10)
                  : Math.min(100, w.morale + 3),
              injuredDaysLeft: Math.max(w.injuredDaysLeft ?? 0, injuryMap.get(w.id) ?? 0),
            };
          });
          report.leveledUpWorkerNames = leveledNames;
        }

        const guildSp = applyGuildXpWithSp(
          state.guildXp,
          report.guildXpGained,
          state.xp.researchPoints
        );
        const garrisonMult =
          mode === 'external_charter' && action.externalGuildId === 'crown_garrison' ? 1.25 : 1.0;
        const fameGain = Math.round(
          (report.outcomeTier === 'triumphant' ? 14 : report.outcomeTier === 'completed' ? 6 : 0) *
            garrisonMult *
            (1 + sb.fameGainPct / 100)
        );
        const nextStandings =
          mode === 'external_charter' &&
          action.externalGuildId &&
          report.outcomeTier !== 'critical_failure'
            ? {
                ...state.guildStandings,
                [action.externalGuildId]: Math.min(
                  150,
                  (state.guildStandings[action.externalGuildId] ?? 0) + 2
                ),
              }
            : state.guildStandings;

        return {
          ...state,
          gold: Math.max(0, state.gold - action.totalGoldCost),
          fame: state.fame + fameGain,
          guildXp: guildSp.nextGuildXp,
          guildLevel: guildSp.nextGuildLevel,
          guildStandings: nextStandings,
          xp:
            guildSp.guildSpGained > 0
              ? { ...state.xp, researchPoints: guildSp.nextResearchPoints }
              : state.xp,
          materials: nextMaterials,
          materialPurities: nextPurities,
          gemInventory: nextGemInventory,
          gearVault: nextVault,
          workers: nextWorkers,
          lastDetailedExpeditionReport: report,
          detailedExpeditionHistory: [report, ...state.detailedExpeditionHistory].slice(0, 10),
        };
      }

      if (state.activeExpeditions.length >= maxSlots) return state;

      const slot: ActiveExpeditionSlot = {
        id: `aexp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        biomeId: biome.id,
        biomeName: biome.name,
        focus: action.focus,
        dispatchMode: mode,
        externalGuildId: mode === 'external_charter' ? action.externalGuildId : undefined,
        provisionTierId: provision.id,
        provisionName: provision.name,
        withHazardSupplies: action.withHazardSupplies,
        workerIds: mode === 'external_charter' ? [] : squad.map((w) => w.id),
        launchedDay: state.day,
        travelHoursRoundTrip: biome.travelHoursRoundTrip,
        onSiteDurationHours: provision.durationHours,
        durationHours: action.durationHours,
        hoursRemaining: action.durationHours,
        totalGoldPaid: action.totalGoldCost,
      };

      return {
        ...state,
        gold: Math.max(0, state.gold - action.totalGoldCost),
        activeExpeditions: [...state.activeExpeditions, slot],
      };
    }

    case 'RESOLVE_ACTIVE_EXPEDITION': {
      const exp = state.activeExpeditions.find((e) => e.id === action.expeditionId);
      if (!exp) return state;
      const mode: ExpeditionDispatchMode = exp.dispatchMode ?? 'own_guild';
      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const squad =
        mode === 'external_charter'
          ? []
          : state.workers.filter((w) => exp.workerIds.includes(w.id));
      const marketSpec =
        DYNAMIC_MARKET_EVENTS.find((e) => e.id === state.activeMarketEvent.eventId) ?? null;
      const charterStanding =
        mode === 'external_charter' && exp.externalGuildId
          ? state.guildStandings[exp.externalGuildId] ?? 0
          : 0;

      const report = simulateSquadExpedition({
        day: state.day,
        biomeId: exp.biomeId,
        squad,
        gearVault: state.gearVault,
        focus: exp.focus,
        provisionTierId: exp.provisionTierId,
        withHazardSupplies: exp.withHazardSupplies,
        guildLevel: state.guildLevel,
        marketRiskDelta: marketSpec?.minerRiskDelta ?? 0,
        skillBonuses: sb,
        dispatchMode: mode,
        externalGuildId: exp.externalGuildId,
        guildStanding: charterStanding,
      });
      report.totalGoldSpent = exp.totalGoldPaid;
      report.netProfitGold = report.estimatedLootValueGold - exp.totalGoldPaid;

      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      for (const drop of report.totalLoot) {
        addMaterialUnits(nextMaterials, nextPurities, drop.materialId, drop.qty, drop.purity);
      }
      const nextGemInventory = { ...state.gemInventory };
      if (report.totalGems) {
        for (const gDrop of report.totalGems) {
          addGemUnits(nextGemInventory, gDrop.gemId, gDrop.level, gDrop.qty);
        }
      }

      let nextVault = state.gearVault;
      let nextWorkers = state.workers;

      if (mode === 'own_guild' && report.durabilityLost > 0) {
        const squadGearIds = new Set<string>();
        squad.forEach((w) => {
          if (w.equippedPrimaryId) squadGearIds.add(w.equippedPrimaryId);
          if (w.equippedArmorId) squadGearIds.add(w.equippedArmorId);
        });
        nextVault = state.gearVault.map((g) =>
          squadGearIds.has(g.id)
            ? { ...g, durability: Math.max(0, g.durability - report.durabilityLost) }
            : g
        );

        const injuryMap = new Map(report.injuredWorkers.map((i) => [i.workerId, i.daysLeft]));
        const leveledNames: string[] = [];
        nextWorkers = state.workers.map((w) => {
          if (!exp.workerIds.includes(w.id)) return w;
          const totalXp = w.xp + report.workerXpGained;
          const levelsGained = Math.floor(totalXp / 100);
          if (levelsGained > 0) leveledNames.push(w.name);
          return {
            ...w,
            level: w.level + levelsGained,
            xp: totalXp % 100,
            dailyWage: w.dailyWage + levelsGained * 4,
            morale:
              report.outcomeTier === 'critical_failure'
                ? Math.max(15, w.morale - 10)
                : Math.min(100, w.morale + 3),
            injuredDaysLeft: Math.max(w.injuredDaysLeft ?? 0, injuryMap.get(w.id) ?? 0),
          };
        });
        report.leveledUpWorkerNames = leveledNames;
      }

      const guildSp = applyGuildXpWithSp(
        state.guildXp,
        report.guildXpGained,
        state.xp.researchPoints
      );
      const garrisonMult =
        mode === 'external_charter' && exp.externalGuildId === 'crown_garrison' ? 1.25 : 1.0;
      const fameGain = Math.round(
        (report.outcomeTier === 'triumphant' ? 14 : report.outcomeTier === 'completed' ? 6 : 0) *
          garrisonMult *
          (1 + sb.fameGainPct / 100)
      );
      const nextStandings =
        mode === 'external_charter' &&
        exp.externalGuildId &&
        report.outcomeTier !== 'critical_failure'
          ? {
              ...state.guildStandings,
              [exp.externalGuildId]: Math.min(
                150,
                (state.guildStandings[exp.externalGuildId] ?? 0) + 2
              ),
            }
          : state.guildStandings;

      return {
        ...state,
        fame: state.fame + fameGain,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        guildStandings: nextStandings,
        xp:
          guildSp.guildSpGained > 0
            ? { ...state.xp, researchPoints: guildSp.nextResearchPoints }
            : state.xp,
        materials: nextMaterials,
        materialPurities: nextPurities,
        gemInventory: nextGemInventory,
        gearVault: nextVault,
        workers: nextWorkers,
        activeExpeditions: state.activeExpeditions.filter((e) => e.id !== exp.id),
        lastDetailedExpeditionReport: report,
        detailedExpeditionHistory: [report, ...state.detailedExpeditionHistory].slice(0, 10),
      };
    }

    case 'HEAL_WORKER': {
      if (state.gold < action.costGold) return state;
      return {
        ...state,
        gold: Math.max(0, state.gold - action.costGold),
        workers: state.workers.map((w) =>
          w.id === action.workerId ? { ...w, injuredDaysLeft: 0, morale: Math.min(100, w.morale + 6) } : w
        ),
      };
    }

    case 'FULFILL_GUILD_CONTRACT': {
      const contract = GUILD_CONTRACTS.find((c) => c.id === action.contractId);
      const gear = state.gearVault.find((g) => g.id === action.gearId);
      if (!contract || !gear) return state;

      const qSpec = QUALITY_CLASSES.find((q) => q.id === gear.qualityClass);
      const qOrder = qSpec?.tierOrder ?? 0;
      if (!contract.requiredTypeIds.includes(gear.typeId)) return state;
      if (qOrder < contract.minQualityTier) return state;
      if (contract.maxWeightKg && gear.weightKg > contract.maxWeightKg) return state;
      if (contract.minDurability && gear.durability < contract.minDurability) return state;

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const standingBonusMult = 1 + (state.guildStandings[contract.guildId] ?? 0) / 150;
      const rewardGold = Math.round(
        (contract.rewardGold + gear.estimatedValue * 0.45) *
          standingBonusMult *
          (1 + sb.commissionBonusGoldPct / 100)
      );

      const repGain = Math.round(contract.rewardReputation * (1 + sb.guildRepBonusPct / 100));
      const nextStandings = { ...state.guildStandings };
      nextStandings[contract.guildId] = Math.min(
        100,
        (nextStandings[contract.guildId] ?? 0) + repGain
      );
      if (contract.guildId === 'iron_vanguard' || contract.guildId === 'crown_garrison') {
        nextStandings['shadow_syndicate'] = Math.max(0, (nextStandings['shadow_syndicate'] ?? 0) - 4);
      } else if (contract.guildId === 'shadow_syndicate') {
        nextStandings['crown_garrison'] = Math.max(0, (nextStandings['crown_garrison'] ?? 0) - 4);
      }

      const nextWorkers = state.workers.map((w) => ({
        ...w,
        equippedPrimaryId: w.equippedPrimaryId === gear.id ? null : w.equippedPrimaryId,
        equippedArmorId: w.equippedArmorId === gear.id ? null : w.equippedArmorId,
      }));

      const nextLoadout: PlayerLoadout = {
        weaponId: state.playerLoadout.weaponId === gear.id ? null : state.playerLoadout.weaponId,
        armorId: state.playerLoadout.armorId === gear.id ? null : state.playerLoadout.armorId,
        offhandId: state.playerLoadout.offhandId === gear.id ? null : state.playerLoadout.offhandId,
        ringId: state.playerLoadout.ringId === gear.id ? null : state.playerLoadout.ringId,
        braceletId: state.playerLoadout.braceletId === gear.id ? null : state.playerLoadout.braceletId,
        necklaceId: state.playerLoadout.necklaceId === gear.id ? null : state.playerLoadout.necklaceId,
      };

      const xpContract = applyProgressionXpGain(state.xp, {
        typeId: gear.typeId,
        blueprintId: gear.blueprintId,
        mainRawXp: 24,
        typeRawXp: 12,
        xpMultiplier: 1 + sb.xpGainPct / 100,
      });

      const guildSp = applyGuildXpWithSp(
        state.guildXp,
        90 + contract.minQualityTier * 28,
        xpContract.nextXp.researchPoints
      );
      const contractFame = Math.round(contract.rewardFame * (1 + sb.fameGainPct / 100));
      return {
        ...state,
        gold: state.gold + rewardGold,
        dailySalesTrack: state.dailySalesTrack + rewardGold,
        fame: state.fame + contractFame,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        xp: {
          ...xpContract.nextXp,
          researchPoints: guildSp.nextResearchPoints,
        },
        guildStandings: nextStandings,
        completedContractIds: state.completedContractIds.includes(contract.id)
          ? state.completedContractIds
          : [...state.completedContractIds, contract.id],
        gearVault: state.gearVault.filter((g) => g.id !== gear.id),
        heldGearId: state.heldGearId === gear.id ? null : state.heldGearId,
        workers: nextWorkers,
        shopFurniture: state.shopFurniture.map((f) => ({
          ...f,
          displayedGearIds: f.displayedGearIds.map((id) => (id === gear.id ? '' : id)),
        })),
        playerLoadout: nextLoadout,
      };
    }

    case 'EQUIP_PLAYER_LOADOUT': {
      return {
        ...state,
        playerLoadout: {
          ...state.playerLoadout,
          [action.slot]: action.gearId,
        },
      };
    }

    case 'COMPLETE_BIOME_RUN': {
      const supplyCost = action.goldCost ?? 0;
      if (supplyCost > 0 && state.gold < supplyCost) return state;

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const nextMaterials = { ...state.materials };
      const nextPurities = { ...state.materialPurities };
      const nextGemInventory = { ...state.gemInventory };
      if (action.victory) {
        for (const drop of action.lootMaterials) {
          addMaterialUnits(nextMaterials, nextPurities, drop.materialId, drop.qty, drop.purity);
        }
        if (action.lootGems) {
          for (const gDrop of action.lootGems) {
            addGemUnits(nextGemInventory, gDrop.gemId, gDrop.level, gDrop.qty);
          }
        }
      }

      const equippedIds = new Set(
        Object.values(state.playerLoadout).filter((id): id is string => Boolean(id))
      );
      const adjDurLoss = Math.max(
        1,
        Math.round(action.durabilityLoss * Math.max(0.4, 1 - sb.gearDurabilityPreservationPct / 100))
      );
      const nextVault = state.gearVault.map((g) =>
        equippedIds.has(g.id)
          ? { ...g, durability: Math.max(0, g.durability - adjDurLoss) }
          : g
      );
      const xpApplied = action.victory
        ? applyProgressionXpGain(state.xp, {
            mainRawXp: 22,
            xpMultiplier: 1 + sb.xpGainPct / 100,
          })
        : { nextXp: state.xp };
      const guildSp = applyGuildXpWithSp(
        state.guildXp,
        action.guildXpGain ?? (action.victory ? 32 : 8),
        xpApplied.nextXp.researchPoints
      );
      const biomeFame = Math.round(action.fameReward * (1 + sb.fameGainPct / 100));

      return {
        ...state,
        gold: Math.max(0, state.gold - supplyCost + action.goldReward),
        fame: state.fame + biomeFame,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        xp: {
          ...xpApplied.nextXp,
          researchPoints: guildSp.nextResearchPoints,
        },
        materials: nextMaterials,
        materialPurities: nextPurities,
        gemInventory: nextGemInventory,
        gearVault: nextVault,
        endlessDepthUnlocked: action.advanceEndless
          ? state.endlessDepthUnlocked + 1
          : state.endlessDepthUnlocked,
      };
    }

    case 'SET_TIME_SPEED':
      return { ...state, timeSpeed: action.speed };

    case 'TICK_TIME': {
      if (state.timeSpeed === 0 || action.deltaMinutes <= 0) return state;
      const nextClock = state.shopClockMinutes + action.deltaMinutes;
      if (nextClock >= 22 * 60) {
        return advanceSingleDay(state, 0);
      }
      const nextActiveExpeditions =
        state.activeExpeditions.length > 0
          ? state.activeExpeditions.map((exp) => ({
              ...exp,
              hoursRemaining: Math.max(
                0,
                Number((exp.hoursRemaining - action.deltaMinutes / 60).toFixed(2))
              ),
            }))
          : state.activeExpeditions;

      const nextRemaining = state.activeCustomer.remainingMinutes - action.deltaMinutes;
      if (nextRemaining <= 0) {
        const nextSeed = state.customerSeed + 37;
        return {
          ...state,
          shopClockMinutes: nextClock,
          customerSeed: nextSeed,
          activeExpeditions: nextActiveExpeditions,
          activeCustomer: generateCustomerCommission(
            state.day,
            nextSeed,
            state.unlockedBlueprintIds,
            state.fame
          ),
        };
      }
      return {
        ...state,
        shopClockMinutes: nextClock,
        activeExpeditions: nextActiveExpeditions,
        activeCustomer: {
          ...state.activeCustomer,
          remainingMinutes: nextRemaining,
        },
      };
    }

    case 'NEXT_CUSTOMER': {
      const nextSeed = state.customerSeed + 37;
      return {
        ...state,
        customerSeed: nextSeed,
        activeCustomer: generateCustomerCommission(
          state.day,
          nextSeed,
          state.unlockedBlueprintIds,
          state.fame
        ),
      };
    }

    case 'CHAT_CUSTOMER': {
      if (state.activeCustomer.chatCount >= 2) return state;
      const nextTrust = Math.min(100, state.activeCustomer.npc.relationshipScore + 4);
      return {
        ...state,
        activeCustomer: {
          ...state.activeCustomer,
          chatCount: state.activeCustomer.chatCount + 1,
          remainingMinutes: Math.min(60, state.activeCustomer.remainingMinutes + 5),
          npc: {
            ...state.activeCustomer.npc,
            relationshipScore: nextTrust,
          },
        },
      };
    }

    case 'GIFT_CUSTOMER': {
      if (state.activeCustomer.giftGiven || state.gold < 30) return state;
      const nextTrust = Math.min(100, state.activeCustomer.npc.relationshipScore + 18);
      return {
        ...state,
        gold: state.gold - 30,
        fame: state.fame + 5,
        activeCustomer: {
          ...state.activeCustomer,
          giftGiven: true,
          remainingMinutes: Math.min(60, state.activeCustomer.remainingMinutes + 10),
          npc: {
            ...state.activeCustomer.npc,
            relationshipScore: nextTrust,
          },
        },
      };
    }

    case 'DELIVER_COMMISSION_ITEM': {
      const comm = state.activeCustomer;
      if (comm.completed) return state;
      const item = state.gearVault.find((g) => g.id === action.gearId);
      if (!item) return state;

      const check = evaluateCommissionItemMatch(item, comm);
      if (!check.canDeliver) return state;

      const synergies = computeWorkshopSynergies(
        state.workshopStations,
        state.shopFurniture,
        state.shopExpansionLevel,
        state.gearVault
      );
      const marketSpec =
        DYNAMIC_MARKET_EVENTS.find((e) => e.id === state.activeMarketEvent.eventId) ??
        DYNAMIC_MARKET_EVENTS[0];
      const marketMult = marketSpec.sellTypeMultipliers[item.typeId] ?? 1.0;
      const trafficBonus = 1 + synergies.shopTrafficPct / 100;
      const trustBonus = 1 + Math.max(0, comm.npc.relationshipScore) / 350;
      const exactBonus = check.exactBlueprint ? 1.25 : 1.0;

      const sb = aggregateSkillBonuses(state.playerSkillRanks);
      const itemPayout = Math.max(
        comm.rewardGoldPerItem,
        Math.round(
          Math.max(item.estimatedValue, comm.rewardGoldPerItem) *
            trafficBonus *
            trustBonus *
            marketMult *
            exactBonus *
            (1 + sb.offerGoldPct / 100)
        )
      );

      const nextDelivered = [...comm.deliveredGearIds, item.id];
      const nowCompleted = nextDelivered.length >= comm.requiredQty;
      const commBonusGold = nowCompleted
        ? Math.round(comm.bonusGoldOnCompletion * (1 + sb.commissionBonusGoldPct / 100))
        : 0;
      const totalGoldEarned = itemPayout + commBonusGold;
      const totalFameGain = Math.round(
        ((item.auctionEligible ? 12 : 5) + (nowCompleted ? comm.bonusFame : 0)) *
          (1 + sb.fameGainPct / 100)
      );

      const commXpMult = 1 + sb.commissionBonusXpPct / 100;
      const commGuildXp = Math.round(
        (nowCompleted ? 45 + comm.minQualityTier * 15 : 16) * commXpMult
      );
      const xpDelivery = applyProgressionXpGain(state.xp, {
        typeId: item.typeId,
        blueprintId: item.blueprintId,
        mainRawXp: Math.round((nowCompleted ? 28 : 12) * commXpMult),
        typeRawXp: Math.round(14 * commXpMult),
        blueprintRawXp: Math.round(8 * commXpMult),
        xpMultiplier: 1 + sb.xpGainPct / 100,
      });
      const guildSp = applyGuildXpWithSp(
        state.guildXp,
        commGuildXp,
        xpDelivery.nextXp.researchPoints
      );
      const nextLoadout: PlayerLoadout = {
        weaponId: state.playerLoadout.weaponId === item.id ? null : state.playerLoadout.weaponId,
        armorId: state.playerLoadout.armorId === item.id ? null : state.playerLoadout.armorId,
        offhandId: state.playerLoadout.offhandId === item.id ? null : state.playerLoadout.offhandId,
        ringId: state.playerLoadout.ringId === item.id ? null : state.playerLoadout.ringId,
        braceletId: state.playerLoadout.braceletId === item.id ? null : state.playerLoadout.braceletId,
        necklaceId: state.playerLoadout.necklaceId === item.id ? null : state.playerLoadout.necklaceId,
      };
      return {
        ...state,
        gold: state.gold + totalGoldEarned,
        dailySalesTrack: state.dailySalesTrack + totalGoldEarned,
        fame: state.fame + totalFameGain,
        guildXp: guildSp.nextGuildXp,
        guildLevel: guildSp.nextGuildLevel,
        xp: {
          ...xpDelivery.nextXp,
          researchPoints: guildSp.nextResearchPoints,
        },
        gearVault: state.gearVault.filter((g) => g.id !== item.id),
        heldGearId: state.heldGearId === item.id ? null : state.heldGearId,
        shopFurniture: state.shopFurniture.map((f) => ({
          ...f,
          displayedGearIds: f.displayedGearIds.map((id) => (id === item.id ? '' : id)),
        })),
        playerLoadout: nextLoadout,
        activeCustomer: {
          ...comm,
          deliveredGearIds: nextDelivered,
          completed: nowCompleted,
          npc: {
            ...comm.npc,
            relationshipScore: Math.min(
              100,
              comm.npc.relationshipScore + (nowCompleted ? 16 : 6)
            ),
          },
        },
      };
    }

    case 'TOWN_NPC_CHAT': {
      const used = state.dailyNpcChats[action.npcKey] ?? 0;
      if (used >= 2) return state;
      const trustKey = action.npcId ?? action.npcKey;
      const baseTrust = state.townNpcTrust[trustKey] ?? action.currentScore;
      const nextScore = Math.min(100, baseTrust + 3);
      return {
        ...state,
        dailyNpcChats: {
          ...state.dailyNpcChats,
          [action.npcKey]: used + 1,
        },
        townNpcTrust: {
          ...state.townNpcTrust,
          [trustKey]: nextScore,
        },
        townNpcs: action.npcId
          ? state.townNpcs.map((npc) =>
              npc.id === action.npcId
                ? {
                    ...npc,
                    relationshipScore: nextScore,
                    relationshipTier: getRelationshipTierLabel(nextScore),
                  }
                : npc
            )
          : state.townNpcs,
      };
    }

    case 'TOWN_NPC_GIFT': {
      const used = state.dailyNpcGifts[action.npcKey] ?? 0;
      if (used >= 1 || state.gold < 30) return state;
      const trustKey = action.npcId ?? action.npcKey;
      const baseTrust = state.townNpcTrust[trustKey] ?? action.currentScore;
      const nextScore = Math.min(100, baseTrust + 18);
      return {
        ...state,
        gold: state.gold - 30,
        fame: state.fame + 5,
        dailyNpcGifts: {
          ...state.dailyNpcGifts,
          [action.npcKey]: used + 1,
        },
        townNpcTrust: {
          ...state.townNpcTrust,
          [trustKey]: nextScore,
        },
        townNpcs: action.npcId
          ? state.townNpcs.map((npc) =>
              npc.id === action.npcId
                ? {
                    ...npc,
                    relationshipScore: nextScore,
                    relationshipTier: getRelationshipTierLabel(nextScore),
                  }
                : npc
            )
          : state.townNpcs,
      };
    }

    case 'UPDATE_TOWN_NPC': {
      return {
        ...state,
        townNpcs: state.townNpcs.map((npc) => {
          if (npc.id !== action.npcId) return npc;
          const merged = { ...npc, ...action.patch };
          const score = Math.max(-100, Math.min(100, merged.relationshipScore));
          return {
            ...merged,
            relationshipScore: score,
            relationshipTier: getRelationshipTierLabel(score),
          };
        }),
      };
    }

    case 'COUNTER_HAGGLE_RESULT': {
      const comm = state.activeCustomer;
      const nextTrust = Math.max(-100, Math.min(100, comm.npc.relationshipScore + action.trustDelta));
      return {
        ...state,
        gold: state.gold + (action.accepted ? action.goldEarned : 0),
        dailySalesTrack: state.dailySalesTrack + (action.accepted ? action.goldEarned : 0),
        fame: state.fame + (action.accepted ? action.fameGain : 0),
        activeCustomer: {
          ...comm,
          completed: action.accepted ? true : comm.completed,
          npc: {
            ...comm.npc,
            relationshipScore: nextTrust,
          },
        },
      };
    }

    case 'MOVE_SHOP_OBJECT': {
      const bounds = getShopInteriorBounds(state.shopExpansionLevel);
      const clampedX = Math.max(bounds.minX + 0.35, Math.min(bounds.maxX - 0.35, action.x));
      const clampedZ = Math.max(bounds.minZ + 0.35, Math.min(bounds.maxZ - 0.35, action.z));

      if (action.isCore) {
        const key = action.id as CoreStationId;
        const prev = state.coreStationTransforms[key];
        if (!prev) return state;
        return {
          ...state,
          coreStationTransforms: {
            ...state.coreStationTransforms,
            [key]: {
              x: Number(clampedX.toFixed(2)),
              z: Number(clampedZ.toFixed(2)),
              rotY: action.rotY !== undefined ? action.rotY : prev.rotY,
            },
          },
        };
      }

      return {
        ...state,
        shopFurniture: state.shopFurniture.map((f) =>
          f.id === action.id
            ? {
                ...f,
                x: Number(clampedX.toFixed(2)),
                z: Number(clampedZ.toFixed(2)),
                rotY: action.rotY !== undefined ? action.rotY : f.rotY,
              }
            : f
        ),
      };
    }

    case 'BUY_SHOP_FURNITURE': {
      const spec = SHOP_FURNITURE_CATALOG.find((c) => c.id === action.catalogId);
      if (!spec || state.gold < spec.costGold) return state;

      const bounds = getShopInteriorBounds(state.shopExpansionLevel);
      const occupied = [
        ...Object.values(state.coreStationTransforms).map((t) => ({ x: t.x, z: t.z })),
        ...state.shopFurniture.map((f) => ({ x: f.x, z: f.z })),
      ];

      // Candidate coordinates prioritizing new wing spaces when unlocked
      const candidateSpots: Array<[number, number]> =
        state.shopExpansionLevel >= 1
          ? [
              [6.2, 1.8],
              [6.2, -1.6],
              [8.4, 1.8],
              [8.4, -1.6],
              [-6.4, -1.5],
              [-6.4, 1.5],
              [0.0, -6.8],
              [2.6, -6.8],
              [-2.6, -6.8],
              [2.2, 3.0],
              [1.4, -2.8],
              [-1.4, -1.2],
            ]
          : [
              [2.4, 2.9],
              [1.8, -3.4],
              [-2.0, -2.5],
              [-1.8, 1.4],
              [2.2, -0.6],
              [0.4, -2.6],
            ];

      let spawnX = Math.max(bounds.minX + 0.9, Math.min(bounds.maxX - 0.9, candidateSpots[0][0]));
      let spawnZ = Math.max(bounds.minZ + 0.9, Math.min(bounds.maxZ - 0.9, candidateSpots[0][1]));
      for (const [cx, cz] of candidateSpots) {
        if (cx < bounds.minX + 0.6 || cx > bounds.maxX - 0.6 || cz < bounds.minZ + 0.6 || cz > bounds.maxZ - 0.6) {
          continue;
        }
        const clear = occupied.every((o) => Math.hypot(o.x - cx, o.z - cz) > 1.25);
        if (clear) {
          spawnX = cx;
          spawnZ = cz;
          break;
        }
      }

      const newFurniture: PlacedShopFurniture = {
        id: `furn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        catalogId: spec.id,
        name: spec.name,
        kind: spec.kind,
        stationType: spec.stationType,
        x: spawnX,
        z: spawnZ,
        rotY: spawnX > 4 ? -Math.PI / 2 : spawnX < -4 ? Math.PI / 2 : 0,
        slotCapacity: spec.slotCapacity,
        displayedGearIds: [],
      };

      let nextStations = state.workshopStations;
      if (spec.kind === 'workstation' && spec.stationType) {
        // Also sync onto Isometric Workshop Planner grid
        let freeGx = 4;
        let freeGz = 3;
        outer: for (let gz = 0; gz < 8; gz++) {
          for (let gx = 0; gx < 8; gx++) {
            if (!state.workshopStations.some((s) => s.gx === gx && s.gz === gz)) {
              freeGx = gx;
              freeGz = gz;
              break outer;
            }
          }
        }
        nextStations = [
          ...state.workshopStations,
          {
            id: `ws_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 4)}`,
            type: spec.stationType,
            gx: freeGx,
            gz: freeGz,
            rotation: 0,
          },
        ];
      }

      return {
        ...state,
        gold: state.gold - spec.costGold,
        shopFurniture: [...state.shopFurniture, newFurniture],
        workshopStations: nextStations,
      };
    }

    case 'UPGRADE_SHOP_EXPANSION': {
      if (action.targetLevel <= state.shopExpansionLevel) return state;
      const tier = SHOP_EXPANSION_TIERS[action.targetLevel];
      if (!tier || state.gold < tier.costGold) return state;

      const nextTransforms = { ...state.coreStationTransforms };
      if (action.targetLevel >= 1 && nextTransforms.layout_board.x >= 4.0) {
        nextTransforms.layout_board = { x: 10.15, z: -2.2, rotY: 0 };
      }

      return {
        ...state,
        gold: state.gold - tier.costGold,
        shopExpansionLevel: action.targetLevel,
        coreStationTransforms: nextTransforms,
      };
    }

    case 'ASSIGN_SHELF_GEAR': {
      const targetFurn = state.shopFurniture.find((f) => f.id === action.furnitureId);
      if (!targetFurn || action.slotIndex < 0 || action.slotIndex >= targetFurn.slotCapacity) {
        return state;
      }

      if (action.gearId) {
        const gear = state.gearVault.find((g) => g.id === action.gearId);
        if (!gear || gear.assignedToWorkerId) return state;
      }

      const nextFurniture = state.shopFurniture.map((f) => {
        const slots = Array.from({ length: f.slotCapacity }, (_, idx) => {
          const existing = f.displayedGearIds[idx] ?? '';
          if (action.gearId && existing === action.gearId) return '';
          return existing;
        });
        if (f.id === action.furnitureId) {
          slots[action.slotIndex] = action.gearId ?? '';
        }
        return { ...f, displayedGearIds: slots };
      });

      const displayedSet = new Set(
        nextFurniture.flatMap((f) => f.displayedGearIds).filter(Boolean)
      );
      const nextVault = state.gearVault.map((g) => ({
        ...g,
        stockedOnShelf: displayedSet.has(g.id),
      }));

      return {
        ...state,
        shopFurniture: nextFurniture,
        gearVault: nextVault,
        heldGearId:
          action.gearId && state.heldGearId === action.gearId ? null : state.heldGearId,
      };
    }

    case 'REFRESH_HIRE_POOL': {
      if (state.gold < action.costGold) return state;
      return {
        ...state,
        gold: state.gold - action.costGold,
        hireCandidates: generateHirePool(
          state.day + Math.floor(Math.random() * 500) + 1,
          state.guildLevel
        ),
      };
    }

    case 'MERGE_ENCHANTMENT_GEMS': {
      const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
      if (!hasAltar || !ENCHANTMENT_GEM_BY_ID[action.gemId]) return state;
      if (action.level < 1 || action.level > 3) return state;
      const nextGemInventory = { ...state.gemInventory };
      if (!consumeGemUnits(nextGemInventory, action.gemId, action.level, 2)) {
        return state;
      }
      addGemUnits(nextGemInventory, action.gemId, (action.level + 1) as GemLevel, 1);
      return {
        ...state,
        gemInventory: nextGemInventory,
      };
    }

    case 'SOCKET_GEAR_GEM': {
      const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
      if (!hasAltar || !ENCHANTMENT_GEM_BY_ID[action.gemId]) return state;
      const item = state.gearVault.find((g) => g.id === action.gearId);
      if (!item) return state;
      const maxSlots = getMaxGemSlotsForTier(item.tier);
      if (maxSlots <= 0 || action.slotIndex < 0 || action.slotIndex >= maxSlots) return state;

      const nextGemInventory = { ...state.gemInventory };
      if (!consumeGemUnits(nextGemInventory, action.gemId, action.level, 1)) {
        return state;
      }

      const baseRpgStats = item.baseRpgStats ?? item.rpgStats;
      const basePower = item.basePower ?? item.power;
      const baseEstimatedValue = item.baseEstimatedValue ?? item.estimatedValue;
      const currentSockets: (SocketedGemEntry | null)[] = Array.from(
        { length: maxSlots },
        (_, idx) => item.socketedGems?.[idx] ?? null
      );

      const previousGem = currentSockets[action.slotIndex];
      if (previousGem) {
        addGemUnits(nextGemInventory, previousGem.gemId, previousGem.level, 1);
      }

      currentSockets[action.slotIndex] = { gemId: action.gemId, level: action.level };
      const compactOrOrdered = currentSockets.filter((s): s is SocketedGemEntry => Boolean(s));
      // Preserve slot positions accurately when storing sparse slots by keeping array indexed up to last filled or compacting?
      // Better: keep exact slotIndex mapping if we filter only when computing stats!
      const applied = applyGemsToStatsAndPower({
        baseRpgStats,
        basePower,
        baseEstimatedValue,
        primaryStatLabel: item.primaryStatLabel,
        socketedGems: compactOrOrdered,
        typeId: item.typeId,
      });

      return {
        ...state,
        gemInventory: nextGemInventory,
        gearVault: state.gearVault.map((g) =>
          g.id === item.id
            ? {
                ...g,
                baseRpgStats,
                basePower,
                baseEstimatedValue,
                socketedGems: currentSockets.map((s) => s as SocketedGemEntry),
                rpgStats: applied.rpgStats,
                power: applied.power,
                estimatedValue: applied.estimatedValue,
              }
            : g
        ),
      };
    }

    case 'REMOVE_GEAR_GEM': {
      const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
      if (!hasAltar) return state;
      const item = state.gearVault.find((g) => g.id === action.gearId);
      if (!item) return state;
      const maxSlots = getMaxGemSlotsForTier(item.tier);
      if (action.slotIndex < 0 || action.slotIndex >= maxSlots) return state;

      const currentSockets: (SocketedGemEntry | null)[] = Array.from(
        { length: maxSlots },
        (_, idx) => item.socketedGems?.[idx] ?? null
      );
      const removed = currentSockets[action.slotIndex];
      if (!removed) return state;

      const nextGemInventory = { ...state.gemInventory };
      addGemUnits(nextGemInventory, removed.gemId, removed.level, 1);
      currentSockets[action.slotIndex] = null;

      const baseRpgStats = item.baseRpgStats ?? item.rpgStats;
      const basePower = item.basePower ?? item.power;
      const baseEstimatedValue = item.baseEstimatedValue ?? item.estimatedValue;
      const activeSockets = currentSockets.filter((s): s is SocketedGemEntry => Boolean(s));
      const applied = applyGemsToStatsAndPower({
        baseRpgStats,
        basePower,
        baseEstimatedValue,
        primaryStatLabel: item.primaryStatLabel,
        socketedGems: activeSockets,
        typeId: item.typeId,
      });

      return {
        ...state,
        gemInventory: nextGemInventory,
        gearVault: state.gearVault.map((g) =>
          g.id === item.id
            ? {
                ...g,
                baseRpgStats,
                basePower,
                baseEstimatedValue,
                socketedGems: currentSockets.map((s) => s as SocketedGemEntry),
                rpgStats: applied.rpgStats,
                power: applied.power,
                estimatedValue: applied.estimatedValue,
              }
            : g
        ),
      };
    }

    case 'ALLOCATE_SKILL_POINT': {
      const node = SKILL_NODE_BY_ID[action.nodeId];
      if (!node) return state;
      const currentRank = Math.max(0, Math.floor(state.playerSkillRanks[node.id] ?? 0));
      if (currentRank >= node.maxRank) return state;
      if (!isSkillNodeUnlocked(node, state.playerSkillRanks)) return state;
      if (state.xp.researchPoints < node.costPerRank) return state;

      return {
        ...state,
        xp: {
          ...state.xp,
          researchPoints: state.xp.researchPoints - node.costPerRank,
        },
        playerSkillRanks: {
          ...state.playerSkillRanks,
          [node.id]: currentRank + 1,
        },
      };
    }

    case 'RESET_PLAYER_SKILLS': {
      const spent = getSkillSpentSp(state.playerSkillRanks);
      if (spent <= 0) return state;
      const goldCost = action.freeTestMode ? 0 : getSkillResetGoldCost(spent);
      if (!action.freeTestMode && state.gold < goldCost) return state;

      return {
        ...state,
        gold: Math.max(0, state.gold - goldCost),
        xp: {
          ...state.xp,
          researchPoints: state.xp.researchPoints + spent,
        },
        playerSkillRanks: {},
      };
    }

    default:
      return state;
  }
}

interface GameStateContextValue {
  state: GameState;
  synergies: WorkshopSynergies;
  skillBonuses: AggregatedSkillBonuses;
  skillTreeSpentSp: number;
  maxResearchQueueSlots: number;
  activeMarketEventSpec: MarketEventSpec;
  dailyResearchEffortPerDay: number;
  dailyWageTotal: number;
  dailyHearthUpkeep: { goldCost: number; charcoalPotential: number };
  guildTaxDiscountPct: number;
  dispatch: React.Dispatch<GameAction>;
  setTimeSpeed: (speed: TimeSpeed) => void;
  adjustStats: (deltaGold: number, deltaFame: number, advanceDay?: boolean) => void;
  advanceDay: () => void;
  buyMaterial: (
    materialId: string,
    qty: number,
    totalCost: number,
    isRareShop?: boolean,
    purity?: ShopMaterialPurityId
  ) => boolean;
  sellMaterial: (materialId: string, qty: number, goldEarned: number) => boolean;
  buyGear: (item: Omit<VaultGearItem, 'createdDay' | 'source'>) => boolean;
  startResearch: (blueprintId: string) => { ok: boolean; message: string };
  cancelResearch: (blueprintId: string) => void;
  allocateSkillPoint: (nodeId: string) => { ok: boolean; message: string };
  resetPlayerSkills: (freeTestMode?: boolean) => { ok: boolean; message: string };
  smeltAlloy: (recipeId: string) => { ok: boolean; message: string };
  startRefiningJob: (
    materialId: string,
    fromPurity: MaterialPurityId,
    toPurity: MaterialPurityId,
    qty: number
  ) => { ok: boolean; message: string };
  sellVaultGear: (gearId: string, saleGold: number, fameGain: number, advanceDay?: boolean) => void;
  repairVaultGear: (gearId: string) => boolean;
  setTextureQuality: (quality: TextureQuality) => void;
  moveShopObject: (id: string, isCore: boolean, x: number, z: number, rotY?: number) => void;
  buyShopFurniture: (catalogId: string) => { ok: boolean; message: string };
  upgradeShopExpansion: (targetLevel: 1 | 2) => { ok: boolean; message: string };
  assignShelfGear: (furnitureId: string, slotIndex: number, gearId: string | null) => void;
  refreshHirePool: (costGold?: number) => boolean;
  mergeEnchantmentGems: (gemId: string, level: 1 | 2 | 3) => { ok: boolean; message: string };
  socketGearGem: (
    gearId: string,
    slotIndex: number,
    gemId: string,
    level: GemLevel
  ) => { ok: boolean; message: string };
  removeGearGem: (gearId: string, slotIndex: number) => { ok: boolean; message: string };
  startForgeJob: (
    job: ActiveForgeJob,
    consumedSlots: { materialId: string; qty: number; purity: MaterialPurityId }[],
    consumedExtras: Record<string, number | { qty: number; purity?: MaterialPurityId }>
  ) => { ok: boolean; message: string };
  collectForgedItem: (
    target: 'hand' | 'storage' | 'shelf',
    furnitureId?: string,
    slotIndex?: number
  ) => { ok: boolean; message: string };
  setHeldGear: (gearId: string | null) => void;
  activeWorldId: string | null;
  activeWorldMeta: WorldMeta | null;
  saveStatus: SaveStatus;
  lastSavedAt: string | null;
  loadWorld: (worldId: string) => Promise<{ ok: boolean; restoredFromBackup?: boolean; error?: string }>;
  createWorld: (name: string) => Promise<WorldMeta>;
  importWorld: (name: string, rawSave: Partial<GameState>) => Promise<WorldMeta>;
  saveCurrentWorld: () => Promise<boolean>;
  unloadWorld: () => Promise<void>;
  updateActiveWorldMeta: (meta: WorldMeta) => void;
  updateTownNpc: (npcId: string, patch: Partial<GeneratedNpc>) => void;
  startSmeltJob: (recipeId: string, totalSeconds: number) => { ok: boolean; message: string };
  dismissSmeltNotice: () => void;
}

const GameStateContext = createContext<GameStateContextValue | null>(null);

const NON_CRITICAL_SAVE_ACTIONS = new Set<GameAction['type']>([
  'HYDRATE_WORLD',
  'TICK_TIME',
  'TICK_CRAFT_JOBS',
  'SET_TIME_SPEED',
]);

export function GameStateProvider({ children }: { children: ReactNode }) {
  const [state, rawDispatch] = useReducer(gameReducer, undefined, createDefaultGameState);
  const [activeWorldId, setActiveWorldId] = useState<string | null>(null);
  const [activeWorldMeta, setActiveWorldMeta] = useState<WorldMeta | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const latestStateRef = useRef(state);
  latestStateRef.current = state;
  const activeWorldIdRef = useRef(activeWorldId);
  activeWorldIdRef.current = activeWorldId;
  const activeWorldMetaRef = useRef(activeWorldMeta);
  activeWorldMetaRef.current = activeWorldMeta;

  const autoSaveTimerRef = useRef<number | null>(null);
  const immediateSaveRef = useRef(false);
  const dirtyRef = useRef(false);
  const skipNextAutoSaveRef = useRef(false);
  const isSavingRef = useRef(false);

  const dispatch = useCallback((action: GameAction) => {
    if (!NON_CRITICAL_SAVE_ACTIONS.has(action.type)) {
      immediateSaveRef.current = true;
    }
    rawDispatch(action);
  }, []);

  const saveCurrentWorld = useCallback(async (): Promise<boolean> => {
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }

    const worldId = activeWorldIdRef.current;
    const prevMeta = activeWorldMetaRef.current;
    if (!worldId || !prevMeta) return false;

    const currentState = latestStateRef.current;
    const nextMeta = buildWorldMeta(worldId, prevMeta.name, prevMeta.createdAt, currentState);
    dirtyRef.current = false;

    setSaveStatus('saving');
    isSavingRef.current = true;
    try {
      const savedMeta = await saveStorage.saveWorld(worldId, nextMeta, currentState);
      if (activeWorldIdRef.current === worldId) {
        activeWorldMetaRef.current = savedMeta;
        setActiveWorldMeta(savedMeta);
        setSaveStatus('saved');
        setLastSavedAt(savedMeta.lastPlayedAt);
      }
      return true;
    } catch {
      dirtyRef.current = true;
      if (activeWorldIdRef.current === worldId) {
        setSaveStatus('error');
      }
      return false;
    } finally {
      isSavingRef.current = false;
    }
  }, []);

  const loadWorld = useCallback(
    async (
      worldId: string
    ): Promise<{ ok: boolean; restoredFromBackup?: boolean; error?: string }> => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      immediateSaveRef.current = false;
      dirtyRef.current = false;
      try {
        const record = await saveStorage.loadWorld<Partial<GameState>>(worldId);
        const hydrated = hydrateGameState(record.save);
        skipNextAutoSaveRef.current = true;
        activeWorldIdRef.current = record.meta.id;
        activeWorldMetaRef.current = record.meta;
        setActiveWorldId(record.meta.id);
        setActiveWorldMeta(record.meta);
        setSaveStatus('saved');
        setLastSavedAt(record.meta.lastPlayedAt);
        rawDispatch({ type: 'HYDRATE_WORLD', state: hydrated });
        return { ok: true, restoredFromBackup: record.restoredFromBackup };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to load world save.',
        };
      }
    },
    []
  );

  const createWorld = useCallback(async (name: string): Promise<WorldMeta> => {
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    immediateSaveRef.current = false;
    dirtyRef.current = false;
    const fresh = createDefaultGameState();
    const id = createWorldId(name);
    const meta = buildWorldMeta(id, name, new Date().toISOString(), fresh);
    const savedMeta = await saveStorage.saveWorld(id, meta, fresh);

    skipNextAutoSaveRef.current = true;
    activeWorldIdRef.current = savedMeta.id;
    activeWorldMetaRef.current = savedMeta;
    setActiveWorldId(savedMeta.id);
    setActiveWorldMeta(savedMeta);
    setSaveStatus('saved');
    setLastSavedAt(savedMeta.lastPlayedAt);
    rawDispatch({ type: 'HYDRATE_WORLD', state: fresh });
    return savedMeta;
  }, []);

  const importWorld = useCallback(
    async (name: string, rawSave: Partial<GameState>): Promise<WorldMeta> => {
      const hydrated = hydrateGameState(rawSave);
      const id = createWorldId(name);
      const meta = buildWorldMeta(id, name, new Date().toISOString(), hydrated);
      const savedMeta = await saveStorage.saveWorld(id, meta, hydrated);
      return savedMeta;
    },
    []
  );

  const unloadWorld = useCallback(async (): Promise<void> => {
    if (activeWorldIdRef.current) {
      await saveCurrentWorld();
    }
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    immediateSaveRef.current = false;
    dirtyRef.current = false;
    skipNextAutoSaveRef.current = true;
    activeWorldIdRef.current = null;
    activeWorldMetaRef.current = null;
    setActiveWorldId(null);
    setActiveWorldMeta(null);
    setSaveStatus('idle');
    setLastSavedAt(null);
    rawDispatch({ type: 'HYDRATE_WORLD', state: createDefaultGameState() });
  }, [saveCurrentWorld]);

  const updateActiveWorldMeta = useCallback((meta: WorldMeta) => {
    if (activeWorldIdRef.current === meta.id) {
      activeWorldMetaRef.current = meta;
      setActiveWorldMeta(meta);
    }
  }, []);

  // Non-starving throttled auto-save + immediate flush for critical player actions
  useEffect(() => {
    if (!activeWorldId) return;
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }

    dirtyRef.current = true;

    if (immediateSaveRef.current) {
      immediateSaveRef.current = false;
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      autoSaveTimerRef.current = window.setTimeout(() => {
        autoSaveTimerRef.current = null;
        void saveCurrentWorld();
      }, 60);
      return;
    }

    // Never cancel/reset an active periodic timer during 1s TICK_TIME ticks
    if (autoSaveTimerRef.current === null) {
      autoSaveTimerRef.current = window.setTimeout(() => {
        autoSaveTimerRef.current = null;
        if (dirtyRef.current) {
          void saveCurrentWorld();
        }
      }, 4500);
    }
  }, [state, activeWorldId, saveCurrentWorld]);

  // Clear pending timer when world unloads or provider unmounts
  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [activeWorldId]);

  // Flush save synchronously with keepalive when closing/reloading tab
  useEffect(() => {
    const flushSave = () => {
      const worldId = activeWorldIdRef.current;
      const prevMeta = activeWorldMetaRef.current;
      if (!worldId || !prevMeta) return;
      const currentState = latestStateRef.current;
      const nextMeta = buildWorldMeta(worldId, prevMeta.name, prevMeta.createdAt, currentState);
      dirtyRef.current = false;
      saveStorage.saveWorldKeepalive(worldId, nextMeta, currentState);
    };
    window.addEventListener('pagehide', flushSave);
    window.addEventListener('beforeunload', flushSave);
    return () => {
      window.removeEventListener('pagehide', flushSave);
      window.removeEventListener('beforeunload', flushSave);
    };
  }, []);

  // Persistent real-time workshop clock (only ticks while inside an active world)
  useEffect(() => {
    if (!activeWorldId || state.timeSpeed === 0) return;
    const timer = window.setInterval(() => {
      dispatch({ type: 'TICK_TIME', deltaMinutes: state.timeSpeed });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeWorldId, state.timeSpeed]);

  // Real-time furnace crafting & smelting job countdown
  const hasActiveCraftJobs = Boolean(
    state.activeForgeJob || state.activeSmeltJob || state.completedSmeltNotice
  );
  useEffect(() => {
    if (!activeWorldId || !hasActiveCraftJobs) return;
    const timer = window.setInterval(() => {
      dispatch({ type: 'TICK_CRAFT_JOBS', deltaSeconds: Math.max(1, state.timeSpeed) });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeWorldId, hasActiveCraftJobs, state.timeSpeed]);

  const synergies = useMemo(
    () =>
      computeWorkshopSynergies(
        state.workshopStations,
        state.shopFurniture,
        state.shopExpansionLevel,
        state.gearVault
      ),
    [state.workshopStations, state.shopFurniture, state.shopExpansionLevel, state.gearVault]
  );

  const skillBonuses = useMemo(
    () => aggregateSkillBonuses(state.playerSkillRanks),
    [state.playerSkillRanks]
  );

  const skillTreeSpentSp = useMemo(
    () => getSkillSpentSp(state.playerSkillRanks),
    [state.playerSkillRanks]
  );

  const maxResearchQueueSlots = 1 + skillBonuses.researchQueueBonus;

  const activeMarketEventSpec = useMemo(
    () =>
      DYNAMIC_MARKET_EVENTS.find((e) => e.id === state.activeMarketEvent.eventId) ??
      DYNAMIC_MARKET_EVENTS[0],
    [state.activeMarketEvent.eventId]
  );

  const dailyResearchEffortPerDay = useMemo(
    () => computeResearchEffortPerDay(state, synergies),
    [state, synergies]
  );

  const dailyWageTotal = useMemo(() => {
    const raw = state.workers.reduce((sum, w) => sum + w.dailyWage, 0);
    return Math.round(raw * Math.max(0.5, 1 - skillBonuses.wageSavingsPct / 100));
  }, [state.workers, skillBonuses.wageSavingsPct]);

  const dailyHearthUpkeep = useMemo(() => computeHearthFuelCost(state), [state]);

  const guildTaxDiscountPct = useMemo(() => {
    const cartel = state.guildStandings['gilded_cartel'] ?? 0;
    const garrison = state.guildStandings['crown_garrison'] ?? 0;
    return Math.min(25, Math.floor((cartel + garrison) / 10));
  }, [state.guildStandings]);

  const value = useMemo<GameStateContextValue>(() => {
    return {
      state,
      synergies,
      skillBonuses,
      skillTreeSpentSp,
      maxResearchQueueSlots,
      activeMarketEventSpec,
      dailyResearchEffortPerDay,
      dailyWageTotal,
      dailyHearthUpkeep,
      guildTaxDiscountPct,
      dispatch,
      setTimeSpeed: (speed) => dispatch({ type: 'SET_TIME_SPEED', speed }),
      adjustStats: (deltaGold, deltaFame, advanceDayFlag) =>
        dispatch({ type: 'ADJUST_STATS', deltaGold, deltaFame, advanceDay: advanceDayFlag }),
      advanceDay: () => dispatch({ type: 'ADVANCE_DAY' }),
      buyMaterial: (materialId, qty, totalCost, isRareShop, purity) => {
        if (state.gold < totalCost) return false;
        dispatch({ type: 'BUY_MATERIAL', materialId, qty, totalCost, isRareShop, purity });
        return true;
      },
      sellMaterial: (materialId, qty, goldEarned) => {
        if ((state.materials[materialId] ?? 0) < qty) return false;
        dispatch({ type: 'SELL_MATERIAL', materialId, qty, goldEarned });
        return true;
      },
      buyGear: (item) => {
        if (state.gold < item.estimatedValue) return false;
        dispatch({ type: 'BUY_GEAR', item });
        return true;
      },
      startResearch: (blueprintId) => {
        const bp = ALL_BLUEPRINTS.find((b) => b.id === blueprintId);
        if (!bp) return { ok: false, message: 'Blueprint not found.' };
        if (state.unlockedBlueprintIds.includes(blueprintId)) {
          return { ok: false, message: `${bp.name} is already unlocked.` };
        }
        if (
          state.activeResearch?.blueprintId === blueprintId ||
          state.researchQueue.some((q) => q.blueprintId === blueprintId)
        ) {
          return { ok: false, message: `${bp.name} is already in your Research Queue.` };
        }
        if (state.activeResearch && state.researchQueue.length >= maxResearchQueueSlots) {
          return {
            ok: false,
            message: `Research Queue full (${state.researchQueue.length}/${maxResearchQueueSlots}). Unlock Research Queue Capacity in Scholar & Drafting or cancel a queued study.`,
          };
        }
        const prereqs = checkBlueprintResearchPrereqs(bp, state);
        if (!prereqs.ok && prereqs.reason) {
          return { ok: false, message: prereqs.reason };
        }
        const focusScale = Math.max(0.65, Math.min(1.25, 1 - synergies.researchBonusPct / 150));
        const goldSkillMult = Math.max(0.5, 1 - skillBonuses.researchGoldDiscountPct / 100);
        const goldCost = bp.isStarter
          ? 0
          : Math.max(5, Math.round(bp.researchCost.gold * focusScale * goldSkillMult));
        const spCost = prereqs.requiredResearchXp;
        if (state.gold < goldCost) {
          return { ok: false, message: `Need ${goldCost}g to fund research for ${bp.name}.` };
        }
        if (state.xp.researchPoints < spCost) {
          return {
            ok: false,
            message: `Need ${spCost} Skill Points (SP) to research ${bp.name} (you have ${state.xp.researchPoints} SP).`,
          };
        }
        const effRequiredEffort = Math.max(
          8,
          Math.round(
            bp.researchCost.effort *
              Math.max(0.45, 1 - skillBonuses.researchDurationReductionPct / 100)
          )
        );
        dispatch({
          type: 'START_RESEARCH',
          blueprintId: bp.id,
          name: bp.name,
          requiredEffort: effRequiredEffort,
          goldCost,
          researchXpCost: spCost,
        });
        const estDays = Math.max(1, Math.ceil(effRequiredEffort / dailyResearchEffortPerDay));
        const costNote = spCost > 0 ? `${goldCost}g + ${spCost} SP` : `${goldCost}g`;
        return {
          ok: true,
          message: state.activeResearch
            ? `Queued ${bp.name} (${costNote} paid · ~${estDays}d at ${dailyResearchEffortPerDay} effort/day).`
            : `Started researching ${bp.name} (${costNote} paid · ~${estDays}d at ${dailyResearchEffortPerDay} effort/day).`,
        };
      },
      cancelResearch: (blueprintId) => dispatch({ type: 'CANCEL_RESEARCH', blueprintId }),
      allocateSkillPoint: (nodeId) => {
        const node = SKILL_NODE_BY_ID[nodeId];
        if (!node) return { ok: false, message: 'Skill node not found.' };
        const currentRank = Math.max(0, Math.floor(state.playerSkillRanks[node.id] ?? 0));
        if (currentRank >= node.maxRank) {
          return { ok: false, message: `${node.name} is already at Max Rank (${node.maxRank}/${node.maxRank}).` };
        }
        if (!isSkillNodeUnlocked(node, state.playerSkillRanks)) {
          return {
            ok: false,
            message: `Unlock a connected parent skill node first before learning ${node.name}.`,
          };
        }
        if (state.xp.researchPoints < node.costPerRank) {
          return {
            ok: false,
            message: `Need ${node.costPerRank} SP for ${node.name} (you have ${state.xp.researchPoints} SP).`,
          };
        }
        dispatch({ type: 'ALLOCATE_SKILL_POINT', nodeId });
        return {
          ok: true,
          message: `Upgraded ${node.name} to Rank ${currentRank + 1}/${node.maxRank} (-${node.costPerRank} SP).`,
        };
      },
      resetPlayerSkills: (freeTestMode = false) => {
        const spent = getSkillSpentSp(state.playerSkillRanks);
        if (spent <= 0) {
          return { ok: false, message: 'No Skill Points have been allocated yet.' };
        }
        const goldCost = freeTestMode ? 0 : getSkillResetGoldCost(spent);
        if (!freeTestMode && state.gold < goldCost) {
          return {
            ok: false,
            message: `Need ${goldCost.toLocaleString()}g to reset ${spent} SP in your Skill Tree.`,
          };
        }
        dispatch({ type: 'RESET_PLAYER_SKILLS', freeTestMode });
        return {
          ok: true,
          message: freeTestMode
            ? `Sandbox Reset: Refunded ${spent} SP (0g fee). Unlocked blueprints preserved.`
            : `Skill Tree Reset (-${goldCost.toLocaleString()}g): Refunded ${spent} SP! Unlocked blueprints preserved.`,
        };
      },
      smeltAlloy: (recipeId) => {
        const recipe = ALLOY_RECIPES.find((r) => r.id === recipeId);
        if (!recipe) return { ok: false, message: 'Unknown alloy recipe.' };
        const cruciblePower = state.workshopStations.reduce((acc, s) => {
          if (s.type === 'crucible') return acc + 2;
          if (s.type === 'furnace') return acc + 1;
          return acc;
        }, 0);
        if (cruciblePower < recipe.minFurnaceTier) {
          return {
            ok: false,
            message: `Requires Furnace/Crucible capacity ${recipe.minFurnaceTier}+ (current: ${cruciblePower}). Add stations in 3D Floor Layout.`,
          };
        }
        for (const req of recipe.inputRequirements) {
          if ((state.materials[req.materialId] ?? 0) < req.qty) {
            const mat = MATERIALS.find((m) => m.id === req.materialId);
            return {
              ok: false,
              message: `Missing ${req.qty}× ${mat?.name ?? req.materialId} in Material Silo.`,
            };
          }
        }
        if (recipe.fluxMaterialId && (state.materials[recipe.fluxMaterialId] ?? 0) < 1) {
          const mat = MATERIALS.find((m) => m.id === recipe.fluxMaterialId);
          return { ok: false, message: `Missing 1× ${mat?.name ?? recipe.fluxMaterialId}.` };
        }
        if ((state.materials[recipe.fuelMaterialId] ?? 0) < 1) {
          const mat = MATERIALS.find((m) => m.id === recipe.fuelMaterialId);
          return { ok: false, message: `Missing 1× ${mat?.name ?? recipe.fuelMaterialId}.` };
        }
        dispatch({ type: 'SMELT_ALLOY', recipeId });
        return {
          ok: true,
          message: `Crucible Smelt complete! Produced ${recipe.outputQty}× ${recipe.name} into Material Silo.`,
        };
      },
      startRefiningJob: (materialId, fromPurity, toPurity, qty) => {
        const owned = state.materialPurities[materialId]?.[fromPurity] ?? 0;
        if (owned < qty) {
          return { ok: false, message: `Only ${owned}× ${fromPurity} units available to refine.` };
        }
        const fuelId =
          fromPurity === 'Pure' || fromPurity === 'Radiant' ? 'deep_coal' : 'wood_charcoal';
        const fuelQty = Math.max(1, Math.ceil(qty / 2));
        if ((state.materials[fuelId] ?? 0) < fuelQty) {
          const fuelName = fuelId === 'deep_coal' ? 'Deep-Seam Coal' : 'Hardwood Charcoal';
          return { ok: false, message: `Need ${fuelQty}× ${fuelName} to refine this batch.` };
        }
        dispatch({
          type: 'START_REFINING_JOB',
          materialId,
          fromPurity,
          toPurity,
          qty,
          fuelId,
          fuelQty,
        });
        return {
          ok: true,
          message: `Refining ${qty}× ${fromPurity} → ${toPurity} scheduled (completes at end of Day ${state.day}).`,
        };
      },
      sellVaultGear: (gearId, saleGold, fameGain, advanceDayFlag) =>
        dispatch({ type: 'SELL_VAULT_GEAR', gearId, saleGold, fameGain, advanceDay: advanceDayFlag }),
      repairVaultGear: (gearId) => {
        const gear = state.gearVault.find((g) => g.id === gearId);
        if (!gear || gear.durability >= gear.maxDurability) return false;
        const missing = gear.maxDurability - gear.durability;
        const repairCost = Math.max(5, Math.round(missing * 0.45 + gear.materialCost * 0.12));
        if (state.gold < repairCost) return false;
        dispatch({ type: 'REPAIR_VAULT_GEAR', gearId, repairCost });
        return true;
      },
      setTextureQuality: (quality) => dispatch({ type: 'SET_TEXTURE_QUALITY', quality }),
      moveShopObject: (id, isCore, x, z, rotY) =>
        dispatch({ type: 'MOVE_SHOP_OBJECT', id, isCore, x, z, rotY }),
      buyShopFurniture: (catalogId) => {
        const spec = SHOP_FURNITURE_CATALOG.find((c) => c.id === catalogId);
        if (!spec) return { ok: false, message: 'Catalog item not found.' };
        if (state.gold < spec.costGold) {
          return { ok: false, message: `Need ${spec.costGold}g to buy ${spec.name}.` };
        }
        dispatch({ type: 'BUY_SHOP_FURNITURE', catalogId });
        return {
          ok: true,
          message: `Purchased ${spec.name} (-${spec.costGold}g) and placed it inside your shop! Toggle Move Mode [M] to reposition anytime.`,
        };
      },
      upgradeShopExpansion: (targetLevel) => {
        if (targetLevel <= state.shopExpansionLevel) {
          return { ok: false, message: 'This store wing is already built.' };
        }
        if (targetLevel === 2 && state.shopExpansionLevel === 0) {
          return { ok: false, message: 'Build the East Showroom Gallery Wing (Tier 1) first.' };
        }
        const tier = SHOP_EXPANSION_TIERS[targetLevel];
        if (!tier || state.gold < tier.costGold) {
          return {
            ok: false,
            message: `Need ${tier?.costGold ?? 0}g to expand into ${tier?.name ?? 'next wing'}.`,
          };
        }
        dispatch({ type: 'UPGRADE_SHOP_EXPANSION', targetLevel });
        return {
          ok: true,
          message: `Store Expanded! Built ${tier.name} (-${tier.costGold}g · +${tier.trafficBonusPct}% Show Traffic).`,
        };
      },
      assignShelfGear: (furnitureId, slotIndex, gearId) =>
        dispatch({ type: 'ASSIGN_SHELF_GEAR', furnitureId, slotIndex, gearId }),
      refreshHirePool: (costGold = 25) => {
        if (state.gold < costGold) return false;
        dispatch({ type: 'REFRESH_HIRE_POOL', costGold });
        return true;
      },
      mergeEnchantmentGems: (gemId, level) => {
        const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
        if (!hasAltar) {
          return {
            ok: false,
            message:
              'Buy and place the Arcane Gemcutting & Socketing Altar from Borin’s Town Furniture Shop first.',
          };
        }
        const gem = ENCHANTMENT_GEM_BY_ID[gemId];
        if (!gem) return { ok: false, message: 'Unknown Enchantment Gem.' };
        if (level < 1 || level > 3) {
          return { ok: false, message: 'Lv IV is already the maximum gem tier.' };
        }
        const owned = state.gemInventory[gemStorageKey(gemId, level)] ?? 0;
        if (owned < 2) {
          return {
            ok: false,
            message: `Need 2× identical Lv ${level} ${gem.name} to merge into Lv ${level + 1}.`,
          };
        }
        dispatch({ type: 'MERGE_ENCHANTMENT_GEMS', gemId, level });
        return {
          ok: true,
          message: `Merged 2× Lv ${level} ${gem.name} → 1× Lv ${level + 1}!`,
        };
      },
      socketGearGem: (gearId, slotIndex, gemId, level) => {
        const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
        if (!hasAltar) {
          return {
            ok: false,
            message:
              'Buy and place the Arcane Gemcutting & Socketing Altar from Borin’s Town Furniture Shop first.',
          };
        }
        const item = state.gearVault.find((g) => g.id === gearId);
        if (!item) return { ok: false, message: 'Gear item not found in Vault.' };
        const maxSlots = getMaxGemSlotsForTier(item.tier);
        if (maxSlots <= 0) {
          return {
            ok: false,
            message: `Only Veteran (2), Master (4), or Mythic (6) blueprints accept Enchantment Gems.`,
          };
        }
        if (slotIndex < 0 || slotIndex >= maxSlots) {
          return { ok: false, message: 'Invalid gem socket slot.' };
        }
        const gem = ENCHANTMENT_GEM_BY_ID[gemId];
        if (!gem) return { ok: false, message: 'Unknown Enchantment Gem.' };
        if ((state.gemInventory[gemStorageKey(gemId, level)] ?? 0) < 1) {
          return { ok: false, message: `You do not own a Lv ${level} ${gem.name}.` };
        }
        dispatch({ type: 'SOCKET_GEAR_GEM', gearId, slotIndex, gemId, level });
        return {
          ok: true,
          message: `Socketed Lv ${level} ${gem.name} into Slot #${slotIndex + 1} of ${item.name}!`,
        };
      },
      removeGearGem: (gearId, slotIndex) => {
        const hasAltar = state.shopFurniture.some((f) => f.stationType === 'gem_altar');
        if (!hasAltar) {
          return {
            ok: false,
            message: 'Requires the Arcane Gemcutting & Socketing Altar in your shop.',
          };
        }
        const item = state.gearVault.find((g) => g.id === gearId);
        if (!item || !item.socketedGems?.[slotIndex]) {
          return { ok: false, message: 'No gem fitted in that socket.' };
        }
        const removed = item.socketedGems[slotIndex];
        const gemName = ENCHANTMENT_GEM_BY_ID[removed.gemId]?.name ?? removed.gemId;
        dispatch({ type: 'REMOVE_GEAR_GEM', gearId, slotIndex });
        return {
          ok: true,
          message: `Extracted Lv ${removed.level} ${gemName} from ${item.name} back into your gem satchel.`,
        };
      },
      startForgeJob: (job, consumedSlots, consumedExtras) => {
        if (state.activeForgeJob) {
          return {
            ok: false,
            message: `Furnace is busy forging ${state.activeForgeJob.blueprintName} (${Math.ceil(state.activeForgeJob.remainingSeconds)}s left).`,
          };
        }
        if (state.completedForgePickup) {
          return {
            ok: false,
            message: `Collect finished ${state.completedForgePickup.vaultItem.name} from the workstation first!`,
          };
        }
        dispatch({ type: 'START_FORGE_JOB', job, consumedSlots, consumedExtras });
        return {
          ok: true,
          message: `Started forging ${job.blueprintName} (${job.totalSeconds}s).`,
        };
      },
      collectForgedItem: (target, furnitureId, slotIndex) => {
        const pickup = state.completedForgePickup;
        if (!pickup) {
          return { ok: false, message: 'No finished forged item waiting on the workstation.' };
        }
        dispatch({ type: 'COLLECT_FORGED_ITEM', target, furnitureId, slotIndex });
        return {
          ok: true,
          message:
            target === 'hand'
              ? `Grabbed ${pickup.vaultItem.name} in your hand! Walk to a Display Shelf or Customer Counter to place or deliver it.`
              : target === 'shelf'
                ? `Placed ${pickup.vaultItem.name} onto your shop display shelf (+6% Shop Traffic)!`
                : `Stored ${pickup.vaultItem.name} in your Finished Gear Vault!`,
        };
      },
      setHeldGear: (gearId) => dispatch({ type: 'SET_HELD_GEAR', gearId }),
      startSmeltJob: (recipeId, totalSeconds) => {
        if (state.activeSmeltJob) {
          return {
            ok: false,
            message: `Crucible is already smelting ${state.activeSmeltJob.recipeName} (${Math.ceil(state.activeSmeltJob.remainingSeconds)}s left).`,
          };
        }
        const recipe = ALLOY_RECIPES.find((r) => r.id === recipeId);
        if (!recipe) return { ok: false, message: 'Unknown alloy recipe.' };
        const cruciblePower = state.workshopStations.reduce((acc, s) => {
          if (s.type === 'crucible') return acc + 2;
          if (s.type === 'furnace') return acc + 1;
          return acc;
        }, 0);
        if (cruciblePower < recipe.minFurnaceTier) {
          return {
            ok: false,
            message: `Requires Furnace/Crucible capacity ${recipe.minFurnaceTier}+ (current: ${cruciblePower}).`,
          };
        }
        for (const req of recipe.inputRequirements) {
          if ((state.materials[req.materialId] ?? 0) < req.qty) {
            const mat = MATERIALS.find((m) => m.id === req.materialId);
            return {
              ok: false,
              message: `Missing ${req.qty}× ${mat?.name ?? req.materialId} in Material Silo.`,
            };
          }
        }
        if (recipe.fluxMaterialId && (state.materials[recipe.fluxMaterialId] ?? 0) < 1) {
          const mat = MATERIALS.find((m) => m.id === recipe.fluxMaterialId);
          return { ok: false, message: `Missing 1× ${mat?.name ?? recipe.fluxMaterialId}.` };
        }
        if ((state.materials[recipe.fuelMaterialId] ?? 0) < 1) {
          const mat = MATERIALS.find((m) => m.id === recipe.fuelMaterialId);
          return { ok: false, message: `Missing 1× ${mat?.name ?? recipe.fuelMaterialId}.` };
        }
        const safeSec = Math.max(4, Math.round(totalSeconds));
        dispatch({
          type: 'START_SMELT_JOB',
          job: {
            id: `smelt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            recipeId: recipe.id,
            recipeName: recipe.name,
            outputMaterialId: recipe.outputMaterialId,
            outputQty: recipe.outputQty,
            totalSeconds: safeSec,
            remainingSeconds: safeSec,
          },
        });
        return {
          ok: true,
          message: `Crucible started smelting +${recipe.outputQty}× ${recipe.name} (${safeSec}s).`,
        };
      },
      activeWorldId,
      activeWorldMeta,
      saveStatus,
      lastSavedAt,
      loadWorld,
      createWorld,
      importWorld,
      saveCurrentWorld,
      unloadWorld,
      updateActiveWorldMeta,
      updateTownNpc: (npcId, patch) => dispatch({ type: 'UPDATE_TOWN_NPC', npcId, patch }),
      dismissSmeltNotice: () => dispatch({ type: 'DISMISS_SMELT_NOTICE' }),
    };
  }, [
    state,
    synergies,
    skillBonuses,
    skillTreeSpentSp,
    maxResearchQueueSlots,
    activeMarketEventSpec,
    dailyResearchEffortPerDay,
    dailyWageTotal,
    dailyHearthUpkeep,
    guildTaxDiscountPct,
    dispatch,
    activeWorldId,
    activeWorldMeta,
    saveStatus,
    lastSavedAt,
    loadWorld,
    createWorld,
    importWorld,
    saveCurrentWorld,
    unloadWorld,
    updateActiveWorldMeta,
  ]);

  return <GameStateContext.Provider value={value}>{children}</GameStateContext.Provider>;
}

export function useGameState(): GameStateContextValue {
  const ctx = useContext(GameStateContext);
  if (!ctx) {
    throw new Error('useGameState must be used inside GameStateProvider');
  }
  return ctx;
}
