export type NpcRole =
  | 'Customer / Adventurer'
  | 'Independent Merchant'
  | 'Miner'
  | 'Hunter'
  | 'Hired Employee'
  | 'Guild Envoy';

export type NpcGender = 'male' | 'female';
export type ModularGearStyle = 'peasant' | 'ranger';
export type WardrobeThemeId =
  | 'original'
  | 'nomad'
  | 'blacksmith'
  | 'miner'
  | 'merchant'
  | 'herbalist'
  | 'nightwatch'
  | 'vanguard'
  | 'shadow_scout'
  | 'crimson'
  | 'frost'
  | 'ranger_wild';

export interface WardrobeTheme {
  id: WardrobeThemeId;
  label: string;
  peasantBaseColor: string;
  rangerBaseColor: string;
}

export interface ModularNpcLoadout {
  gender: NpcGender;
  bodyStyle: ModularGearStyle;
  armsStyle: ModularGearStyle;
  legsStyle: ModularGearStyle;
  feetStyle: ModularGearStyle;
  hasHood: boolean;
  hasPauldrons: boolean;
  themeId: WardrobeThemeId;
  skinTintHex: string;
}

export interface NpcTraits {
  skinTone: string;
  faceShape: number; // 0..7 (8)
  eyeStyle: number; // 0..9 (10)
  eyeColor: string; // (6)
  browStyle: number; // 0..7 (8)
  noseStyle: number; // 0..7 (8)
  mouthStyle: number; // 0..9 (10)
  hairStyle: number; // 0..13 (14)
  hairColor: string; // (8)
  beardStyle: number; // 0..9 (10)
  scarOrMark: number; // 0..9 (10)
  outfitStyle: number; // 0..13 (14)
  outfitColor: string; // (8)
  cloakOrPauldron: number; // 0..9 (10)
  hatOrHelm: number; // 0..11 (12)
  propItem: number; // 0..7 (8)
  modular?: ModularNpcLoadout;
}

export interface GeneratedNpc {
  id: string;
  name: string;
  role: NpcRole;
  guildAffiliation: string;
  personalities: [string, string];
  relationshipScore: number; // -100 to 100
  relationshipTier: string;
  preferredGear: string;
  weightPreference: string;
  traits: NpcTraits;
  storyChapters: string[];
  negotiationAcceptChance: number;
  favoriteGift: string;
}

export const NPC_PART_CATALOG = {
  skinTones: [
    '#F5D0B5', '#E8B896', '#D49A73', '#B87A56', '#8D5534',
    '#6B3E26', '#4A2B1B', '#EBD5C8', '#C6A18E', '#9EB0A2',
  ], // 10
  faceShapes: [
    'Oval Balanced', 'Broad Square Jaw', 'Sharp Chiseled', 'Round Stout',
    'Gaunt Angular', 'Heavy Brow', 'High Cheekbone', 'Weathered Rectangular',
  ], // 8
  eyeStyles: [
    'Steady Focus', 'Sharp Narrow', 'Wide Curious', 'Hooded Veteran',
    'Piercing Hawk', 'Tired Miner', 'Warm Crescent', 'Scar-Squint',
    'Almond Keen', 'Fierce Slant',
  ], // 10
  eyebrows: [
    'Natural Arch', 'Thick Bushy', 'Sharp Angled', 'Raised Skeptic',
    'Furrowed Stern', 'Thin Aristocrat', 'Notched Scar', 'Wild Untamed',
  ], // 8
  noses: [
    'Straight Bridge', 'Crooked Brawler', 'Broad Flat', 'Aquiline Hook',
    'Button Snub', 'Long Aristocrat', 'Bulbous Ale-Nose', 'Sharp Narrow',
  ], // 8
  mouths: [
    'Calm Neutral', 'Slight Smirk', 'Warm Smile', 'Grim Line',
    'Bored Frown', 'Tooth Grin', 'Tight Calculating', 'Whistling Lip',
    'Battle Snarl', 'Gentle Parted',
  ], // 10
  hairStyles: [
    'Clean Shaved', 'Short Crop', 'Swept Back', 'Long Ranger Locks',
    'Braided Warrior', 'Messy Forge Mop', 'Topknot Bun', 'Side-Parted Merchant',
    'Wild Mane', 'Undercut Fade', 'Twin Braids', 'Scholarly Bob',
    'Receding Crown', 'Curly Ash-Tangle',
  ], // 14
  hairColors: [
    '#1F1B18', '#4A3222', '#7C4728', '#B87D3B',
    '#D4B475', '#8C2D22', '#64748B', '#E2E8F0',
  ], // 8
  beards: [
    'Clean Shaven', 'Heavy Stubble', 'Goatee Point', 'Full Lumberjack',
    'Forked Viking', 'Trimmed Merchant', 'Mutton Chops', 'Long Braided Beard',
    'Walrus Mustache', 'Imperial Soul-Patch',
  ], // 10
  scarsAndMarks: [
    'None', 'Cheek Slash Scar', 'Eye-Bridge Scar', 'Soot Smudge',
    'Arcane Cheek Rune', 'Monocle Brass Lens', 'Round Spectacles', 'Nose Bandage',
    'Forehead Ember Brand', 'War Paint Stripes',
  ], // 10
  outfits: [
    'Leather Smith Apron', 'Linen Merchant Tunic', 'Chainmail Hauberk', 'Garrison Breastplate',
    'Arcanum Runed Robe', 'Hunter Fur Jerkin', 'Miner Canvas Overall', 'Noble Velvet Doublet',
    'Shadow Brigandine', 'Vanguard Surcoat', 'Quilted Gambeson', 'Scholar Coat',
    'Soot-Stained Vest', 'Ceremonial Sash Tunic',
  ], // 14
  outfitColors: [
    '#334155', '#7C2D12', '#14532D', '#4C1D95',
    '#7F1D1D', '#78350F', '#1E293B', '#3F3F46',
  ], // 8
  cloaksAndPauldrons: [
    'None', 'Wolf-Fur Collar', 'Tattered Travel Cloak', 'Steel Shoulder Pauldrons',
    'Arcane Mantle', 'Merchant Fur Stole', 'Leather Bandolier', 'Royal Crimson Cape',
    'Scaled Wyvern Shawl', 'Asymmetric Spiked Guard',
  ], // 10
  hatsAndHelms: [
    'Bareheaded', 'Woolen Miner Cap', 'Candle Helmet', 'Rogue Cloth Hood',
    'Feathered Merchant Hat', 'Iron Kettle Helm', 'Arcanist Hood', 'Vanguard Barbute',
    'Leather Bandana', 'Brass Goggles Forehead', 'Fur Trapper Hat', 'Guild Circlet',
  ], // 12
  props: [
    'None', 'Sheathed Hilt', 'Lantern Handle', 'Ledger Scroll',
    'Pickaxe Head', 'Arcane Orb Glow', 'Smith Hammer Handle', 'Hunting Quiver',
  ], // 8
};

export const TOTAL_NPC_MODULAR_PARTS =
  NPC_PART_CATALOG.skinTones.length +
  NPC_PART_CATALOG.faceShapes.length +
  NPC_PART_CATALOG.eyeStyles.length +
  NPC_PART_CATALOG.eyebrows.length +
  NPC_PART_CATALOG.noses.length +
  NPC_PART_CATALOG.mouths.length +
  NPC_PART_CATALOG.hairStyles.length +
  NPC_PART_CATALOG.hairColors.length +
  NPC_PART_CATALOG.beards.length +
  NPC_PART_CATALOG.scarsAndMarks.length +
  NPC_PART_CATALOG.outfits.length +
  NPC_PART_CATALOG.outfitColors.length +
  NPC_PART_CATALOG.cloaksAndPauldrons.length +
  NPC_PART_CATALOG.hatsAndHelms.length +
  NPC_PART_CATALOG.props.length;

const FIRST_NAMES = [
  'Alden', 'Bram', 'Caelum', 'Daria', 'Elowen', 'Fendrel', 'Garrick', 'Helena',
  'Ivor', 'Jora', 'Kael', 'Lyra', 'Marek', 'Nadia', 'Orin', 'Petra',
  'Quentin', 'Rowan', 'Soren', 'Talia', 'Ulric', 'Vespera', 'Wren', 'Ysolda',
];

const LAST_NAMES = [
  'Ashford', 'Blackwood', 'Coppervein', 'Drakemoor', 'Emberfall', 'Frosthelm',
  'Grimshaw', 'Hawthorne', 'Ironfoot', 'Kestrel', 'Locke', 'Marrow',
  'Nightwind', 'Oakhaven', 'Pyre', 'Redmane', 'Stonebridge', 'Thorn', 'Vance',
];

const PERSONALITIES = [
  'Honorable', 'Frugal', 'Perfectionist', 'Hot-Tempered', 'Loyal',
  'Curious', 'Suspicious', 'Generous', 'Superstitious', 'Ambitious',
];

const ROLES: NpcRole[] = [
  'Customer / Adventurer',
  'Independent Merchant',
  'Miner',
  'Hunter',
  'Hired Employee',
  'Guild Envoy',
];

const GUILD_LIST = [
  'The Iron Vanguard',
  'Crimson Arcanum',
  'The Gilded Cartel',
  'Crown Garrison',
  'The Shadow Syndicate',
  'Unaffiliated Freelancer',
];

export function getRelationshipTierLabel(score: number): string {
  if (score >= 75) return 'Devoted';
  if (score >= 45) return 'Trusted';
  if (score >= 15) return 'Friendly';
  if (score >= -15) return 'Acquainted';
  if (score >= -50) return 'Wary';
  return 'Hostile';
}

export const WARDROBE_THEMES: Record<WardrobeThemeId, WardrobeTheme> = {
  original: {
    id: 'original',
    label: 'Townsfolk Standard',
    peasantBaseColor: 'T_Peasant_BaseColor.png',
    rangerBaseColor: 'T_Ranger_BaseColor.png',
  },
  nomad: {
    id: 'nomad',
    label: 'Amber Nomad',
    peasantBaseColor: 'T_Peasant_2_BaseColor.png',
    rangerBaseColor: 'T_Ranger_3_BaseColor.png',
  },
  blacksmith: {
    id: 'blacksmith',
    label: 'Forge Blacksmith',
    peasantBaseColor: 'T_Peasant_3_BaseColor.png',
    rangerBaseColor: 'T_Ranger_2_BaseColor.png',
  },
  miner: {
    id: 'miner',
    label: 'Deepseam Miner',
    peasantBaseColor: 'T_Peasant_4_BaseColor.png',
    rangerBaseColor: 'T_Ranger_7_BaseColor.png',
  },
  merchant: {
    id: 'merchant',
    label: 'Gilded Merchant',
    peasantBaseColor: 'T_Peasant_5_BaseColor.png',
    rangerBaseColor: 'T_Ranger_4_BaseColor.png',
  },
  herbalist: {
    id: 'herbalist',
    label: 'Sylvan Herbalist',
    peasantBaseColor: 'T_Peasant_6_BaseColor.png',
    rangerBaseColor: 'T_Ranger_BaseColor.png',
  },
  nightwatch: {
    id: 'nightwatch',
    label: 'Citadel Nightwatch',
    peasantBaseColor: 'T_Peasant_7_BaseColor.png',
    rangerBaseColor: 'T_Ranger_5_BaseColor.png',
  },
  vanguard: {
    id: 'vanguard',
    label: 'Crimson Vanguard',
    peasantBaseColor: 'T_Peasant_3_BaseColor.png',
    rangerBaseColor: 'T_Ranger_4_BaseColor.png',
  },
  shadow_scout: {
    id: 'shadow_scout',
    label: 'Shadow Scout',
    peasantBaseColor: 'T_Peasant_7_BaseColor.png',
    rangerBaseColor: 'T_Ranger_2_BaseColor.png',
  },
  crimson: {
    id: 'crimson',
    label: 'Guild Crimson',
    peasantBaseColor: 'T_Peasant_5_BaseColor.png',
    rangerBaseColor: 'T_Ranger_4_BaseColor.png',
  },
  frost: {
    id: 'frost',
    label: 'Frost Warden',
    peasantBaseColor: 'T_Peasant_6_BaseColor.png',
    rangerBaseColor: 'T_Ranger_5_BaseColor.png',
  },
  ranger_wild: {
    id: 'ranger_wild',
    label: 'Highland Outrider',
    peasantBaseColor: 'T_Peasant_2_BaseColor.png',
    rangerBaseColor: 'T_Ranger_6_BaseColor.png',
  },
};

export const MODULAR_SKIN_TINTS = [
  '#FFFFFF',
  '#F3D6C0',
  '#DFB392',
  '#B98360',
  '#8A583B',
] as const;

const MODULAR_BASE_URL = '/assets/Modular_Parts/';

export interface ModularAssetPaths {
  bodyUrl: string;
  armsUrl: string;
  legsUrl: string;
  feetUrl: string;
  hoodUrl: string | null;
  pauldronUrl: string | null;
  peasantBaseColorUrl: string;
  rangerBaseColorUrl: string;
}

export function getModularAssetPaths(loadout: ModularNpcLoadout): ModularAssetPaths {
  const g = loadout.gender === 'female' ? 'Female' : 'Male';
  const bodySet = loadout.bodyStyle === 'ranger' ? 'Ranger' : 'Peasant';
  const armsSet = loadout.armsStyle === 'ranger' ? 'Ranger' : 'Peasant';
  const legsSet = loadout.legsStyle === 'ranger' ? 'Ranger' : 'Peasant';
  const feetSet = loadout.feetStyle === 'ranger' ? 'Ranger' : 'Peasant';

  const feetFile =
    loadout.gender === 'male' && feetSet === 'Ranger'
      ? 'Male_Ranger_Feet_Boots.gltf'
      : `${g}_${feetSet}_Feet.gltf`;

  const pauldronFile =
    loadout.gender === 'female'
      ? 'Female_Ranger_Acc_Pauldrons.gltf'
      : 'Male_Ranger_Acc_Pauldron.gltf';

  const hoodFile = `${g}_Ranger_Head_Hood.gltf`;
  const theme = WARDROBE_THEMES[loadout.themeId] ?? WARDROBE_THEMES.original;

  return {
    bodyUrl: `${MODULAR_BASE_URL}${g}_${bodySet}_Body.gltf`,
    armsUrl: `${MODULAR_BASE_URL}${g}_${armsSet}_Arms.gltf`,
    legsUrl: `${MODULAR_BASE_URL}${g}_${legsSet}_Legs.gltf`,
    feetUrl: `${MODULAR_BASE_URL}${feetFile}`,
    hoodUrl: loadout.hasHood ? `${MODULAR_BASE_URL}${hoodFile}` : null,
    pauldronUrl: loadout.hasPauldrons ? `${MODULAR_BASE_URL}${pauldronFile}` : null,
    peasantBaseColorUrl: `${MODULAR_BASE_URL}${theme.peasantBaseColor}`,
    rangerBaseColorUrl: `${MODULAR_BASE_URL}${theme.rangerBaseColor}`,
  };
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function mapSkinToneToGlTfTint(skinTone: string): string {
  const clean = skinTone.replace('#', '');
  const n = parseInt(clean.slice(0, 6), 16);
  if (!Number.isFinite(n)) return '#F3D6C0';
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (lum >= 0.78) return '#FFFFFF';
  if (lum >= 0.65) return '#F3D6C0';
  if (lum >= 0.5) return '#DFB392';
  if (lum >= 0.35) return '#B98360';
  return '#8A583B';
}

export function generateModularLoadout(role: NpcRole, skinTone?: string): ModularNpcLoadout {
  const gender: NpcGender = Math.random() < 0.5 ? 'male' : 'female';
  const skinTintHex = skinTone ? mapSkinToneToGlTfTint(skinTone) : pick(MODULAR_SKIN_TINTS);

  const rollGear = (rangerBias: number): ModularGearStyle =>
    Math.random() < rangerBias ? 'ranger' : 'peasant';

  switch (role) {
    case 'Hunter':
      return {
        gender,
        bodyStyle: rollGear(0.8),
        armsStyle: rollGear(0.78),
        legsStyle: rollGear(0.75),
        feetStyle: rollGear(0.82),
        hasHood: Math.random() < 0.65,
        hasPauldrons: Math.random() < 0.45,
        themeId: pick(['shadow_scout', 'herbalist', 'ranger_wild', 'nightwatch', 'original']),
        skinTintHex,
      };
    case 'Guild Envoy':
      return {
        gender,
        bodyStyle: rollGear(0.82),
        armsStyle: rollGear(0.75),
        legsStyle: rollGear(0.8),
        feetStyle: rollGear(0.88),
        hasHood: Math.random() < 0.45,
        hasPauldrons: Math.random() < 0.78,
        themeId: pick(['vanguard', 'crimson', 'frost', 'nightwatch']),
        skinTintHex,
      };
    case 'Independent Merchant':
      return {
        gender,
        bodyStyle: rollGear(0.25),
        armsStyle: rollGear(0.3),
        legsStyle: rollGear(0.3),
        feetStyle: rollGear(0.45),
        hasHood: Math.random() < 0.2,
        hasPauldrons: Math.random() < 0.15,
        themeId: pick(['merchant', 'crimson', 'nomad', 'original']),
        skinTintHex,
      };
    case 'Miner':
      return {
        gender,
        bodyStyle: rollGear(0.32),
        armsStyle: rollGear(0.28),
        legsStyle: rollGear(0.4),
        feetStyle: rollGear(0.65),
        hasHood: Math.random() < 0.25,
        hasPauldrons: Math.random() < 0.22,
        themeId: pick(['miner', 'blacksmith', 'original', 'nomad']),
        skinTintHex,
      };
    case 'Hired Employee':
      return {
        gender,
        bodyStyle: rollGear(0.35),
        armsStyle: rollGear(0.3),
        legsStyle: rollGear(0.38),
        feetStyle: rollGear(0.6),
        hasHood: Math.random() < 0.16,
        hasPauldrons: Math.random() < 0.28,
        themeId: pick(['blacksmith', 'miner', 'original', 'vanguard']),
        skinTintHex,
      };
    case 'Customer / Adventurer':
    default:
      return {
        gender,
        bodyStyle: rollGear(0.55),
        armsStyle: rollGear(0.52),
        legsStyle: rollGear(0.55),
        feetStyle: rollGear(0.62),
        hasHood: Math.random() < 0.36,
        hasPauldrons: Math.random() < 0.44,
        themeId: pick([
          'original',
          'nomad',
          'vanguard',
          'frost',
          'crimson',
          'ranger_wild',
          'herbalist',
        ]),
        skinTintHex,
      };
  }
}

export function resolveModularLoadout(traits: NpcTraits, role?: NpcRole): ModularNpcLoadout {
  if (traits.modular) return traits.modular;

  // Deterministic derivation from legacy NpcTraits for saved/static NPCs
  const seed =
    traits.faceShape * 31 +
    traits.hairStyle * 17 +
    traits.outfitStyle * 13 +
    traits.cloakOrPauldron * 7 +
    traits.hatOrHelm * 5 +
    traits.beardStyle * 3;

  const hasHeavyBeard = traits.beardStyle >= 2;
  const gender: NpcGender = hasHeavyBeard ? 'male' : seed % 2 === 0 ? 'male' : 'female';
  const rangerOutfit =
    traits.outfitStyle === 2 ||
    traits.outfitStyle === 3 ||
    traits.outfitStyle === 5 ||
    traits.outfitStyle === 8 ||
    traits.outfitStyle === 9;

  const themeCycle: WardrobeThemeId[] =
    role === 'Independent Merchant'
      ? ['merchant', 'crimson', 'nomad']
      : role === 'Miner'
      ? ['miner', 'blacksmith', 'original']
      : role === 'Hunter'
      ? ['shadow_scout', 'herbalist', 'ranger_wild']
      : role === 'Guild Envoy'
      ? ['vanguard', 'crimson', 'frost']
      : [
          'original',
          'nomad',
          'blacksmith',
          'miner',
          'merchant',
          'herbalist',
          'nightwatch',
          'vanguard',
          'shadow_scout',
          'frost',
        ];

  return {
    gender,
    bodyStyle: rangerOutfit || traits.outfitStyle % 2 === 1 ? 'ranger' : 'peasant',
    armsStyle: traits.outfitStyle % 3 === 0 ? 'peasant' : 'ranger',
    legsStyle: rangerOutfit || traits.cloakOrPauldron > 0 ? 'ranger' : 'peasant',
    feetStyle: traits.outfitStyle % 4 === 0 ? 'peasant' : 'ranger',
    hasHood: traits.hatOrHelm === 3 || traits.hatOrHelm === 6 || traits.hatOrHelm === 5 || traits.hatOrHelm === 7,
    hasPauldrons: traits.cloakOrPauldron === 3 || traits.cloakOrPauldron === 4 || traits.cloakOrPauldron === 9,
    themeId: themeCycle[Math.abs(seed) % themeCycle.length],
    skinTintHex: mapSkinToneToGlTfTint(traits.skinTone),
  };
}

export function generateRandomNpc(forcedRole?: NpcRole): GeneratedNpc {
  const role = forcedRole ?? pick(ROLES);
  const name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
  const p1 = pick(PERSONALITIES);
  let p2 = pick(PERSONALITIES);
  while (p2 === p1) p2 = pick(PERSONALITIES);

  const relationshipScore = Math.floor(Math.random() * 140) - 45; // -45 to +95
  const relationshipTier = getRelationshipTierLabel(relationshipScore);

  const roleConfig: Record<
    NpcRole,
    { gear: string; weight: string; gift: string; stories: string[] }
  > = {
    'Customer / Adventurer': {
      gear: 'Spears, Longswords, Chestplates & Shields',
      weight: 'Balanced to Medium (2.0 – 5.0 kg)',
      gift: 'Superior Whetstone Oil',
      stories: [
        'Chapter 1: Arrived as a bruised caravan guard needing a cheap Shortsword.',
        'Chapter 2: Survived a Frostpeak ambush thanks to your Rare-tier temper; swore to bring guildmates.',
        'Chapter 3: Now hunts Cinder Rifts—seeking an Epic+ Set piece worthy of an Auction.',
      ],
    },
    'Independent Merchant': {
      gear: 'Rings, Amulets, Light Cloaks & Bulk Alloy Ingots',
      weight: 'Ultra-Light (< 1.5 kg)',
      gift: 'Spiced Caravan Tea & Market Ledger',
      stories: [
        'Chapter 1: Sold you slightly Impure Bog Iron during your first winter.',
        'Chapter 2: Impressed by your punctual payments and zero-flaw bulk deliveries.',
        'Chapter 3: Now leaks Market Surges 1 day early and lowers credit margins.',
      ],
    },
    Miner: {
      gear: 'War Hammers, Helmets, Greaves & Heavy Boots',
      weight: 'Sturdy High-Poise (4.0+ kg)',
      gift: 'Reinforced Pit-Lantern & Warm Stew',
      stories: [
        'Chapter 1: Narrowly escaped a Deep-Seam collapse when their old pick snapped.',
        'Chapter 2: Equipped with your custom-forged Helmet; hauled back Pure Frostsilver.',
        'Chapter 3: Trusts you first whenever they strike a Radiant or Primordial crystal pocket.',
      ],
    },
    Hunter: {
      gear: 'Bows, Crossbows, Spears, Daggers & Wyvern Leather',
      weight: 'Featherlight Agility (< 2.4 kg)',
      gift: 'Basilisk Antivenom & Fletching Wax',
      stories: [
        'Chapter 1: Lost a partner to a Magma Drake because their bow limbs warped.',
        'Chapter 2: Returned triumphant with an intact Cinder Heart using your Whisperwillow Spear.',
        'Chapter 3: Refuses rival brokers—brings prime Monster Cores straight to your Vault.',
      ],
    },
    'Hired Employee': {
      gear: 'Forged Smith Hammers, Gauntlets & Heat-Ward Aprons',
      weight: 'Balanced Workshop (1.8 – 3.0 kg)',
      gift: 'Custom-Engraved Forge Hammer & Paid Rest Day',
      stories: [
        'Chapter 1: Joined as a nervous apprentice burning charcoal on basic daggers.',
        'Chapter 2: Leveled Spear & Orb Type XP under your workshop mentorship.',
        'Chapter 3: Masterwork assistant capable of refining Pure ores and guarding payroll lean days.',
      ],
    },
    'Guild Envoy': {
      gear: 'Complete Sets, Mysterious Orbs, Ceremonial Longswords',
      weight: 'Calibrated to Guild Doctrine',
      gift: 'Signed Supply Charter & Gold Seal',
      stories: [
        'Chapter 1: Inspected your shop with skeptical eyes and strict quality quotas.',
        'Chapter 2: Witnessed an Epic+ Auction triumph; elevated your shop to Accredited Forge.',
        'Chapter 3: Negotiates exclusive multi-week War Calibration pacts and secret blueprints.',
      ],
    },
  };

  const cfg = roleConfig[role];
  const baseNeg = 42 + relationshipScore * 0.45 + (p1 === 'Generous' ? 12 : p1 === 'Frugal' ? -14 : 0);
  const skinTone = pick(NPC_PART_CATALOG.skinTones);

  return {
    id: `npc_${Math.random().toString(36).slice(2, 9)}`,
    name,
    role,
    guildAffiliation:
      role === 'Guild Envoy' ? pick(GUILD_LIST.slice(0, 5)) : pick(GUILD_LIST),
    personalities: [p1, p2],
    relationshipScore,
    relationshipTier,
    preferredGear: cfg.gear,
    weightPreference: cfg.weight,
    favoriteGift: cfg.gift,
    storyChapters: cfg.stories,
    negotiationAcceptChance: Math.max(8, Math.min(96, Math.round(baseNeg))),
    traits: {
      skinTone,
      faceShape: Math.floor(Math.random() * NPC_PART_CATALOG.faceShapes.length),
      eyeStyle: Math.floor(Math.random() * NPC_PART_CATALOG.eyeStyles.length),
      eyeColor: pick(['#3B82F6', '#10B981', '#92400E', '#64748B', '#F59E0B', '#A855F7']),
      browStyle: Math.floor(Math.random() * NPC_PART_CATALOG.eyebrows.length),
      noseStyle: Math.floor(Math.random() * NPC_PART_CATALOG.noses.length),
      mouthStyle: Math.floor(Math.random() * NPC_PART_CATALOG.mouths.length),
      hairStyle: Math.floor(Math.random() * NPC_PART_CATALOG.hairStyles.length),
      hairColor: pick(NPC_PART_CATALOG.hairColors),
      beardStyle: Math.floor(Math.random() * NPC_PART_CATALOG.beards.length),
      scarOrMark: Math.floor(Math.random() * NPC_PART_CATALOG.scarsAndMarks.length),
      outfitStyle: Math.floor(Math.random() * NPC_PART_CATALOG.outfits.length),
      outfitColor: pick(NPC_PART_CATALOG.outfitColors),
      cloakOrPauldron: Math.floor(Math.random() * NPC_PART_CATALOG.cloaksAndPauldrons.length),
      hatOrHelm:
        role === 'Miner'
          ? pick([1, 2, 9])
          : role === 'Hunter'
          ? pick([0, 3, 10])
          : Math.floor(Math.random() * NPC_PART_CATALOG.hatsAndHelms.length),
      propItem: Math.floor(Math.random() * NPC_PART_CATALOG.props.length),
      modular: generateModularLoadout(role, skinTone),
    },
  };
}

export const TOWN_NPC_ROLES: NpcRole[] = [
  'Customer / Adventurer',
  'Independent Merchant',
  'Miner',
  'Hunter',
  'Guild Envoy',
  'Customer / Adventurer',
  'Hired Employee',
  'Guild Envoy',
];

export function createDefaultTownNpcs(): GeneratedNpc[] {
  return TOWN_NPC_ROLES.map((role) => generateRandomNpc(role));
}
