import { PURITY_TIERS, QUALITY_CLASSES, RISK_MODIFIERS } from '../data/systemsAndLore';
import type {
  Blueprint,
  ElementType,
  EquipmentTypeId,
  MarketEventSpec,
  Material,
  MaterialPurityId,
  QualityClassId,
  RpgItemStats,
} from '../types/wiki';

export interface SlotSelection {
  material: Material;
  purity: MaterialPurityId;
}

export interface ForgeSynergyModifiers {
  heatRetentionPct: number;
  temperPrecisionPct: number;
  haulingSavingsPct: number;
}

export interface ForgeSimInputs {
  blueprint: Blueprint;
  slots: SlotSelection[];
  fuel: Material;
  flux?: Material | null;
  quench?: Material | null;
  workshopSynergies?: ForgeSynergyModifiers;
  blacksmithBonus?: {
    craftingSpeedPct: number;
    qualityBonusPct: number;
  };
  marketEvent?: MarketEventSpec | null;
  mainXp: number;
  typeXp: number;
  blueprintXp: number;
  hammerTier: number; // 1 to 10
  activeRiskIds: string[];
  executionSkill: number; // 0 to 100 simulated heat & hammer timing
  luck: number; // 0 to 100 fortune governing rare-to-mysterious breakthroughs
}

export interface QualityClassForecast {
  qualityClass: QualityClassId;
  probabilityPct: number;
  minPower: number;
  maxPower: number;
  valueEstimateMin: number;
  valueEstimateMax: number;
  isHazy: boolean;
}

export interface QualityDriversBreakdown {
  xpScore: number; // 0 - 100 (from Main/200, Type/200, Bp/150 & readiness)
  toolsScore: number; // 0 - 35 (Hammer Tier + Staff Hammer + Workshop tools)
  temperScore: number; // 0 - 35 (Execution + Quench + Flux + Heat Match)
  riskScore: number; // 0 - 32 (Risk Modifiers + Material Purity + Tier)
  luckScore: number; // 0 - 100 (Player/Workshop Luck)
  masteryIndex: number; // Combined Craft Mastery Index
  luckMultiplier: number; // Applied rare breakthrough multiplier
}

export interface ForgeProjection {
  materialCost: number;
  projectedPowerMin: number;
  projectedPowerMax: number;
  projectedWeightMin: number;
  projectedWeightMax: number;
  slagRiskPercent: number;
  epicPlusOddsPercent: number;
  legendaryOddsPercent: number;
  mysteriousOddsPercent: number;
  readinessDelta: number;
  appraisalSkill: number;
  appraisalRank: string;
  appraisalMarginPct: number;
  qualityDrivers: QualityDriversBreakdown;
  classForecasts: QualityClassForecast[];
  traitOdds: { trait: string; probability: number; source: string }[];
  heatMatchWarning: string | null;
  projectedCategory: RpgItemStats['category'];
  projectedSecondarySummary: string;
}

export interface BuyerValuation {
  buyerName: string;
  buyerRole: string;
  buyerArchetype: 'Warrior' | 'Rogue' | 'Mage';
  offerGold: number;
  bonusPct: number;
  reason: string;
}

export interface SimulatedForgeOutcome {
  qualityClass: QualityClassId;
  rolledPower: number;
  rolledWeight: number;
  rolledDurability: number;
  maxDurability: number;
  rpgStats: RpgItemStats;
  materialCost: number;
  emergedTraits: string[];
  flawNote: string | null;
  auctionEligible: boolean;
  fameGain: number;
  buyerValuations: BuyerValuation[];
  auctionRange: { min: number; max: number } | null;
  summaryText: string;
}

const PURITY_STAT_MULT: Record<MaterialPurityId, number> = {
  Cracked: 0.8,
  Impure: 0.9,
  Standard: 1.0,
  Pure: 1.15,
  Radiant: 1.35,
  Primordial: 1.6,
};

const PURITY_COST_MULT: Record<MaterialPurityId, number> = {
  Cracked: 0.65,
  Impure: 0.82,
  Standard: 1.0,
  Pure: 1.45,
  Radiant: 2.35,
  Primordial: 4.2,
};

const PURITY_RISK_DELTA: Record<MaterialPurityId, number> = {
  Cracked: 22,
  Impure: 10,
  Standard: 0,
  Pure: -6,
  Radiant: -10,
  Primordial: 8,
};

const PURITY_MASTERY_BONUS: Record<MaterialPurityId, number> = {
  Cracked: -6,
  Impure: -3,
  Standard: 0,
  Pure: 3.5,
  Radiant: 7,
  Primordial: 11,
};

const QUALITY_EXEC_MULT: Record<QualityClassId, [number, number]> = {
  Ruined: [0.48, 0.65],
  Common: [0.85, 0.96],
  Uncommon: [0.98, 1.08],
  Rare: [1.08, 1.18],
  'Very Rare': [1.16, 1.26],
  Epic: [1.24, 1.34],
  Unique: [1.3, 1.4],
  Legendary: [1.36, 1.48],
  Mysterious: [1.45, 1.62],
};

export const QUALITY_VALUE_MULT: Record<QualityClassId, number> = {
  Ruined: 0.35,
  Common: 1.0,
  Uncommon: 1.25,
  Rare: 1.55,
  'Very Rare': 1.85,
  Epic: 2.25,
  Unique: 2.6,
  Legendary: 3.0,
  Mysterious: 3.6,
};

export function getRpgCategory(typeId: EquipmentTypeId): RpgItemStats['category'] {
  if (typeId === 'pickaxes') return 'pickaxe';
  if (typeId === 'forge_hammers') return 'hammer';
  if (typeId === 'orbs' || typeId === 'staves' || typeId === 'jewelry') return 'magic';
  if (typeId === 'shields') return 'shield';
  if (
    typeId === 'helmets' ||
    typeId === 'chestplates' ||
    typeId === 'light_armor' ||
    typeId === 'gauntlets' ||
    typeId === 'greaves' ||
    typeId === 'cloaks'
  ) {
    return 'armor';
  }
  return 'weapon';
}

function getBaseWeaponSpeedAndRange(typeId: EquipmentTypeId): { speed: number; range: number; basePen: number } {
  switch (typeId) {
    case 'daggers':
      return { speed: 1.85, range: 1.1, basePen: 8 };
    case 'shortswords':
      return { speed: 1.45, range: 1.4, basePen: 6 };
    case 'longswords':
      return { speed: 1.18, range: 1.8, basePen: 10 };
    case 'greatswords':
      return { speed: 0.78, range: 2.4, basePen: 18 };
    case 'axes':
      return { speed: 0.96, range: 1.6, basePen: 16 };
    case 'warhammers':
      return { speed: 0.72, range: 1.9, basePen: 26 };
    case 'spears':
      return { speed: 1.12, range: 3.1, basePen: 14 };
    case 'bows':
      return { speed: 1.32, range: 18, basePen: 10 };
    case 'crossbows':
      return { speed: 0.85, range: 22, basePen: 24 };
    default:
      return { speed: 1.15, range: 1.5, basePen: 8 };
  }
}

function getFuelMaxHeat(fuel: Material): number {
  if (fuel.id === 'wood_charcoal') return 55;
  if (fuel.id === 'deep_coal') return 82;
  if (fuel.id === 'dragon_coke') return 100;
  if (fuel.id === 'world_soul_coal') return 116;
  return 78;
}

function getFluxMitigation(flux?: Material | null): { slagReduction: number; instabilityScale: number } {
  if (!flux) return { slagReduction: 0, instabilityScale: 1.0 };
  if (flux.id === 'nether_sulfur') return { slagReduction: 16, instabilityScale: 0.65 };
  if (flux.id === 'borax_flux') return { slagReduction: 12, instabilityScale: 0.72 };
  if (flux.id === 'limestone_flux') return { slagReduction: 5, instabilityScale: 0.88 };
  return { slagReduction: Math.max(0, -flux.instability), instabilityScale: 0.85 };
}

function getQuenchModifiers(quench?: Material | null): {
  crackMitigation: number;
  traitAwakenBonus: number;
  overheatRelief: number;
  preventsObsidianChip: boolean;
} {
  if (!quench) {
    return { crackMitigation: 0, traitAwakenBonus: 0, overheatRelief: 0, preventsObsidianChip: false };
  }
  if (quench.id === 'glacial_amber') {
    return { crackMitigation: 20, traitAwakenBonus: 24, overheatRelief: 10, preventsObsidianChip: true };
  }
  if (quench.id === 'star_tallow') {
    return { crackMitigation: 15, traitAwakenBonus: 16, overheatRelief: 4, preventsObsidianChip: true };
  }
  if (quench.id === 'tempering_oil') {
    return { crackMitigation: 9, traitAwakenBonus: 9, overheatRelief: 0, preventsObsidianChip: true };
  }
  if (quench.id === 'cold_brine') {
    return { crackMitigation: 4, traitAwakenBonus: 5, overheatRelief: 0, preventsObsidianChip: false };
  }
  return {
    crackMitigation: Math.max(0, -quench.instability),
    traitAwakenBonus: 6,
    overheatRelief: 0,
    preventsObsidianChip: false,
  };
}

export interface WorkshopLuckBreakdown {
  totalLuck: number;
  baseLuck: number;
  loadoutLuck: number;
  displayLuck: number;
  fameLuck: number;
  catalystLuck: number;
}

export function computeWorkshopLuck(params: {
  fame: number;
  loadoutBonus: number; // from equipped weapons/armor/jewelry/trinket
  displayBonus: number; // from Arcane Pedestals & showcased Epic+ gear
  guildBonus: number; // from Arcanum + Cartel standing
  quenchId?: string | null;
  activeRiskIds?: string[];
}): WorkshopLuckBreakdown {
  const baseLuck = 8;
  const loadoutLuck = Math.min(28, Math.max(0, Math.round(params.loadoutBonus)));
  const displayLuck = Math.min(14, Math.max(0, Math.round(params.displayBonus)));
  const fameLuck = Math.min(18, Math.floor(Math.max(0, params.fame) / 180)) + Math.min(8, Math.max(0, Math.round(params.guildBonus)));
  let catalystLuck = 0;
  if (params.quenchId === 'glacial_amber') catalystLuck += 12;
  else if (params.quenchId === 'star_tallow') catalystLuck += 9;
  else if (params.quenchId === 'tempering_oil') catalystLuck += 4;
  else if (params.quenchId === 'cold_brine') catalystLuck += 2;

  const risks = params.activeRiskIds ?? [];
  if (risks.includes('volatile_flux')) catalystLuck += 6;
  if (risks.includes('abyssal_quench')) catalystLuck += 8;

  const totalLuck = Math.max(
    4,
    Math.min(100, baseLuck + loadoutLuck + displayLuck + fameLuck + catalystLuck)
  );
  return {
    totalLuck,
    baseLuck,
    loadoutLuck,
    displayLuck,
    fameLuck,
    catalystLuck,
  };
}

function deriveElementAndStatusFromSlots(
  slots: SlotSelection[],
  powerBasis: number,
  execScale: number
): {
  elementalDamage: { type: ElementType; amount: number } | null;
  bleedDamage: number;
  stunChance: number;
  lifestealPct: number;
  critBonus: number;
  critDmgBonus: number;
  speedMod: number;
  penBonus: number;
  durabilityMod: number;
  magicBonus: number;
} {
  let fireScore = 0;
  let iceScore = 0;
  let lightningScore = 0;
  let poisonScore = 0;
  let arcaneScore = 0;
  let bleedScore = 0;
  let stunScore = 0;
  let lifestealScore = 0;
  let critBonus = 0;
  let critDmgBonus = 0;
  let speedMod = 0;
  let penBonus = 0;
  let durabilityMod = 0;
  let magicBonus = 0;

  slots.forEach((s) => {
    const pMult = PURITY_STAT_MULT[s.purity];
    const id = s.material.id;

    // Density trade-offs
    if (s.material.density >= 1.1) {
      durabilityMod += 16 * pMult;
      speedMod -= 0.09;
      penBonus += 5;
    } else if (s.material.density > 0 && s.material.density <= 0.72) {
      speedMod += 0.12 * pMult;
      critBonus += 4 * pMult;
    }

    if (
      id === 'embersteel' ||
      id === 'blazemithril' ||
      id === 'cinder_heart' ||
      id === 'drake_carapace' ||
      id === 'sunstone' ||
      id === 'orichalcum_ore' ||
      id === 'orichalcum_steel' ||
      id === 'phoenix_ash_plume' ||
      id === 'pyroclast_ruby' ||
      id === 'pyrite_dust'
    ) {
      const fireW =
        id === 'phoenix_ash_plume'
          ? 22
          : id === 'cinder_heart' || id === 'orichalcum_steel'
          ? 18
          : id === 'pyrite_dust'
          ? 5
          : 12;
      fireScore += fireW * pMult;
      critDmgBonus += (id === 'pyrite_dust' ? 6 : 15) * pMult;
      magicBonus += (id === 'pyrite_dust' ? 4 : 13) * pMult;
      if (id === 'phoenix_ash_plume') lifestealScore += 4 * pMult;
    }
    if (id === 'frostsilver' || id === 'glacial_obsidian' || id === 'frost_marrow' || id === 'glacier_heart') {
      iceScore += (id === 'glacier_heart' ? 23 : id === 'frost_marrow' ? 17 : 10) * pMult;
      critBonus += (id === 'glacier_heart' ? 8 : 5) * pMult;
      magicBonus += (id === 'glacier_heart' ? 16 : 10) * pMult;
      if (id === 'glacier_heart') stunScore += 7 * pMult;
    }
    if (id === 'storm_gland' || id === 'malachite_ore') {
      lightningScore += (id === 'storm_gland' ? 18 : 6) * pMult;
      speedMod += (id === 'storm_gland' ? 0.18 : 0.06) * pMult;
      stunScore += (id === 'storm_gland' ? 9 : 3) * pMult;
      magicBonus += (id === 'storm_gland' ? 14 : 6) * pMult;
    }
    if (id === 'venom_sac' || id === 'basilisk_hide') {
      poisonScore += 14 * pMult;
      bleedScore += 5 * pMult;
      critBonus += 4 * pMult;
    }
    if (
      id === 'silver_alloy' ||
      id === 'void_titanium' ||
      id === 'star_iron' ||
      id === 'astral_adamant' ||
      id === 'sapphire' ||
      id === 'astral_quartz' ||
      id === 'heart_ebony' ||
      id === 'celestial_iridium' ||
      id === 'chrono_void_alloy' ||
      id === 'lumina_sap' ||
      id === 'chronos_core' ||
      id === 'void_opal'
    ) {
      arcaneScore += s.material.tier * 2.8 * pMult;
      magicBonus += s.material.tier * 4.8 * pMult;
      if (id === 'star_iron' || id === 'astral_adamant' || id === 'celestial_iridium') {
        critDmgBonus += 24 * pMult;
      }
      if (id === 'chronos_core' || id === 'chrono_void_alloy') {
        speedMod += 0.2 * pMult;
        critBonus += 9 * pMult;
        penBonus += 14 * pMult;
      }
    }
    if (
      id === 'carbon_steel' ||
      id === 'bloodoak' ||
      id === 'bloodstone' ||
      id === 'alpha_tusk_ivory' ||
      id === 'chitin_plate'
    ) {
      bleedScore += (id === 'bloodstone' ? 12 : id === 'chitin_plate' ? 10 : 7) * pMult;
      if (id === 'chitin_plate') penBonus += 8 * pMult;
    }
    if (id === 'obsidian_iron' || id === 'glacial_obsidian' || id === 'celestial_iridium') {
      penBonus += (id === 'celestial_iridium' ? 20 : 14) * pMult;
      if (id === 'obsidian_iron') durabilityMod -= 14;
      if (id === 'celestial_iridium') durabilityMod += 28 * pMult;
    }
    if (id === 'titan_spark' || id === 'adamant' || id === 'ironbark' || id === 'bronze' || id === 'alpha_tusk_ivory') {
      stunScore += (id === 'titan_spark' ? 12 : 6) * pMult;
      durabilityMod += 14 * pMult;
    }
    if (id === 'bloodoak' || id === 'bloodstone' || id === 'abyssal_shard' || id === 'shadow_pelt' || id === 'void_opal') {
      lifestealScore +=
        id === 'abyssal_shard' ? 9 * pMult : id === 'void_opal' || id === 'shadow_pelt' ? 6 * pMult : 4 * pMult;
    }
    if (id === 'garnet' || id === 'pyroclast_ruby') {
      critBonus += (id === 'pyroclast_ruby' ? 11 : 8) * pMult;
      critDmgBonus += (id === 'pyroclast_ruby' ? 26 : 18) * pMult;
    }
    if (
      id === 'mithril' ||
      id === 'blazemithril' ||
      id === 'whisperwillow' ||
      id === 'astral_silk' ||
      id === 'celestial_cypress' ||
      id === 'shadow_pelt'
    ) {
      speedMod += 0.14 * pMult;
      critBonus += 6 * pMult;
    }
  });

  const elems: { type: ElementType; score: number }[] = [
    { type: 'Fire', score: fireScore },
    { type: 'Ice', score: iceScore },
    { type: 'Lightning', score: lightningScore },
    { type: 'Poison', score: poisonScore },
    { type: 'Arcane', score: arcaneScore },
  ];
  elems.sort((a, b) => b.score - a.score);
  const topElem = elems[0];
  const elementalDamage =
    topElem.score >= 5
      ? {
          type: topElem.type,
          amount: Math.max(3, Math.round((topElem.score * 0.65 + powerBasis * 0.14) * execScale)),
        }
      : null;

  return {
    elementalDamage,
    bleedDamage: bleedScore > 0 ? Math.max(2, Math.round(bleedScore * execScale)) : 0,
    stunChance: Math.min(45, Math.round(stunScore)),
    lifestealPct: Math.min(20, Math.round(lifestealScore)),
    critBonus: Math.round(critBonus),
    critDmgBonus: Math.round(critDmgBonus),
    speedMod,
    penBonus: Math.min(60, Math.round(penBonus)),
    durabilityMod: Math.round(durabilityMod),
    magicBonus: Math.round(magicBonus),
  };
}

export function computeRpgBaseValue(
  stats: RpgItemStats,
  qualityClass: QualityClassId,
  durability: number,
  maxDurability: number,
  typeId: EquipmentTypeId,
  marketEvent?: MarketEventSpec | null
): {
  baseValue: number;
  warriorOffer: number;
  rogueOffer: number;
  mageOffer: number;
  warriorBonusPct: number;
  rogueBonusPct: number;
  mageBonusPct: number;
} {
  let combatOutput = 18;
  const elemVal = stats.elementalDamage ? stats.elementalDamage.amount * 1.45 : 0;
  const affixVal =
    elemVal +
    (stats.bleedDamage ?? 0) * 1.2 +
    (stats.stunChance ?? 0) * 1.5 +
    (stats.lifestealPct ?? 0) * 3.2;

  if (stats.category === 'weapon') {
    const dps = (stats.attackPower ?? 10) * (stats.attackSpeed ?? 1.0);
    const critMult = 1 + ((stats.critChance ?? 5) / 100) * ((stats.critDamage ?? 150) / 100 - 1);
    const penFactor = 1 + (stats.armorPen ?? 0) / 120;
    combatOutput = dps * critMult * penFactor * 2.2 + affixVal;
  } else if (stats.category === 'magic') {
    const castFactor = 1 + (stats.castSpeed ?? 0) / 110;
    combatOutput =
      (stats.magicPower ?? 15) * castFactor * 2.0 +
      (stats.manaCapacity ?? 20) * 0.45 +
      (stats.manaRegen ?? 2) * 3.5 +
      affixVal;
  } else if (stats.category === 'armor' || stats.category === 'shield') {
    const toughness =
      (stats.defense ?? 10) * 1.8 +
      (stats.magicResist ?? 8) * 1.4 +
      (stats.maxHealth ?? 20) * 0.5 +
      (stats.blockPower ?? 0) * 0.9 +
      Math.max(0, stats.dodgeMoveSpeed ?? 0) * 1.6;
    combatOutput = toughness + affixVal;
  } else if (stats.category === 'pickaxe') {
    combatOutput =
      (stats.miningPower ?? 15) * 2.3 +
      (stats.gatherYieldPct ?? 10) * 1.4 +
      (stats.rareDropChancePct ?? 2) * 3.5;
  } else if (stats.category === 'hammer') {
    combatOutput =
      (stats.craftingSpeedPct ?? 10) * 2.1 +
      (stats.qualityBonusPct ?? 5) * 3.2;
  }

  const qualMult = QUALITY_VALUE_MULT[qualityClass] ?? 1.0;
  const durRatio = maxDurability > 0 ? Math.max(0.25, Math.min(1, durability / maxDurability)) : 1;
  const marketMult = marketEvent?.sellTypeMultipliers[typeId] ?? 1.0;

  const baseValue = Math.max(8, Math.round(combatOutput * qualMult * (0.45 + 0.55 * durRatio) * marketMult));

  // Buyer Class Bonuses (+15% to +40% when matching RPG archetypes)
  const isWarriorFit =
    (stats.attackPower ?? 0) >= 24 ||
    (stats.defense ?? 0) >= 20 ||
    (stats.blockPower ?? 0) >= 15 ||
    (stats.stunChance ?? 0) >= 6;
  const isRogueFit =
    (stats.attackSpeed ?? 0) >= 1.25 ||
    (stats.critChance ?? 0) >= 14 ||
    (stats.dodgeMoveSpeed ?? 0) >= 8 ||
    (stats.bleedDamage ?? 0) > 0;
  const isMageFit =
    (stats.magicPower ?? 0) >= 18 ||
    (stats.castSpeed ?? 0) >= 12 ||
    (stats.manaCapacity ?? 0) >= 25 ||
    Boolean(stats.elementalDamage);

  const warriorBonusPct = isWarriorFit ? 28 : (stats.defense ?? 0) > 10 ? 15 : -10;
  const rogueBonusPct = isRogueFit ? 32 : (stats.critChance ?? 0) >= 8 ? 16 : -12;
  const mageBonusPct = isMageFit ? 36 : stats.elementalDamage ? 18 : -15;

  return {
    baseValue,
    warriorOffer: Math.max(6, Math.round(baseValue * (1 + warriorBonusPct / 100))),
    rogueOffer: Math.max(6, Math.round(baseValue * (1 + rogueBonusPct / 100))),
    mageOffer: Math.max(6, Math.round(baseValue * (1 + mageBonusPct / 100))),
    warriorBonusPct,
    rogueBonusPct,
    mageBonusPct,
  };
}

export function computeForgeProjection(input: ForgeSimInputs): ForgeProjection {
  const {
    blueprint,
    slots,
    fuel,
    flux = null,
    quench = null,
    workshopSynergies,
    blacksmithBonus,
    mainXp,
    typeXp,
    blueprintXp,
    hammerTier,
    activeRiskIds,
  } = input;

  const consumableUnits = Math.max(1, Math.ceil(blueprint.difficulty / 28));
  let materialCost =
    fuel.baseMarketCost * consumableUnits +
    (flux ? flux.baseMarketCost : 0) +
    (quench ? quench.baseMarketCost : 0);

  let avgStatFactor = 0;
  let totalWeightRaw = 0;
  let avgInstability = 0;
  let maxMaterialHeat = 0;
  let totalUnits = 0;

  const quenchMod = getQuenchModifiers(quench);
  const fluxMod = getFluxMitigation(flux);
  const heatSyn = workshopSynergies?.heatRetentionPct ?? 0;
  const temperSyn = workshopSynergies?.temperPrecisionPct ?? 0;
  const staffQualityBonus = blacksmithBonus?.qualityBonusPct ?? 0;

  const traitMap = new Map<string, { score: number; source: string }>();

  slots.forEach((slot, idx) => {
    const qty = blueprint.slotQuantities[idx] ?? 1;
    totalUnits += qty;

    const pCost = PURITY_COST_MULT[slot.purity];
    const pStat = PURITY_STAT_MULT[slot.purity];

    materialCost += Math.round(qty * slot.material.baseMarketCost * pCost);
    avgStatFactor += (1 + slot.material.tier * 0.14) * pStat * qty;
    totalWeightRaw += qty * slot.material.density;
    avgInstability +=
      (slot.material.instability * fluxMod.instabilityScale + PURITY_RISK_DELTA[slot.purity]) * qty;
    maxMaterialHeat = Math.max(maxMaterialHeat, slot.material.optimalHeat);

    slot.material.specialEffects.forEach((fx) => {
      const baseChance =
        34 +
        slot.material.tier * 6 +
        quenchMod.traitAwakenBonus +
        (slot.purity === 'Pure'
          ? 12
          : slot.purity === 'Radiant'
          ? 24
          : slot.purity === 'Primordial'
          ? 35
          : 0);
      const prev = traitMap.get(fx);
      if (!prev || baseChance > prev.score) {
        traitMap.set(fx, { score: baseChance, source: slot.material.name });
      }
    });
  });

  const denom = Math.max(1, totalUnits);
  const normalizedStatFactor = avgStatFactor / denom;
  const meanInstability = avgInstability / denom;

  const activeRisks = RISK_MODIFIERS.filter((r) => activeRiskIds.includes(r.id));
  const riskCeiling = activeRisks.reduce((acc, r) => acc + r.ceilingBonus, 0);
  const riskSlag = activeRisks.reduce((acc, r) => acc + r.slagRiskPenalty, 0);
  const riskTrait = activeRisks.reduce((acc, r) => acc + r.traitBonusChance, 0);
  const riskWeightShift = activeRisks.reduce((acc, r) => acc + r.weightShift, 0);

  const mainNorm = Math.min(200, Math.max(0, mainXp)) / 200;
  const typeNorm = Math.min(200, Math.max(0, typeXp)) / 200;
  const bpNorm = Math.min(150, Math.max(0, blueprintXp)) / 150;
  const luckScore = Math.max(0, Math.min(100, Math.round(input.luck ?? 20)));
  const executionSkill = Math.max(10, Math.min(100, input.executionSkill));

  const effectiveReadiness =
    mainXp * 0.36 +
    typeXp * 0.44 +
    blueprintXp * 0.28 +
    hammerTier * 3.6 +
    heatSyn * 0.14 +
    temperSyn * 0.14 +
    staffQualityBonus * 0.3;
  const readinessDelta = Math.round(effectiveReadiness - blueprint.difficulty);

  const fuelMaxHeat = Math.min(120, getFuelMaxHeat(fuel) + Math.floor(heatSyn * 0.18) + quenchMod.overheatRelief);

  let heatMatchWarning: string | null = null;
  let heatPenalty = 0;
  if (maxMaterialHeat > fuelMaxHeat + 8) {
    heatMatchWarning = `${fuel.name} (cap ${fuelMaxHeat}°) struggles to reach ${maxMaterialHeat}° needed for slotted materials (+22% Slag risk).`;
    heatPenalty = 22;
  }

  const volatileStress = slots.some(
    (s) => s.material.id === 'obsidian_iron' || s.material.family === 'Monster Cores'
  )
    ? 6
    : 0;

  const rawSlagRisk =
    11 +
    meanInstability * 0.85 +
    fuel.instability +
    riskSlag +
    heatPenalty +
    volatileStress -
    fluxMod.slagReduction -
    quenchMod.crackMitigation * 0.85 -
    temperSyn * 0.35 -
    heatSyn * 0.25 -
    readinessDelta * 0.42 -
    hammerTier * 1.4 -
    staffQualityBonus * 0.28;

  const slagRiskPercent = Math.max(2, Math.min(92, Math.round(rawSlagRisk)));

  const spatialPowerBoost = heatSyn * 0.004 + temperSyn * 0.004;
  const projectedPowerMin = Math.max(
    4,
    Math.round(blueprint.basePowerMin * normalizedStatFactor * 0.86 * (1 + spatialPowerBoost * 0.5))
  );
  const projectedPowerMax = Math.max(
    projectedPowerMin + 6,
    Math.round(blueprint.basePowerMax * normalizedStatFactor * (1.35 + hammerTier * 0.04 + riskCeiling / 160))
  );

  const baseWeight = Math.max(
    0.1,
    totalWeightRaw * (0.24 + blueprint.baseVolume * 0.08) * (1 + riskWeightShift)
  );
  const projectedWeightMin = Number((baseWeight * 0.91).toFixed(2));
  const projectedWeightMax = Number((baseWeight * 1.11).toFixed(2));

  // 5 Quality Drivers: 3-Tier XP (up to 200/200/150), Tools, Tempering, Risks & Purity, and Luck
  const xpScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(mainNorm * 28 + typeNorm * 38 + bpNorm * 24 + Math.max(-22, Math.min(10, readinessDelta * 0.22)))
    )
  );
  const toolsScore = Math.max(
    0,
    Math.min(
      35,
      Number((hammerTier * 2.4 + Math.min(8, staffQualityBonus * 0.16) + Math.min(3, (heatSyn + temperSyn) * 0.05)).toFixed(1))
    )
  );
  const temperScore = Math.max(
    0,
    Math.min(
      35,
      Number(
        (
          (executionSkill / 100) * 18 +
          (quenchMod.traitAwakenBonus / 24) * 9 +
          Math.min(5, temperSyn * 0.15) +
          Math.min(3, fluxMod.slagReduction * 0.2) -
          (heatPenalty > 0 ? 8 : 0)
        ).toFixed(1)
      )
    )
  );
  const avgPurityMastery =
    slots.reduce((acc, s, idx) => acc + PURITY_MASTERY_BONUS[s.purity] * (blueprint.slotQuantities[idx] ?? 1), 0) / denom;
  const avgMaterialTier =
    slots.reduce((acc, s, idx) => acc + s.material.tier * (blueprint.slotQuantities[idx] ?? 1), 0) / denom;
  const riskScore = Math.max(
    0,
    Math.min(
      32,
      Number(
        (
          Math.min(19, riskCeiling * 0.38) +
          Math.max(-6, Math.min(10, avgPurityMastery)) +
          Math.min(4, avgMaterialTier * 0.65) +
          (fuel.id === 'world_soul_coal' ? 3 : 0)
        ).toFixed(1)
      )
    )
  );

  const masteryIndex = Number((xpScore * 0.7 + toolsScore + temperScore + riskScore).toFixed(1));
  const luckMultiplier = Number((0.2 + Math.pow(luckScore / 100, 1.2) * 1.9).toFixed(2));

  const traitOdds = Array.from(traitMap.entries()).map(([trait, info]) => ({
    trait,
    probability: Math.max(
      12,
      Math.min(95, Math.round(info.score + riskTrait * 0.65 + blueprintXp * 0.28 + temperSyn * 0.2 + luckScore * 0.08))
    ),
    source: info.source,
  }));

  const category = getRpgCategory(blueprint.typeId);
  const projectedSecondarySummary =
    category === 'weapon'
      ? `Atk Speed ~${Math.max(0.55, getBaseWeaponSpeedAndRange(blueprint.typeId).speed - (baseWeight - 2.2) * 0.07).toFixed(2)}/s · Crit & Armor Pen`
      : category === 'magic'
      ? `Magic Power · Cast Speed · Mana Capacity & Regen`
      : category === 'pickaxe'
      ? `Mining Power · Gather Yield % · Rare Drop %`
      : category === 'hammer'
      ? `Crafting Speed % · Quality Bonus %`
      : category === 'shield'
      ? `Defense · Magic Res · Block Chance & Power`
      : `Defense · Magic Res · Max Health · Dodge`;

  // Smith Appraisal Precision Skill (0-100): higher smith XP (up to 200) & hammer tighten forecast bands
  const appraisalSkill = Math.max(
    5,
    Math.min(
      100,
      Math.round(
        mainNorm * 26 +
          typeNorm * 24 +
          bpNorm * 18 +
          hammerTier * 2.4 +
          staffQualityBonus * 0.2
      )
    )
  );
  const appraisalRank =
    appraisalSkill >= 85
      ? 'Grandmaster Appraisal'
      : appraisalSkill >= 60
      ? 'Master Appraiser'
      : appraisalSkill >= 35
      ? 'Seasoned Estimator'
      : 'Novice Eye';
  const appraisalMarginPct = Math.max(3, Math.round((100 - appraisalSkill) * 0.36 + 3));

  // Probability distribution driven by 3-Tier XP, Tools, Tempering, Risks & Luck
  const adjustedSlagThreshold = Math.max(
    1,
    Math.min(94, slagRiskPercent + (55 - executionSkill) * 0.38 - luckScore * 0.06)
  );
  const nonSlagPool = Math.max(1, 100 - adjustedSlagThreshold);

  const epicBase =
    masteryIndex < 44 ? 0 : Math.min(11.5, Math.pow((masteryIndex - 44) / 120, 1.15) * 11.5);
  const epicShare = Math.min(
    nonSlagPool * 0.22,
    epicBase * (0.22 + Math.pow(luckScore / 100, 1.1) * 1.48)
  );

  const uniqueBase =
    masteryIndex < 72 ? 0 : Math.min(3.8, Math.pow((masteryIndex - 72) / 96, 1.25) * 3.8);
  const uniqueShare = Math.min(
    nonSlagPool * 0.075,
    uniqueBase * (0.15 + Math.pow(luckScore / 100, 1.25) * 1.5)
  );

  const legendaryUnlocked = masteryIndex >= 96 && hammerTier >= 6 && temperScore >= 18;
  const legendaryBase = !legendaryUnlocked
    ? 0
    : Math.min(0.85, Math.pow((masteryIndex - 96) / 74, 1.35) * 0.85);
  const legendaryShare = Math.min(
    1.55,
    legendaryBase * (0.08 + Math.pow(luckScore / 100, 1.45) * 1.65)
  );

  const hasMysteriousCatalyst =
    activeRisks.length > 0 ||
    slots.some((s) => s.purity === 'Primordial') ||
    quench?.id === 'star_tallow' ||
    quench?.id === 'glacial_amber';
  const mysteriousUnlocked =
    masteryIndex >= 114 && hammerTier >= 7 && temperScore >= 21 && hasMysteriousCatalyst;
  const mysteriousBase = !mysteriousUnlocked
    ? 0
    : Math.min(0.22, Math.pow((masteryIndex - 114) / 56, 1.5) * 0.22);
  const mysteriousShare = Math.min(
    0.4,
    mysteriousBase * (0.05 + Math.pow(luckScore / 100, 1.6) * 1.75)
  );

  const highTierTotal = epicShare + uniqueShare + legendaryShare + mysteriousShare;
  const standardPool = Math.max(0, nonSlagPool - highTierTotal);

  const classWeights: Record<QualityClassId, number> = {
    Ruined: adjustedSlagThreshold,
    Common: 0,
    Uncommon: 0,
    Rare: 0,
    'Very Rare': 0,
    Epic: epicShare,
    Unique: uniqueShare,
    Legendary: legendaryShare,
    Mysterious: mysteriousShare,
  };

  const samples = 48;
  const baseCenter = masteryIndex * 0.62 + luckScore * 0.14;
  for (let i = 0; i < samples; i++) {
    const u = (i + 0.5) / samples;
    // Stratified spread for Common -> Very Rare consistency
    const bellBias = (u - 0.5) * 38;
    const score = baseCenter + bellBias;
    const share = standardPool / samples;
    if (score >= 76) {
      classWeights['Very Rare'] += share;
    } else if (score >= 52) {
      classWeights.Rare += share;
    } else if (score >= 30) {
      classWeights.Uncommon += share;
    } else {
      classWeights.Common += share;
    }
  }

  const epicPlusOddsPercent = Number(
    Math.min(35, epicShare + uniqueShare + legendaryShare + mysteriousShare).toFixed(1)
  );
  const legendaryOddsPercent = Number(legendaryShare.toFixed(2));
  const mysteriousOddsPercent = Number(mysteriousShare.toFixed(2));

  const midPower = (projectedPowerMin + projectedPowerMax) / 2;
  const err = appraisalMarginPct / 100;

  const classForecasts: QualityClassForecast[] = QUALITY_CLASSES.map((qSpec) => {
    const qc = qSpec.id;
    const [execMin, execMax] = QUALITY_EXEC_MULT[qc];
    const trueMin = Math.max(
      2,
      Math.round(midPower * 0.88 * (qc === 'Ruined' ? 0.55 : execMin * 0.88))
    );
    const trueMax = Math.max(
      trueMin + 1,
      Math.round(midPower * 1.06 * (qc === 'Ruined' ? 0.55 : execMax * 0.88))
    );
    const minPower = Math.max(2, Math.round(trueMin * (1 - err * 0.85)));
    const maxPower = Math.max(minPower + 2, Math.round(trueMax * (1 + err * 0.95)));

    const valMult = QUALITY_VALUE_MULT[qc];
    const baseEstMin = Math.max(6, Math.round((minPower * 3.1 + materialCost * 0.32) * valMult * 0.85));
    const baseEstMax = Math.max(baseEstMin + 4, Math.round((maxPower * 3.4 + materialCost * 0.45) * valMult * 1.12));

    const isHazy =
      (qc === 'Mysterious' && appraisalSkill < 70) ||
      (qc === 'Legendary' && appraisalSkill < 50) ||
      (qc === 'Unique' && appraisalSkill < 30);

    const rawProb = classWeights[qc];
    const probabilityPct =
      rawProb <= 0
        ? 0
        : rawProb < 1
        ? Number(rawProb.toFixed(2))
        : rawProb < 10
        ? Number(rawProb.toFixed(1))
        : Math.round(rawProb);

    return {
      qualityClass: qc,
      probabilityPct,
      minPower,
      maxPower,
      valueEstimateMin: baseEstMin,
      valueEstimateMax: baseEstMax,
      isHazy,
    };
  });

  // Normalize probabilities to sum cleanly to 100%
  const sumPct = classForecasts.reduce((acc, c) => acc + c.probabilityPct, 0);
  if (Math.abs(sumPct - 100) > 0.001 && classForecasts.length > 0) {
    let bestIdx = 1;
    let bestProb = -1;
    classForecasts.forEach((c, idx) => {
      if (c.probabilityPct > bestProb) {
        bestProb = c.probabilityPct;
        bestIdx = idx;
      }
    });
    classForecasts[bestIdx].probabilityPct = Number(
      Math.max(0, classForecasts[bestIdx].probabilityPct + (100 - sumPct)).toFixed(2)
    );
  }

  return {
    materialCost,
    projectedPowerMin,
    projectedPowerMax,
    projectedWeightMin,
    projectedWeightMax,
    slagRiskPercent: Math.round(adjustedSlagThreshold),
    epicPlusOddsPercent,
    legendaryOddsPercent,
    mysteriousOddsPercent,
    readinessDelta,
    appraisalSkill,
    appraisalRank,
    appraisalMarginPct,
    qualityDrivers: {
      xpScore,
      toolsScore,
      temperScore,
      riskScore,
      luckScore,
      masteryIndex,
      luckMultiplier,
    },
    classForecasts,
    traitOdds,
    heatMatchWarning,
    projectedCategory: category,
    projectedSecondarySummary,
  };
}

export function executeSimulatedForge(input: ForgeSimInputs): SimulatedForgeOutcome {
  const proj = computeForgeProjection(input);
  const {
    blueprint,
    slots,
    quench = null,
    marketEvent,
  } = input;

  const quenchMod = getQuenchModifiers(quench);

  // Roll directly against exact classForecasts distribution so odds & outcomes match 1:1
  const totalProb = proj.classForecasts.reduce((acc, cf) => acc + cf.probabilityPct, 0);
  const fateRoll = Math.random() * Math.max(1, totalProb);
  let cumulative = 0;
  let qualityClass: QualityClassId = 'Common';
  for (const cf of proj.classForecasts) {
    if (cf.probabilityPct <= 0) continue;
    cumulative += cf.probabilityPct;
    qualityClass = cf.qualityClass;
    if (fateRoll <= cumulative) {
      break;
    }
  }

  const classSpec = QUALITY_CLASSES.find((q) => q.id === qualityClass)!;
  const [execMin, execMax] = QUALITY_EXEC_MULT[qualityClass];
  const execScale = execMin + Math.random() * (execMax - execMin);

  const rolledWeight = Number(
    (
      proj.projectedWeightMin +
      Math.random() * (proj.projectedWeightMax - proj.projectedWeightMin)
    ).toFixed(2)
  );

  const midPower = (proj.projectedPowerMin + proj.projectedPowerMax) / 2;
  const rolledPower = Math.max(
    3,
    Math.round((midPower * (0.88 + Math.random() * 0.18)) * (qualityClass === 'Ruined' ? 0.55 : execScale * 0.88))
  );

  const derived = deriveElementAndStatusFromSlots(slots, rolledPower, execScale);

  const baseMaxDurability = Math.max(
    45,
    Math.round(85 + blueprint.difficulty * 0.65 + derived.durabilityMod + classSpec.tierOrder * 10)
  );
  const maxDurability = qualityClass === 'Ruined' ? Math.round(baseMaxDurability * 0.45) : baseMaxDurability;
  const rolledDurability = maxDurability;

  const category = getRpgCategory(blueprint.typeId);
  let rpgStats: RpgItemStats;

  if (category === 'weapon') {
    const baseSpec = getBaseWeaponSpeedAndRange(blueprint.typeId);
    const weightPenalty = Math.max(-0.45, Math.min(0.45, (2.4 - rolledWeight) * 0.1));
    const attackSpeed = Number(
      Math.max(0.45, Math.min(2.6, baseSpec.speed + weightPenalty + derived.speedMod * 0.5)).toFixed(2)
    );
    const critChance = Math.max(
      2,
      Math.min(65, Math.round((blueprint.typeId === 'daggers' || blueprint.typeId === 'bows' ? 12 : 6) + derived.critBonus + classSpec.tierOrder * 2))
    );
    const critDamage = Math.round(145 + derived.critDmgBonus + classSpec.tierOrder * 8);
    const armorPen = Math.min(75, Math.round(baseSpec.basePen + derived.penBonus + classSpec.tierOrder * 2));

    rpgStats = {
      category: 'weapon',
      attackPower: rolledPower,
      attackSpeed,
      critChance,
      critDamage,
      armorPen,
      range: baseSpec.range,
      elementalDamage: derived.elementalDamage,
      bleedDamage: derived.bleedDamage,
      stunChance: derived.stunChance,
      lifestealPct: derived.lifestealPct,
    };
  } else if (category === 'magic') {
    const magicPower = Math.max(6, Math.round(rolledPower + derived.magicBonus * 0.45));
    const castSpeed = Math.max(
      4,
      Math.round(10 + (1.6 - Math.min(2.0, rolledWeight)) * 12 + derived.speedMod * 22 + classSpec.tierOrder * 3)
    );
    const manaCapacity = Math.round(25 + blueprint.difficulty * 0.8 + derived.magicBonus * 0.7 + classSpec.tierOrder * 8);
    const manaRegen = Number((2.2 + blueprint.difficulty * 0.05 + classSpec.tierOrder * 0.6).toFixed(1));

    rpgStats = {
      category: 'magic',
      magicPower,
      castSpeed,
      manaCapacity,
      manaRegen,
      elementalDamage: derived.elementalDamage ?? { type: 'Arcane', amount: Math.max(4, Math.round(magicPower * 0.25)) },
      lifestealPct: derived.lifestealPct,
    };
  } else if (category === 'shield') {
    const blockChance = Math.min(65, Math.round(18 + blueprint.difficulty * 0.22 + classSpec.tierOrder * 3));
    const blockPower = Math.round(rolledPower * 1.15);
    const dodgeMoveSpeed = Math.round(-Math.max(0, rolledWeight - 2.5) * 2.5);
    rpgStats = {
      category: 'shield',
      defense: Math.round(rolledPower * 0.9),
      magicResist: Math.round(rolledPower * 0.45 + derived.magicBonus * 0.5),
      blockChance,
      blockPower,
      dodgeMoveSpeed,
      maxHealth: Math.round(18 + rolledPower * 0.85),
      elementalDamage: derived.elementalDamage,
      stunChance: derived.stunChance,
    };
  } else if (category === 'armor') {
    const isLightArmor =
      blueprint.typeId === 'light_armor' || blueprint.typeId === 'cloaks';
    const dodgeMoveSpeed = isLightArmor
      ? Math.max(4, Math.round(14 + Math.max(0, 3.0 - rolledWeight) * 5 + classSpec.tierOrder * 2))
      : Math.round(Math.min(4, (4.2 - rolledWeight) * 2.2));
    rpgStats = {
      category: 'armor',
      defense: rolledPower,
      magicResist: Math.round(rolledPower * (isLightArmor ? 0.85 : 0.45) + derived.magicBonus * 0.55),
      dodgeMoveSpeed,
      maxHealth: Math.round(22 + rolledPower * 1.1 + classSpec.tierOrder * 6),
      elementalDamage: derived.elementalDamage,
    };
  } else if (category === 'pickaxe') {
    const miningPower = Math.max(10, Math.round(rolledPower * 1.15));
    const gatherYieldPct = Math.round(10 + blueprint.difficulty * 0.45 + classSpec.tierOrder * 6);
    const rareDropChancePct = Math.min(
      45,
      Math.round(3 + classSpec.tierOrder * 2.5 + derived.critBonus * 0.35 + (derived.elementalDamage ? 4 : 0))
    );
    rpgStats = {
      category: 'pickaxe',
      miningPower,
      gatherYieldPct,
      rareDropChancePct,
      elementalDamage: derived.elementalDamage,
    };
  } else {
    // forge_hammers
    const craftingSpeedPct = Math.round(8 + blueprint.difficulty * 0.4 + classSpec.tierOrder * 5 + Math.max(0, derived.speedMod * 20));
    const qualityBonusPct = Math.round(4 + blueprint.difficulty * 0.25 + classSpec.tierOrder * 4);
    rpgStats = {
      category: 'hammer',
      craftingSpeedPct,
      qualityBonusPct,
      elementalDamage: derived.elementalDamage,
    };
  }

  // Emerged traits
  const emergedTraits: string[] = [];
  if (qualityClass !== 'Ruined') {
    proj.traitOdds.forEach((t) => {
      const roll = Math.random() * 100;
      const bonus = classSpec.tierOrder * 5;
      if (roll <= t.probability + bonus) {
        emergedTraits.push(t.trait);
      }
    });
    if (qualityClass === 'Mysterious') {
      emergedTraits.push('Anomalous Resonance (Hidden Synergy)');
    } else if (qualityClass === 'Unique' || qualityClass === 'Legendary') {
      emergedTraits.push(`${blueprint.silhouette} Signature Edge`);
    }
  }

  const obsidianChipChance = quenchMod.preventsObsidianChip ? 0.08 : 0.35;
  const flawNote =
    qualityClass === 'Ruined'
      ? 'Internal slag fracture — structural failure reduces practical value below material cost.'
      : slots.some((s) => s.material.id === 'obsidian_iron') && Math.random() < obsidianChipChance
      ? 'Minor Obsidian Micro-Chip (-8% durability under heavy parry)'
      : null;

  const auctionEligible = classSpec.auctionEligible;
  const fameGain =
    qualityClass === 'Ruined'
      ? 0
      : Math.round(Math.pow(classSpec.tierOrder, 1.7) * (auctionEligible ? 4.5 : 1.5));

  const val = computeRpgBaseValue(
    rpgStats,
    qualityClass,
    rolledDurability,
    maxDurability,
    blueprint.typeId,
    marketEvent
  );

  const buyerValuations: BuyerValuation[] = [
    {
      buyerName: 'Commander Garrick',
      buyerRole: `Iron Vanguard Warrior (${val.warriorBonusPct >= 0 ? `+${val.warriorBonusPct}%` : `${val.warriorBonusPct}%`})`,
      buyerArchetype: 'Warrior',
      offerGold: val.warriorOffer,
      bonusPct: val.warriorBonusPct,
      reason:
        val.warriorBonusPct > 0
          ? 'Pays premium for high Attack Power, Defense, Block & Stun endurance.'
          : 'Prefers heavier frontline durability and raw physical stopping power.',
    },
    {
      buyerName: 'Vespera Vance',
      buyerRole: `Shadow Syndicate Rogue (${val.rogueBonusPct >= 0 ? `+${val.rogueBonusPct}%` : `${val.rogueBonusPct}%`})`,
      buyerArchetype: 'Rogue',
      offerGold: val.rogueOffer,
      bonusPct: val.rogueBonusPct,
      reason:
        val.rogueBonusPct > 0
          ? 'Pays high bonus for fast Attack Speed, Crit Chance, Bleed & low Weight.'
          : 'Penalizes heavy bulk; looks for nimble speed and lethal criticals.',
    },
    {
      buyerName: 'Magister Lyra',
      buyerRole: `Crimson Arcanum Mage (${val.mageBonusPct >= 0 ? `+${val.mageBonusPct}%` : `${val.mageBonusPct}%`})`,
      buyerArchetype: 'Mage',
      offerGold: val.mageOffer,
      bonusPct: val.mageBonusPct,
      reason:
        val.mageBonusPct > 0
          ? 'Seeks Magic Power, Cast Speed, Mana Flow & Elemental conduits.'
          : 'Offers less for mundane steel lacking arcane or elemental affixes.',
    },
  ];

  const topBuyer = Math.max(...buyerValuations.map((b) => b.offerGold));
  const auctionRange = auctionEligible
    ? {
        min: Math.round(topBuyer * 1.25),
        max: Math.round(topBuyer * (1.6 + classSpec.tierOrder * 0.12)),
      }
    : null;

  const summaryText =
    qualityClass === 'Ruined'
      ? `The ingot fractured during quench! Sells for less than the ${proj.materialCost}g material cost.`
      : `Forged a ${qualityClass} ${blueprint.name} (${rolledWeight} kg · ${rolledDurability}/${maxDurability} Dur) with ${emergedTraits.length} trait(s).`;

  return {
    qualityClass,
    rolledPower,
    rolledWeight,
    rolledDurability,
    maxDurability,
    rpgStats,
    materialCost: proj.materialCost,
    emergedTraits: emergedTraits.length > 0 ? emergedTraits : ['None (Pure Physical Construction)'],
    flawNote,
    auctionEligible,
    fameGain,
    buyerValuations,
    auctionRange,
    summaryText,
  };
}

export function getPurityMultiplierInfo(id: MaterialPurityId) {
  return PURITY_TIERS.find((p) => p.id === id) ?? PURITY_TIERS[2];
}
