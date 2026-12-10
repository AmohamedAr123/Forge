import type React from 'react';
import type { PlacedStation, StationType } from '../components/IsometricWorkshop3D';
import type { SaveStatus, WorldMeta } from '../types/save';
import type { GeneratedNpc, NpcTraits } from '../data/npcParts';
import type { AggregatedSkillBonuses } from '../data/skillsTree';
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
import type { CoreStationId, ShopFurnitureKind, StationTransform } from '../data/shopFurnitureCatalog';
import type { ShopMaterialPurityId } from '../utils/materialPurity';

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
  outputPurity?: MaterialPurityId;
  totalSeconds: number;
  remainingSeconds: number;
}

export interface CompletedSmeltNotice {
  id: string;
  recipeName: string;
  outputMaterialId: string;
  outputQty: number;
  outputPurity?: MaterialPurityId;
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

export const DEFAULT_STARTER_PURITIES: Record<string, Partial<PurityBuckets>> = {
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

export const UNIFIED_STORAGE_KEY = 'ember_anvil_gamestate_v1';
export const LEGACY_MIGRATED_FLAG_KEY = 'ember_anvil_legacy_migrated_v1';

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

export type GameAction =
  | { type: 'HYDRATE_WORLD'; state: GameState }
  | { type: 'ADJUST_STATS'; deltaGold: number; deltaFame: number; advanceDay?: boolean }
  | { type: 'ADVANCE_DAY' }
  | {
      type: 'BUY_MATERIAL';
      materialId: string;
      qty: number;
      totalCost: number;
      isRareShop?: boolean;
      purity?: ShopMaterialPurityId;
    }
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
      onSiteDurationHours?: number;
      durationHours: number;
      resolveImmediately?: boolean;
    }
  | { type: 'RESOLVE_ACTIVE_EXPEDITION'; expeditionId: string }
  | { type: 'RECALL_ACTIVE_EXPEDITION'; expeditionId: string }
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

export const NON_CRITICAL_SAVE_ACTIONS = new Set<GameAction['type']>([
  'HYDRATE_WORLD',
  'TICK_TIME',
  'TICK_CRAFT_JOBS',
  'SET_TIME_SPEED',
]);

export interface GameStateContextValue {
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
  saveError: string | null;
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
