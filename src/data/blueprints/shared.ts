import type {
  Blueprint,
  BlueprintDifficultyBand,
  BlueprintSlotKind,
  BlueprintSlotSpec,
  BlueprintStatCeilings,
  BlueprintStatProfile,
  BlueprintTier,
  EquipmentTypeId,
  EquipmentTypeMeta,
  QualityClassId,
} from '../../types/wiki';
import { getBlueprintResearchXpCost } from '../../utils/progressionXp';

export const EQUIPMENT_TYPES: EquipmentTypeMeta[] = [
  {
    id: 'daggers',
    name: 'Daggers',
    group: 'Bladed Weapons',
    summary: 'Ultra-light thrust and parry blades built for 2.0/s speed, critical openings, and minimal stamina cost.',
    weightBehavior: 'Ultra-Light (0.4 – 1.8 kg)',
    preferredBy: ['Rogues', 'Shadow Syndicate', 'Scouts'],
    primaryStatLabel: 'Attack',
  },
  {
    id: 'shortswords',
    name: 'Shortswords',
    group: 'Bladed Weapons',
    summary: 'Balanced one-handed blades suited to town militia, dual-wielders, and agile shield-fighters.',
    weightBehavior: 'Light (1.0 – 2.6 kg)',
    preferredBy: ['Duelists', 'Rangers', 'Guards'],
    primaryStatLabel: 'Attack',
  },
  {
    id: 'longswords',
    name: 'Longswords',
    group: 'Bladed Weapons',
    summary: 'Versatile knightly blades spanning nimble Rapiers, heavy Broadswords, Sabres, and serrated Flamberges.',
    weightBehavior: 'Medium (1.4 – 3.8 kg)',
    preferredBy: ['Crown Garrison', 'Paladins', 'Mercenaries'],
    primaryStatLabel: 'Attack',
  },
  {
    id: 'greatswords',
    name: 'Greatswords',
    group: 'Bladed Weapons',
    summary: 'Towering two-handed blades delivering massive cleave damage and heavy poise stagger.',
    weightBehavior: 'Heavy (3.2 – 7.4 kg)',
    preferredBy: ['Iron Vanguard', 'Berserkers', 'Champions'],
    primaryStatLabel: 'Attack',
  },
  {
    id: 'axes',
    name: 'Axes & Cleavers',
    group: 'Impact & Polearms',
    summary: 'From beginner Hatchets to Veteran Battleaxes engineered to hook shields and splinter armor.',
    weightBehavior: 'Medium-Heavy (1.4 – 5.8 kg)',
    preferredBy: ['Berserkers', 'Hunters', 'Raiders'],
    primaryStatLabel: 'Attack',
  },
  {
    id: 'warhammers',
    name: 'War Hammers & Mauls',
    group: 'Impact & Polearms',
    summary: 'Clubs, maces, and 0.85/s armor-crushing warhammers converting raw mass into Armor Pen and Stun.',
    weightBehavior: 'Heavy (2.0 – 8.2 kg)',
    preferredBy: ['Iron Vanguard', 'Paladins', 'Siege Breakers'],
    primaryStatLabel: 'Attack',
  },
  {
    id: 'spears',
    name: 'Spears & Polearms',
    group: 'Impact & Polearms',
    summary: 'Long-reach spears, glaives, and halberds outranging charging beasts and punching through hides.',
    weightBehavior: 'Balanced Reach (1.8 – 4.9 kg)',
    preferredBy: ['Crown Garrison', 'Hunters', 'Dragoons'],
    primaryStatLabel: 'Attack',
  },
  {
    id: 'bows',
    name: 'Bows',
    group: 'Ranged & Arcane',
    summary: 'Recurve, longbow, and horn-composite bows relying on flexible woods, sinew, and monster bone.',
    weightBehavior: 'Light (0.9 – 2.2 kg)',
    preferredBy: ['Hunters', 'Rangers', 'Shadow Syndicate'],
    primaryStatLabel: 'Attack',
  },
  {
    id: 'crossbows',
    name: 'Crossbows',
    group: 'Ranged & Arcane',
    summary: 'Mechanical lever, bodkin, and windlass arbalests packing immense bolt penetration at higher weight.',
    weightBehavior: 'Medium-Heavy (2.4 – 5.4 kg)',
    preferredBy: ['Mercenaries', 'Siege Scouts', 'Crown Garrison'],
    primaryStatLabel: 'Attack',
  },
  {
    id: 'staves',
    name: 'Staves & Wands',
    group: 'Ranged & Arcane',
    summary: 'Channeling rods and battle-staves uniting rare woods, metal ferrules, and spell-conductive gems.',
    weightBehavior: 'Light-Medium (0.6 – 2.8 kg)',
    preferredBy: ['Crimson Arcanum', 'Mages', 'Clerics'],
    primaryStatLabel: 'Arcane Power',
  },
  {
    id: 'orbs',
    name: 'Orbs & Arcane Focuses',
    group: 'Ranged & Arcane',
    summary: 'Crystal spheres and caged core focuses amplifying Magic Power, Cast Speed %, and Mana Regen.',
    weightBehavior: 'Featherweight (0.3 – 1.5 kg)',
    preferredBy: ['Crimson Arcanum', 'Archmages', 'Auction Collectors'],
    primaryStatLabel: 'Arcane Power',
  },
  {
    id: 'shields',
    name: 'Shields & Bucklers',
    group: 'Defense & Armor',
    summary: 'From humble Wooden Bucklers to towering fortress bulwarks built to absorb elemental and physical blows.',
    weightBehavior: 'Light to Very Heavy (1.4 – 9.5 kg)',
    preferredBy: ['Iron Vanguard', 'Crown Garrison', 'Miners'],
    primaryStatLabel: 'Defense',
  },
  {
    id: 'helmets',
    name: 'Helmets & Greathelms',
    group: 'Defense & Armor',
    summary: 'Skullcaps, barbutes, visored sallets, and battle crowns protecting vital strikes and poise.',
    weightBehavior: 'Medium (1.2 – 4.2 kg)',
    preferredBy: ['Knights', 'Miners', 'Vanguard'],
    primaryStatLabel: 'Defense',
  },
  {
    id: 'chestplates',
    name: 'Chestplates & Brigandine',
    group: 'Defense & Armor',
    summary: 'Heavy multi-slot cuirasses and scale hauberks delivering massive Defense and Max Health.',
    weightBehavior: 'Heavy (5.0 – 16.5 kg)',
    preferredBy: ['Iron Vanguard', 'Crown Garrison', 'Paladins'],
    primaryStatLabel: 'Defense',
  },
  {
    id: 'light_armor',
    name: 'Light Armor & Robes',
    group: 'Defense & Armor',
    summary: 'Tailored hide jerkins, wyvern-scale coats, and astral vestments boosting Dodge & Move Speed with zero weight penalty.',
    weightBehavior: 'Light (1.2 – 3.8 kg)',
    preferredBy: ['Rogues', 'Hunters', 'Mages'],
    primaryStatLabel: 'Defense',
  },
  {
    id: 'gauntlets',
    name: 'Gauntlets & Bracers',
    group: 'Defense & Armor',
    summary: 'Articulated hand and forearm guards boosting weapon grip, parry control, and smithing stability.',
    weightBehavior: 'Light-Medium (0.8 – 2.8 kg)',
    preferredBy: ['Swordsmen', 'Blacksmiths', 'Brawlers'],
    primaryStatLabel: 'Defense',
  },
  {
    id: 'greaves',
    name: 'Greaves & Boots',
    group: 'Defense & Armor',
    summary: 'Armored leg plates and expedition boots stabilizing carry-weight poise and dungeon movement.',
    weightBehavior: 'Medium (1.4 – 4.6 kg)',
    preferredBy: ['Miners', 'Hunters', 'Knights'],
    primaryStatLabel: 'Defense',
  },
  {
    id: 'cloaks',
    name: 'Cloaks & Mantles',
    group: 'Defense & Armor',
    summary: 'Monster-hide cloaks and metal-clasped mantles providing elemental biome wards and stealth.',
    weightBehavior: 'Light (0.6 – 2.2 kg)',
    preferredBy: ['Hunters', 'Shadow Syndicate', 'Merchants'],
    primaryStatLabel: 'Defense',
  },
  {
    id: 'rings',
    name: 'Rings (Gem Vessels)',
    group: 'Trinkets & Forge Tools',
    summary: 'Veteran+ finger bands with minimal innate stats—forged to hold 2 to 6 Enchantment Gems at the Gem Altar.',
    weightBehavior: 'Featherweight (0.04 – 0.12 kg)',
    preferredBy: ['Adventurers', 'Arcanists', 'Miners', 'Artisans'],
    primaryStatLabel: 'Arcane Power',
  },
  {
    id: 'bracelets',
    name: 'Bracelets (Gem Vessels)',
    group: 'Trinkets & Forge Tools',
    summary: 'Veteran+ wrist cuffs & bangles crafted specifically as 2 to 6 slot Enchantment Gem amplifiers.',
    weightBehavior: 'Negligible (0.08 – 0.22 kg)',
    preferredBy: ['Rogues', 'Blacksmiths', 'Warriors', 'Collectors'],
    primaryStatLabel: 'Arcane Power',
  },
  {
    id: 'necklaces',
    name: 'Necklaces (Gem Vessels)',
    group: 'Trinkets & Forge Tools',
    summary: 'Veteran+ collars & torques carrying 2 to 6 Enchantment Gem sockets for major stat customization.',
    weightBehavior: 'Light (0.10 – 0.30 kg)',
    preferredBy: ['Paladins', 'Mages', 'Guild Officers', 'Collectors'],
    primaryStatLabel: 'Arcane Power',
  },
  {
    id: 'forge_hammers',
    name: 'Forge Hammers & Tools',
    group: 'Trinkets & Forge Tools',
    summary: 'Essential workshop hammers forged for yourself and hired Blacksmiths to raise Craft Speed and Quality Bonus.',
    weightBehavior: 'Balanced Workshop (1.4 – 4.4 kg)',
    preferredBy: ['Player Blacksmith', 'Blacksmith Employees'],
    primaryStatLabel: 'Forge Precision',
  },
  {
    id: 'pickaxes',
    name: 'Mining Pickaxes',
    group: 'Trinkets & Forge Tools',
    summary: 'Excavation picks, mattocks, and runic augers forged for Miners to breach hard ore seams and boost yield.',
    weightBehavior: 'Forward-Weighted (1.8 – 4.8 kg)',
    preferredBy: ['Hired Miners', 'Quarry Expeditions'],
    primaryStatLabel: 'Mining Power',
  },
];

export interface PatternSeed {
  name: string;
  tier: BlueprintTier;
  silhouette: string;
  difficulty: number;
  slots: Array<{ label: string; kind: BlueprintSlotKind; qty: number }>;
  lore: string;
  mechanicalNotes: string;
  profile?: Partial<BlueprintStatProfile>;
  ceilingOverride?: Partial<BlueprintStatCeilings>;
  parentIndex?: number; // index within same type's list
  setId?: string | null;
  isStarter?: boolean;
  volumeMult?: number;
}

const SLOT_DESCRIPTIONS: Record<BlueprintSlotKind, string> = {
  metal: 'Accepts Metals & Crucible Alloys only.',
  wood: 'Accepts Hardwoods & Shafts only.',
  hide: 'Accepts Hides & Scales only.',
  structural: 'Accepts basic structural materials (Metals, Hardwoods, or Hides).',
  monster_core: 'Specialized Socket: accepts Monster & Boss Cores to unlock elemental/lifesteal affixes.',
  gemstone: 'Specialized Socket: accepts Cut Gemstones & Runes for crit, cast speed, or rare-drop surges.',
  runic: 'Specialized Socket: accepts Gemstones & Runes or arcane Boss Cores/reagents.',
};

function makeSlotSpecs(slots: Array<{ label: string; kind: BlueprintSlotKind; qty: number }>): BlueprintSlotSpec[] {
  return slots.map((s, idx) => ({
    slotIndex: idx,
    label: s.label,
    kind: s.kind,
    quantity: s.qty,
    description: SLOT_DESCRIPTIONS[s.kind],
  }));
}

function getTierQualityCaps(tier: BlueprintTier): {
  maxQualityClass: QualityClassId;
  exceptionalQualityClass?: QualityClassId;
} {
  switch (tier) {
    case 'Starter':
      return { maxQualityClass: 'Uncommon', exceptionalQualityClass: 'Rare' };
    case 'Apprentice':
      return { maxQualityClass: 'Rare' };
    case 'Journeyman':
      return { maxQualityClass: 'Epic' };
    case 'Veteran':
      return { maxQualityClass: 'Legendary' };
    case 'Master':
    case 'Mythic':
      return { maxQualityClass: 'Mysterious' };
  }
}

function getTierPrereqs(tier: BlueprintTier, difficulty: number): {
  requiredMainXpLevel: number;
  requiredTypeXpLevel: number;
  requiredParentQuality: QualityClassId | null;
  unlockSource: string;
} {
  switch (tier) {
    case 'Starter':
      return {
        requiredMainXpLevel: 1,
        requiredTypeXpLevel: 1,
        requiredParentQuality: null,
        unlockSource: 'Unlocked at Game Start (Starter)',
      };
    case 'Apprentice':
      return {
        requiredMainXpLevel: difficulty <= 16 ? 1 : 2,
        requiredTypeXpLevel: difficulty <= 16 ? 1 : 2,
        requiredParentQuality: null,
        unlockSource: 'Drafting Desk Research (Tier 1)',
      };
    case 'Journeyman':
      return {
        requiredMainXpLevel: Math.max(5, Math.round(difficulty * 0.2)),
        requiredTypeXpLevel: Math.max(5, Math.round(difficulty * 0.18)),
        requiredParentQuality: 'Rare',
        unlockSource: 'Drafting Desk Research · Parent Mastery Rare+',
      };
    case 'Veteran':
      return {
        requiredMainXpLevel: Math.max(13, Math.round(difficulty * 0.24)),
        requiredTypeXpLevel: Math.max(12, Math.round(difficulty * 0.22)),
        requiredParentQuality: 'Rare',
        unlockSource: 'Guild Standing / Biome Drops + Parent Rare+',
      };
    case 'Master':
      return {
        requiredMainXpLevel: Math.max(25, Math.round(difficulty * 0.3)),
        requiredTypeXpLevel: Math.max(24, Math.round(difficulty * 0.28)),
        requiredParentQuality: 'Epic',
        unlockSource: 'Sunken Vault Pact · Parent Mastery Epic+',
      };
    case 'Mythic':
      return {
        requiredMainXpLevel: Math.max(38, Math.round(difficulty * 0.36)),
        requiredTypeXpLevel: Math.max(36, Math.round(difficulty * 0.34)),
        requiredParentQuality: 'Epic',
        unlockSource: 'Endless Abyss Secret · Parent Mastery Epic+',
      };
  }
}

function getDifficultyBand(difficulty: number): BlueprintDifficultyBand {
  if (difficulty <= 25) return 'Beginner';
  if (difficulty <= 55) return 'Intermediate';
  if (difficulty <= 85) return 'Veteran';
  return 'Master & Mythic';
}

function getDefaultBasePowerAndVolume(typeId: EquipmentTypeId): { basePower: number; baseVolume: number } {
  switch (typeId) {
    case 'daggers': return { basePower: 13, baseVolume: 1.0 };
    case 'shortswords': return { basePower: 19, baseVolume: 1.7 };
    case 'longswords': return { basePower: 28, baseVolume: 2.4 };
    case 'greatswords': return { basePower: 46, baseVolume: 4.8 };
    case 'axes': return { basePower: 34, baseVolume: 3.1 };
    case 'warhammers': return { basePower: 42, baseVolume: 4.6 };
    case 'spears': return { basePower: 31, baseVolume: 2.9 };
    case 'bows': return { basePower: 27, baseVolume: 1.4 };
    case 'crossbows': return { basePower: 38, baseVolume: 3.2 };
    case 'staves': return { basePower: 30, baseVolume: 1.6 };
    case 'orbs': return { basePower: 34, baseVolume: 0.7 };
    case 'shields': return { basePower: 30, baseVolume: 4.0 };
    case 'helmets': return { basePower: 24, baseVolume: 2.1 };
    case 'chestplates': return { basePower: 52, baseVolume: 7.4 };
    case 'light_armor': return { basePower: 25, baseVolume: 2.0 };
    case 'gauntlets': return { basePower: 18, baseVolume: 1.4 };
    case 'greaves': return { basePower: 22, baseVolume: 2.3 };
    case 'cloaks': return { basePower: 17, baseVolume: 1.1 };
    case 'rings': return { basePower: 4, baseVolume: 0.05 };
    case 'bracelets': return { basePower: 5, baseVolume: 0.1 };
    case 'necklaces': return { basePower: 6, baseVolume: 0.14 };
    case 'forge_hammers': return { basePower: 18, baseVolume: 2.2 };
    case 'pickaxes': return { basePower: 16, baseVolume: 2.4 };
  }
}

function computeStatCeilings(
  typeId: EquipmentTypeId,
  tier: BlueprintTier,
  profile: BlueprintStatProfile,
  override?: Partial<BlueprintStatCeilings>
): BlueprintStatCeilings {
  const tierCapByPrimary: Record<EquipmentTypeId, Record<BlueprintTier, number>> = {
    daggers: { Starter: 22, Apprentice: 44, Journeyman: 76, Veteran: 122, Master: 180, Mythic: 255 },
    shortswords: { Starter: 26, Apprentice: 50, Journeyman: 88, Veteran: 138, Master: 205, Mythic: 285 },
    longswords: { Starter: 30, Apprentice: 56, Journeyman: 98, Veteran: 155, Master: 230, Mythic: 320 },
    greatswords: { Starter: 38, Apprentice: 74, Journeyman: 126, Veteran: 198, Master: 290, Mythic: 405 },
    axes: { Starter: 28, Apprentice: 58, Journeyman: 104, Veteran: 165, Master: 245, Mythic: 340 },
    warhammers: { Starter: 32, Apprentice: 64, Journeyman: 116, Veteran: 185, Master: 272, Mythic: 380 },
    spears: { Starter: 28, Apprentice: 56, Journeyman: 98, Veteran: 158, Master: 235, Mythic: 328 },
    bows: { Starter: 26, Apprentice: 52, Journeyman: 92, Veteran: 146, Master: 215, Mythic: 300 },
    crossbows: { Starter: 32, Apprentice: 62, Journeyman: 110, Veteran: 174, Master: 256, Mythic: 358 },
    staves: { Starter: 28, Apprentice: 54, Journeyman: 96, Veteran: 154, Master: 232, Mythic: 325 },
    orbs: { Starter: 30, Apprentice: 58, Journeyman: 102, Veteran: 164, Master: 246, Mythic: 345 },
    shields: { Starter: 28, Apprentice: 56, Journeyman: 102, Veteran: 168, Master: 252, Mythic: 360 },
    helmets: { Starter: 24, Apprentice: 48, Journeyman: 86, Veteran: 142, Master: 215, Mythic: 305 },
    chestplates: { Starter: 40, Apprentice: 78, Journeyman: 136, Veteran: 218, Master: 325, Mythic: 460 },
    light_armor: { Starter: 24, Apprentice: 46, Journeyman: 82, Veteran: 132, Master: 196, Mythic: 278 },
    gauntlets: { Starter: 20, Apprentice: 40, Journeyman: 72, Veteran: 118, Master: 178, Mythic: 252 },
    greaves: { Starter: 22, Apprentice: 44, Journeyman: 78, Veteran: 128, Master: 192, Mythic: 274 },
    cloaks: { Starter: 18, Apprentice: 38, Journeyman: 68, Veteran: 112, Master: 170, Mythic: 242 },
    rings: { Starter: 6, Apprentice: 8, Journeyman: 10, Veteran: 14, Master: 20, Mythic: 28 },
    bracelets: { Starter: 7, Apprentice: 9, Journeyman: 12, Veteran: 16, Master: 24, Mythic: 34 },
    necklaces: { Starter: 8, Apprentice: 11, Journeyman: 14, Veteran: 18, Master: 26, Mythic: 38 },
    forge_hammers: { Starter: 20, Apprentice: 36, Journeyman: 56, Veteran: 82, Master: 112, Mythic: 148 },
    pickaxes: { Starter: 18, Apprentice: 48, Journeyman: 84, Veteran: 120, Master: 168, Mythic: 240 },
  };

  const baseCap = tierCapByPrimary[typeId][tier];
  const primaryStatMax =
    override?.primaryStatMax ?? Math.max(8, Math.round(baseCap * (profile.powerMult || 1)));

  const ceilings: BlueprintStatCeilings = {
    primaryStatMax,
    ...override,
  };

  if (typeId === 'pickaxes') {
    ceilings.miningPowerMax = override?.miningPowerMax ?? primaryStatMax;
  } else if (typeId === 'forge_hammers') {
    ceilings.craftingSpeedMax = override?.craftingSpeedMax ?? primaryStatMax;
  } else if (
    typeId === 'staves' ||
    typeId === 'orbs' ||
    typeId === 'rings' ||
    typeId === 'bracelets' ||
    typeId === 'necklaces'
  ) {
    ceilings.magicPowerMax = override?.magicPowerMax ?? primaryStatMax;
  } else if (
    typeId === 'shields' ||
    typeId === 'helmets' ||
    typeId === 'chestplates' ||
    typeId === 'light_armor' ||
    typeId === 'gauntlets' ||
    typeId === 'greaves' ||
    typeId === 'cloaks'
  ) {
    ceilings.defenseMax = override?.defenseMax ?? primaryStatMax;
  } else {
    ceilings.attackPowerMax = override?.attackPowerMax ?? primaryStatMax;
  }

  return ceilings;
}

export function buildBlueprintCatalog(
  patternsByType: Record<EquipmentTypeId, PatternSeed[]>
): Blueprint[] {
  const result: Blueprint[] = [];

  for (const typeMeta of EQUIPMENT_TYPES) {
    const patterns = patternsByType[typeMeta.id];
    const { basePower, baseVolume } = getDefaultBasePowerAndVolume(typeMeta.id);
    const createdForType: Blueprint[] = [];

    patterns.forEach((p, idx) => {
      const isStarter = Boolean(p.isStarter);
      const difficulty = p.difficulty;
      const slotSpecs = makeSlotSpecs(p.slots);
      const slotQuantities = slotSpecs.map((s) => s.quantity);
      const maxSlots = slotSpecs.length;
      const profile: BlueprintStatProfile = {
        powerMult: p.profile?.powerMult ?? 1.0,
        ...p.profile,
      };

      const { maxQualityClass, exceptionalQualityClass } = getTierQualityCaps(p.tier);
      const prereqInfo = getTierPrereqs(p.tier, difficulty);
      const parentBp =
        p.parentIndex !== undefined && p.parentIndex >= 0 && p.parentIndex < createdForType.length
          ? createdForType[p.parentIndex]
          : null;

      // IMPORTANT CONSTRAINT: Keep exact original research gold, effort, and days formulas unchanged!
      const effort = isStarter
        ? 0
        : Math.round(12 + Math.pow(difficulty, 1.38) * 1.15);
      const days = isStarter ? 0 : Math.max(1, Math.round(difficulty / 13));
      const gold = isStarter
        ? 0
        : Math.round(25 + Math.pow(difficulty, 1.65) * 2.1);

      const powerScale = 1 + difficulty / 26;
      const basePowerMin = Math.round(basePower * powerScale * 0.85 * profile.powerMult);
      const basePowerMax = Math.round(basePower * powerScale * 1.15 * profile.powerMult);

      const statCeilings = computeStatCeilings(
        typeMeta.id,
        p.tier,
        profile,
        p.ceilingOverride
      );

      const bp: Blueprint = {
        id: `${typeMeta.id}_${idx + 1}`,
        name: p.name,
        typeId: typeMeta.id,
        typeName: typeMeta.name,
        tier: p.tier,
        silhouette: p.silhouette,
        lore: p.lore,
        maxMaterialSlots: maxSlots,
        slotQuantities,
        slotSpecs,
        difficulty,
        archetypeDifficultyBand: getDifficultyBand(difficulty),
        recommendedMainXp: isStarter ? 1 : Math.max(2, Math.round(difficulty * 0.72)),
        recommendedTypeXp: isStarter ? 1 : Math.max(1, Math.round(difficulty * 0.65)),
        requiredMainXpLevel: prereqInfo.requiredMainXpLevel,
        requiredTypeXpLevel: prereqInfo.requiredTypeXpLevel,
        requiredParentQuality: prereqInfo.requiredParentQuality,
        maxQualityClass,
        exceptionalQualityClass,
        statCeilings,
        statProfile: profile,
        mechanicalNotes: p.mechanicalNotes,
        baseVolume: Number((baseVolume * (p.volumeMult ?? 1)).toFixed(2)),
        primaryStatLabel: typeMeta.primaryStatLabel,
        basePowerMin,
        basePowerMax,
        isStarter,
        researchCost: {
          effort,
          days,
          gold,
          xpPoints: getBlueprintResearchXpCost(p.tier, isStarter),
          prerequisiteName: parentBp ? parentBp.name : null,
        },
        setId: p.setId ?? null,
        unlockSource: prereqInfo.unlockSource,
      };

      createdForType.push(bp);
      result.push(bp);
    });
  }

  return result;
}
