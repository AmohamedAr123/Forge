import type { PlacedStation } from '../components/IsometricWorkshop3D';
import type { WorldMeta } from '../types/save';
import { buildWorldMeta, createWorldId, saveStorage } from '../utils/saveStorage';
import { ALL_BLUEPRINTS, STARTER_BLUEPRINTS } from '../data/blueprints';
import {
  applyGemsToStatsAndPower,
  ENCHANTMENT_GEM_BY_ID,
  gemStorageKey,
  parseGemStorageKey,
} from '../data/enchantmentGems';
import { MATERIALS } from '../data/materials';
import {
  createDefaultTownNpcs,
  generateRandomNpc,
  getRelationshipTierLabel,
  TOWN_NPC_ROLES,
  type GeneratedNpc,
} from '../data/npcParts';
import {
  aggregateSkillBonuses,
  type AggregatedSkillBonuses,
  SKILL_NODE_BY_ID,
} from '../data/skillsTree';
import {
  DYNAMIC_MARKET_EVENTS,
  QUALITY_CLASSES,
} from '../data/systemsAndLore';
import type {
  Blueprint,
  BlueprintTier,
  ElementType,
  EquipmentTypeId,
  ExpeditionDispatchMode,
  ExpeditionZoneSpec,
  GemLevel,
  MarketEventSpec,
  MaterialPurityId,
  QualityClassId,
  RpgItemStats,
  SocketedGemEntry,
  WorkerRole,
} from '../types/wiki';
import {
  DEFAULT_CORE_STATION_TRANSFORMS,
  SHOP_EXPANSION_TIERS,
  SHOP_FURNITURE_CATALOG,
} from '../data/shopFurnitureCatalog';
import {
  getQualityTierOrder,
  getRpgCategory,
} from '../utils/forgeSimulator';
import {
  getEmployeeRank,
  getGuildLevelFromXp,
  simulateSquadExpedition,
} from '../engine/expeditionEngine';
import {
  getBlueprintResearchXpCost,
  getGuildLevelSpReward,
} from '../utils/progressionXp';
import {
  type ActiveCustomerCommission,
  type ActiveExpeditionSlot,
  type BlueprintResearchPrereqStatus,
  type CustomerArchetypeClass,
  type DailyLedgerEntry,
  DEFAULT_STARTER_PURITIES,
  DEFAULT_WORKSHOP_STATIONS,
  type ExpeditionForecast,
  type GameState,
  type HireCandidate,
  type HiredWorker,
  LEGACY_MIGRATED_FLAG_KEY,
  type PlacedShopFurniture,
  type PlayerLoadout,
  type PurityBuckets,
  PURITY_ORDER,
  type RefiningJob,
  UNIFIED_STORAGE_KEY,
  type VaultGearItem,
  type WorkshopSynergies,
} from './gameStateTypes';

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

export function addGemUnits(
  gemInventory: Record<string, number>,
  gemId: string,
  level: GemLevel,
  qty: number
) {
  if (qty <= 0 || !ENCHANTMENT_GEM_BY_ID[gemId]) return;
  const key = gemStorageKey(gemId, level);
  gemInventory[key] = (gemInventory[key] ?? 0) + qty;
}

export function consumeGemUnits(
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

export function buildInitialMaterialMaps(): {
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

export function addMaterialUnits(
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

export function consumeMaterialUnits(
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

export function hydrateVaultItem(
  raw: Partial<VaultGearItem> & { id: string; name: string; typeId: EquipmentTypeId | 'jewelry' }
): VaultGearItem {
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

export function stationDistance(a: PlacedStation, b: PlacedStation): number {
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

export function rollRareShopRotation(daySeed: number): {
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

export function generateHirePool(day: number, guildLevel = 1): HireCandidate[] {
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

export function createStarterWorkers(): HiredWorker[] {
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

  let gearPowerScore = 8;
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

export const CLASS_COMMISSION_CONFIG: Record<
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
  const unlockedSet = new Set(unlockedIds);
  const allUnlockedPool = ALL_BLUEPRINTS.filter((b) => unlockedSet.has(b.id));
  const safeUnlockedPool = allUnlockedPool.length > 0 ? allUnlockedPool : [ALL_BLUEPRINTS[0]];

  const baseClassIdx = Math.abs(seed + day) % classes.length;
  let expectedClass = classes[baseClassIdx];
  for (let offset = 0; offset < classes.length; offset++) {
    const candidateClass = classes[(baseClassIdx + offset) % classes.length];
    const candidateCfg = CLASS_COMMISSION_CONFIG[candidateClass];
    if (safeUnlockedPool.some((b) => candidateCfg.typeIds.includes(b.typeId))) {
      expectedClass = candidateClass;
      break;
    }
  }
  const cfg = CLASS_COMMISSION_CONFIG[expectedClass];

  const desiredTiers: BlueprintTier[] =
    fame >= 320
      ? ['Veteran', 'Master', 'Journeyman']
      : fame >= 160
      ? ['Journeyman', 'Veteran', 'Apprentice']
      : fame >= 60
      ? ['Apprentice', 'Journeyman']
      : ['Starter', 'Apprentice'];

  const classUnlockedPool = safeUnlockedPool.filter((b) => cfg.typeIds.includes(b.typeId));
  const eligiblePool = classUnlockedPool.length > 0 ? classUnlockedPool : safeUnlockedPool;

  const fameTierPool = eligiblePool.filter((b) => desiredTiers.includes(b.tier));
  const unlockedHighPool = eligiblePool.filter((b) => !b.isStarter || fame < 80);
  const iconicKeywords = ['flamberge', 'bodkin', 'arcane orb', 'astrolabe', 'runic', 'warhammer', 'halberd', 'rapier'];
  const iconicPool = (fameTierPool.length > 0 ? fameTierPool : eligiblePool).filter((b) =>
    iconicKeywords.some((kw) => b.name.toLowerCase().includes(kw) || b.silhouette.toLowerCase().includes(kw))
  );

  const candidates =
    fame >= 120 && iconicPool.length > 0 && Math.abs(seed) % 2 === 0
      ? iconicPool
      : unlockedHighPool.length > 0 && Math.abs(seed) % 3 !== 0
      ? unlockedHighPool
      : fameTierPool.length > 0
      ? fameTierPool
      : eligiblePool;

  const bp = candidates[Math.abs(seed * 7 + day * 3) % candidates.length] ?? safeUnlockedPool[0];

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
      ? 4
      : fame >= 160 || day >= 8
      ? 3
      : fame >= 60 || day >= 3
      ? 2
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

export function applyGuildXpWithSp(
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

export function computeResearchEffortPerDay(state: GameState, synergies: WorkshopSynergies): number {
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

export function computeScaledBlueprintResearchCost(
  bp: Blueprint,
  state: Pick<GameState, 'unlockedBlueprintIds' | 'playerSkillRanks'>,
  synergies: Pick<WorkshopSynergies, 'researchBonusPct'>,
  skillBonusesOverride?: AggregatedSkillBonuses
): {
  completedCount: number;
  baseGoldCost: number;
  baseEffort: number;
  goldCost: number;
  requiredEffort: number;
} {
  if (bp.isStarter) {
    return {
      completedCount: state.unlockedBlueprintIds.length,
      baseGoldCost: 0,
      baseEffort: 0,
      goldCost: 0,
      requiredEffort: 0,
    };
  }
  const sb = skillBonusesOverride ?? aggregateSkillBonuses(state.playerSkillRanks);
  const completedCount = state.unlockedBlueprintIds.length;
  const focusScale = Math.max(0.65, Math.min(1.25, 1 - synergies.researchBonusPct / 150));
  const goldSkillMult = Math.max(0.5, 1 - sb.researchGoldDiscountPct / 100);
  const durationMult = Math.max(0.45, 1 - sb.researchDurationReductionPct / 100);

  const baseResearchGold = Math.max(5, Math.round(bp.researchCost.gold * focusScale * goldSkillMult));
  const baseEffort = Math.max(8, Math.round(bp.researchCost.effort * durationMult));
  const goldCost = Math.round(baseResearchGold * Math.pow(1.22, completedCount));
  const requiredEffort = Math.round(baseEffort * (1 + completedCount * 0.18));

  return {
    completedCount,
    baseGoldCost: baseResearchGold,
    baseEffort,
    goldCost,
    requiredEffort,
  };
}

export function computeHearthFuelCost(state: GameState): { goldCost: number; charcoalPotential: number } {
  const sb = aggregateSkillBonuses(state.playerSkillRanks);
  const furnaceCount = state.workshopStations.filter(
    (s) => s.type === 'furnace' || s.type === 'crucible'
  ).length;
  const base = Math.round(14 * Math.pow(Math.max(1, furnaceCount), 1.45));
  const goldCost = Math.max(4, Math.round(base * Math.max(0.45, 1 - sb.upkeepSavingsPct / 100)));
  return { goldCost, charcoalPotential: Math.min(2, Math.max(1, furnaceCount)) };
}

export function advanceSingleDay(state: GameState, extraSalesGold = 0): GameState {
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

  // 3. Active Research Progress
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
      customOnSiteHours: exp.onSiteDurationHours,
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
