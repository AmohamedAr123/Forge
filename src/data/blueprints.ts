import type {
  Blueprint,
  BlueprintTier,
  EquipmentTypeId,
  EquipmentTypeMeta,
} from '../types/wiki';

export const EQUIPMENT_TYPES: EquipmentTypeMeta[] = [
  {
    id: 'daggers',
    name: 'Daggers',
    group: 'Bladed Weapons',
    summary: 'Ultra-light thrust and parry blades built for speed, critical openings, and minimal stamina cost.',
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
    summary: 'Versatile knightly blades capable of crisp thrusts, sweeping cuts, and steady crossguard parries.',
    weightBehavior: 'Medium (1.5 – 3.8 kg)',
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
    summary: 'Forward-weighted chopping blades engineered to hook shields and splinter heavy armor.',
    weightBehavior: 'Medium-Heavy (2.0 – 5.8 kg)',
    preferredBy: ['Berserkers', 'Hunters', 'Raiders'],
    primaryStatLabel: 'Attack',
  },
  {
    id: 'warhammers',
    name: 'War Hammers & Mauls',
    group: 'Impact & Polearms',
    summary: 'Armor-crushing battle hammers and flanged mauls that convert physical weight into bone-rattling stun.',
    weightBehavior: 'Heavy (2.8 – 8.2 kg)',
    preferredBy: ['Iron Vanguard', 'Paladins', 'Siege Breakers'],
    primaryStatLabel: 'Attack',
  },
  {
    id: 'spears',
    name: 'Spears & Polearms',
    group: 'Impact & Polearms',
    summary: 'Long-reach spears, halberds, glaives, and pikes blending metal heads with hardwood or arcane shafts.',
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
    summary: 'Mechanical lever and windlass arbalests packing immense bolt penetration at the cost of higher weight.',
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
    summary: 'Intricate crystal spheres and caged monster-core focuses amplifying elemental triggers and mana flow.',
    weightBehavior: 'Featherweight (0.3 – 1.5 kg)',
    preferredBy: ['Crimson Arcanum', 'Archmages', 'Auction Collectors'],
    primaryStatLabel: 'Arcane Power',
  },
  {
    id: 'shields',
    name: 'Shields & Bucklers',
    group: 'Defense & Armor',
    summary: 'From nimble dueling bucklers to towering fortress bulwarks built to absorb elemental & physical blows.',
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
    summary: 'Complex multi-slot cuirasses and scale hauberks requiring high-volume ingots and careful heat balance.',
    weightBehavior: 'Heavy (5.0 – 16.5 kg)',
    preferredBy: ['Iron Vanguard', 'Crown Garrison', 'Paladins'],
    primaryStatLabel: 'Defense',
  },
  {
    id: 'light_armor',
    name: 'Light Armor & Robes',
    group: 'Defense & Armor',
    summary: 'Tailored hide jerkins, wyvern-scale coats, and astral-silk vestments keeping weight low for agility.',
    weightBehavior: 'Light (1.2 – 4.0 kg)',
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
    id: 'jewelry',
    name: 'Rings & Amulets',
    group: 'Trinkets & Forge Tools',
    summary: 'High-difficulty fine settings combining precious metals, gemstones, and cores with minimal weight.',
    weightBehavior: 'Negligible (0.05 – 0.35 kg)',
    preferredBy: ['Merchants', 'Auction Collectors', 'Arcanists'],
    primaryStatLabel: 'Arcane Power',
  },
  {
    id: 'forge_hammers',
    name: 'Forge Hammers & Tools',
    group: 'Trinkets & Forge Tools',
    summary: 'Essential workshop hammers, tongs, and chisels forged for yourself and your hired Blacksmiths.',
    weightBehavior: 'Balanced Workshop (1.4 – 4.4 kg)',
    preferredBy: ['Player Blacksmith', 'Blacksmith Employees'],
    primaryStatLabel: 'Forge Precision',
  },
  {
    id: 'pickaxes',
    name: 'Mining Pickaxes',
    group: 'Trinkets & Forge Tools',
    summary: 'Reinforced excavation picks forged for hired Miners to crack deep ore veins, raise haul yield, and unearth rare crystals.',
    weightBehavior: 'Forward-Weighted (1.8 – 4.8 kg)',
    preferredBy: ['Hired Miners', 'Quarry Expeditions'],
    primaryStatLabel: 'Mining Power',
  },
];

interface TypeBlueprintConfig {
  typeId: EquipmentTypeId;
  starterName?: string;
  silhouettes: string[];
  prefixes: string[];
  baseVolume: number;
  basePower: number;
  setIdPool: string[];
}

const TYPE_CONFIGS: TypeBlueprintConfig[] = [
  {
    typeId: 'daggers',
    starterName: 'Crude Iron Dagger',
    silhouettes: ['Dirk', 'Stiletto', 'Kris', 'Kukri', 'Misericorde', 'Shadowfang', 'Rondel', 'Parrying Dagger', 'Skinning Knife'],
    prefixes: ['Apprentice', 'Gutter', 'Viper', 'Nightwatch', 'Silent', 'Crimson', 'Gale', 'Hollow', 'Frost-Tip', 'Merciless', 'Phantom', 'Abyssal'],
    baseVolume: 1.1,
    basePower: 14,
    setIdPool: ['set_shadowstalker'],
  },
  {
    typeId: 'shortswords',
    starterName: 'Simple Shortsword',
    silhouettes: ['Gladius', 'Cinquedea', 'Katzbalger', 'Cutlass', 'Wakizashi', 'Jian', 'Baselard', 'Leafblade', 'Scramasax'],
    prefixes: ['Militia', 'Caravan', 'Watchman', 'Copper-Hilted', 'Swift', 'Duellist', 'Stalwart', 'Searing', 'Silvered', 'Vanguard', 'Moonlit', 'Sovereign'],
    baseVolume: 1.8,
    basePower: 22,
    setIdPool: [],
  },
  {
    typeId: 'longswords',
    silhouettes: ['Arming Sword', 'Bastard Sword', 'Estoc', 'Talwar', 'Knightly Blade', 'Sabre', 'Flamberge', 'Side-Sword', 'Broadblade'],
    prefixes: ['Garrison', 'Squire', 'Tempered', 'Oathkeeper', 'Frost-Bite', 'Cinder-Edge', 'Crown', 'Banneret', 'Runic', 'Valor', 'Celestial', 'Eternal'],
    baseVolume: 2.5,
    basePower: 32,
    setIdPool: ['set_frostbite'],
  },
  {
    typeId: 'greatswords',
    silhouettes: ['Claymore', 'Zweihander', 'Odachi', 'Executioner', 'Montante', 'Colossal Blade', 'Cleaver-Sword', 'Greatsabre'],
    prefixes: ['Heavy', 'Frontier', 'Siege', 'Titan', 'Rift-Cleaver', 'Obsidian', 'Ash-Fall', 'Doom', 'Drake-Slayer', 'Abyss-Reaver', 'Sovereign', 'Cataclysm'],
    baseVolume: 4.8,
    basePower: 52,
    setIdPool: ['set_abyss_reaver'],
  },
  {
    typeId: 'axes',
    silhouettes: ['Hatchet', 'Bearded Axe', 'Battleaxe', 'Cleaver', 'Francisca', 'Labrys', 'Crescent Axe', 'Execution Axe', 'Tomahawk'],
    prefixes: ['Woodcutter', 'Raider', 'Skull-Split', 'Blood-Edge', 'Timberwolf', 'Crag', 'Molten', 'Rending', 'Berserker', 'Abyssal', 'Warchief', 'World-Hew'],
    baseVolume: 3.4,
    basePower: 40,
    setIdPool: ['set_abyss_reaver'],
  },
  {
    typeId: 'warhammers',
    silhouettes: ['Mace', 'Flanged Maul', 'Bec de Corbin', 'Morningstar', 'Greatmaul', 'Sledge-Pike', 'Crusher', 'Anvil-Maul'],
    prefixes: ['Quarry', 'Ironbound', 'Shatter', 'Vanguard', 'Thunder', 'Seismic', 'Bone-Breaker', 'Titan', 'Golem-Bane', 'Cathedral', 'Star-Fall', 'Judgment'],
    baseVolume: 4.9,
    basePower: 48,
    setIdPool: [],
  },
  {
    typeId: 'spears',
    silhouettes: ['Short Spear', 'Boar Spear', 'Partisan', 'Halberd', 'Glaive', 'Pike', 'Trident', 'Naginata', 'War-Lance'],
    prefixes: ['Hunter', 'Ash-Shafted', 'Phalanx', 'Ashwarden', 'Dragoon', 'Valkyrie', 'Storm-Tip', 'Wyvern-Lancer', 'Void-Reach', 'Imperial', 'Sky-Piercer', 'Abyssal'],
    baseVolume: 3.0,
    basePower: 36,
    setIdPool: ['set_ashwarden'],
  },
  {
    typeId: 'bows',
    silhouettes: ['Shortbow', 'Longbow', 'Recurve Bow', 'Horsebow', 'Composite Warbow', 'Greatbow', 'Hunter Bow', 'Sinew-Arc'],
    prefixes: ['Forest', 'Stalker', 'Willow', 'Shadow-String', 'Gale', 'Falcon', 'Bloodoak', 'Storm-Draw', 'Moon-Arc', 'Phantom', 'Star-Sinew', 'Astral'],
    baseVolume: 1.4,
    basePower: 30,
    setIdPool: ['set_shadowstalker'],
  },
  {
    typeId: 'crossbows',
    silhouettes: ['Light Arbalest', 'Repeating Crossbow', 'Siege Crossbow', 'Hand-Bolt', 'Cranequin Bow', 'Scorpion Launcher'],
    prefixes: ['Watchtower', 'Mercenary', 'Piercer', 'Steel-Lathed', 'Silent-Trigger', 'Armor-Bane', 'Drake-Bolt', 'Clockwork', 'Phantom', 'Sovereign', 'Astral'],
    baseVolume: 3.3,
    basePower: 42,
    setIdPool: [],
  },
  {
    typeId: 'staves',
    silhouettes: ['Apprentice Rod', 'Quarterstaff', 'Battlestaff', 'Wand', 'Runestaff', 'Scepter', 'Crook', 'Conduit Staff'],
    prefixes: ['Oak', 'Scholar', 'Ember-Tipped', 'Rime-Core', 'Arcanum', 'Tempest', 'Astral', 'Blood-Channel', 'Grand', 'Archmage', 'Void-Spire', 'Primordial'],
    baseVolume: 1.6,
    basePower: 34,
    setIdPool: ['set_arcanist'],
  },
  {
    typeId: 'orbs',
    silhouettes: ['Glass Sphere', 'Caged Core', 'Astrolabe Orb', 'Prism Globe', 'Resonance Nucleus', 'Planar Orb', 'Crown Focus', 'Void Sphere'],
    prefixes: ['Faint', 'Apprentice', 'Sapphire', 'Ember-Heart', 'Arcanum', 'Astral', 'Sovereign', 'Storm-Eye', 'Sanguine', 'Planar', 'Abyssal', 'Mysterious'],
    baseVolume: 0.7,
    basePower: 38,
    setIdPool: ['set_arcanist'],
  },
  {
    typeId: 'shields',
    starterName: 'Wooden Buckler',
    silhouettes: ['Buckler', 'Heater Shield', 'Kite Shield', 'Round Shield', 'Tower Shield', 'Pavise', 'Lantern Shield', 'Bastion Bulwark'],
    prefixes: ['Oak', 'Militia', 'Ashwarden', 'Frostbite', 'Iron-Rimmed', 'Vanguard', 'Crown', 'Drake-Scale', 'Adamant', 'Aegis', 'Star-Ward', 'Unbreakable'],
    baseVolume: 4.1,
    basePower: 36,
    setIdPool: ['set_ashwarden', 'set_frostbite'],
  },
  {
    typeId: 'helmets',
    silhouettes: ['Skullcap', 'Kettle Helm', 'Barbute', 'Sallet', 'Greathelm', 'Bascinet', 'Armet', 'War Crown', 'Hooded Mask'],
    prefixes: ['Miner', 'Iron', 'Ashwarden', 'Garrison', 'Drake', 'Abyssal', 'Horned', 'Visored', 'Paladin', 'Sovereign', 'Astral', 'Immortal'],
    baseVolume: 2.2,
    basePower: 26,
    setIdPool: ['set_ashwarden', 'set_abyss_reaver'],
  },
  {
    typeId: 'chestplates',
    silhouettes: ['Breastplate', 'Brigandine', 'Scale Hauberk', 'Gothic Cuirass', 'Jousting Plate', 'Lamellar Coat', 'Full Harness', 'Titan Carapace'],
    prefixes: ['Militia', 'Riveted', 'Ashwarden', 'Crown', 'Vanguard', 'Drake-Plate', 'Mithril-Weave', 'Adamant', 'Abyssal', 'Imperial', 'Celestial', 'Sovereign'],
    baseVolume: 7.5,
    basePower: 58,
    setIdPool: ['set_ashwarden', 'set_abyss_reaver'],
  },
  {
    typeId: 'light_armor',
    silhouettes: ['Leather Jerkin', 'Gambeson', 'Ranger Coat', 'Scale Vest', 'Scholar Robe', 'Battle Mantle', 'Assassin Shroud', 'Astral Vestment'],
    prefixes: ['Tanned', 'Sootwood', 'Hunter', 'Shadowstalker', 'Arcanum', 'Basilisk', 'Wyvern', 'Whisper', 'Night-Veil', 'Astral', 'Phantom', 'Sovereign'],
    baseVolume: 2.1,
    basePower: 28,
    setIdPool: ['set_shadowstalker', 'set_arcanist'],
  },
  {
    typeId: 'gauntlets',
    silhouettes: ['Leather Grips', 'Half-Gauntlets', 'Bracers', 'Vambraces', 'Plate Gauntlets', 'Articulated Claws', 'Smithing Mitts', 'Runic Cuffs'],
    prefixes: ['Workman', 'Rivet', 'Frostbite', 'Artificer', 'Vanguard', 'Duellist', 'Cinder', 'Crushing', 'Mithril', 'Imperial', 'Titan', 'Sovereign'],
    baseVolume: 1.5,
    basePower: 20,
    setIdPool: ['set_frostbite', 'set_master_smith'],
  },
  {
    typeId: 'greaves',
    silhouettes: ['Work Boots', 'Shin Guards', 'Brigandine Boots', 'Sabaton Greaves', 'Plate Cuisses', 'Stalker Striders', 'Heavy Treads'],
    prefixes: ['Quarry', 'Marching', 'Frostbite', 'Garrison', 'Swift', 'Abyssal', 'Iron-Shod', 'Wyvern', 'Titan', 'Sovereign', 'Astral', 'Eternal'],
    baseVolume: 2.4,
    basePower: 24,
    setIdPool: ['set_frostbite', 'set_abyss_reaver'],
  },
  {
    typeId: 'cloaks',
    silhouettes: ['Travel Cloak', 'Pelt Mantle', 'Capelet', 'Ranger Shroud', 'Scale Drape', 'Banner Cape', 'Aether Mantle'],
    prefixes: ['Woolen', 'Direwolf', 'Shadowstalker', 'Ash-Proof', 'Frost-Lined', 'Gilded', 'Wyvern', 'Phantom', 'Arcanum', 'Royal', 'Astral', 'Eclipse'],
    baseVolume: 1.2,
    basePower: 18,
    setIdPool: ['set_shadowstalker'],
  },
  {
    typeId: 'jewelry',
    silhouettes: ['Band Ring', 'Signet Ring', 'Loop Pendant', 'Chain Amulet', 'Rune Medallion', 'Core Brooch', 'Crown Circlet', 'Relic Talisman'],
    prefixes: ['Copper', 'Merchant', 'Bloodstone', 'Sapphire', 'Arcanum', 'Artificer', 'Guild', 'Sunstone', 'Sovereign', 'Astral', 'Void', 'Mysterious'],
    baseVolume: 0.16,
    basePower: 22,
    setIdPool: ['set_arcanist', 'set_master_smith'],
  },
  {
    typeId: 'forge_hammers',
    starterName: 'Apprentice Smith Hammer',
    silhouettes: ['Cross-Peen Hammer', 'Rounding Hammer', 'Ball-Peen Hammer', 'Sledge Planisher', 'Fuller Hammer', 'Runic Anvil-Maul', 'Precision Chisel-Hammer'],
    prefixes: ['Apprentice', 'Journeyman', 'Balanced', 'Artificer', 'Ember-Tempered', 'Frost-Quenched', 'Mithril-Head', 'Titan-Core', 'Masterwork', 'Guild-Seal', 'Star-Iron', 'Grand'],
    baseVolume: 2.2,
    basePower: 18,
    setIdPool: ['set_master_smith'],
  },
  {
    typeId: 'pickaxes',
    starterName: 'Crude Iron Pickaxe',
    silhouettes: ['Miner Pick', 'Quarry Mattock', 'Deep-Seam Pickaxe', 'Crystal Bore-Pick', 'Geologist Wedge', 'Obsidian Splitter', 'Titan Auger-Pick'],
    prefixes: ['Crude', 'Ironbound', 'Copper-Pit', 'Deep-Seam', 'Hardened', 'Frost-Vein', 'Cinder-Bore', 'Mithril-Tipped', 'Adamant', 'Astral', 'Abyssal', 'Primordial'],
    baseVolume: 2.4,
    basePower: 20,
    setIdPool: [],
  },
];

const TIER_BANDS: {
  tier: BlueprintTier;
  count: number;
  maxSlots: number;
  slotQuantities: number[];
  diffStart: number;
  diffStep: number;
  unlockSource: string;
}[] = [
  {
    tier: 'Apprentice',
    count: 10,
    maxSlots: 2,
    slotQuantities: [4, 2],
    diffStart: 10,
    diffStep: 1.6,
    unlockSource: 'Drafting Desk Research (Tier 1)',
  },
  {
    tier: 'Journeyman',
    count: 12,
    maxSlots: 3,
    slotQuantities: [5, 3, 2],
    diffStart: 28,
    diffStep: 1.8,
    unlockSource: 'Drafting Desk Research · Type XP 15+',
  },
  {
    tier: 'Veteran',
    count: 12,
    maxSlots: 4,
    slotQuantities: [6, 4, 3, 1],
    diffStart: 50,
    diffStep: 1.9,
    unlockSource: 'Guild Standing / Biome Drops + Research',
  },
  {
    tier: 'Master',
    count: 10,
    maxSlots: 5,
    slotQuantities: [8, 5, 3, 2, 1],
    diffStart: 75,
    diffStep: 2.0,
    unlockSource: 'Sunken Vault / Guild Calibration Pact + Research',
  },
  {
    tier: 'Mythic',
    count: 8,
    maxSlots: 6,
    slotQuantities: [9, 6, 4, 3, 2, 1],
    diffStart: 96,
    diffStep: 2.4,
    unlockSource: 'Endless Abyss / Grand Guild Secret + Research',
  },
];

function getSilhouetteComplexity(silhouette: string): -1 | 0 | 1 {
  const s = silhouette.toLowerCase();
  if (
    s.includes('colossal') ||
    s.includes('zweihander') ||
    s.includes('montante') ||
    s.includes('flamberge') ||
    s.includes('halberd') ||
    s.includes('cranequin') ||
    s.includes('full harness') ||
    s.includes('titan carapace') ||
    s.includes('astrolabe') ||
    s.includes('crown focus') ||
    s.includes('bastion') ||
    s.includes('pavise') ||
    s.includes('runic anvil')
  ) {
    return 1;
  }
  if (
    s.includes('dirk') ||
    s.includes('stiletto') ||
    s.includes('skinning') ||
    s.includes('gladius') ||
    s.includes('buckler') ||
    s.includes('skullcap') ||
    s.includes('band ring') ||
    s.includes('loop pendant') ||
    s.includes('glass sphere') ||
    s.includes('hatchet') ||
    s.includes('shortbow') ||
    s.includes('wand') ||
    s.includes('leather grips') ||
    s.includes('work boots')
  ) {
    return -1;
  }
  return 0;
}

function buildArchetypeSlots(
  band: (typeof TIER_BANDS)[number],
  typeId: EquipmentTypeId,
  silhouette: string,
  indexInBand: number,
  isFirstStarter: boolean
): { maxSlots: number; slotQuantities: number[] } {
  if (isFirstStarter) {
    const starterQty =
      typeId === 'shields' ? [3, 2] : typeId === 'forge_hammers' || typeId === 'pickaxes' ? [3, 1] : [2, 1];
    return { maxSlots: 2, slotQuantities: starterQty };
  }

  const complexity = getSilhouetteComplexity(silhouette);
  const tierMin = band.tier === 'Apprentice' ? 2 : band.tier === 'Journeyman' ? 2 : band.tier === 'Veteran' ? 3 : band.tier === 'Master' ? 4 : 5;
  const maxSlots = Math.max(
    tierMin,
    Math.min(6, band.maxSlots + complexity + (complexity === 0 && indexInBand % 4 === 3 ? 1 : 0))
  );

  const isHeavyBulk =
    typeId === 'chestplates' ||
    typeId === 'greatswords' ||
    typeId === 'warhammers' ||
    typeId === 'shields';
  const isDelicate = typeId === 'jewelry' || typeId === 'orbs' || typeId === 'daggers';

  const baseProfile = [9, 6, 4, 3, 2, 1];
  const slotQuantities = Array.from({ length: maxSlots }, (_, slotIdx) => {
    const tierFactor =
      band.tier === 'Apprentice'
        ? 0.45
        : band.tier === 'Journeyman'
        ? 0.62
        : band.tier === 'Veteran'
        ? 0.78
        : band.tier === 'Master'
        ? 0.92
        : 1.05;
    let qty = Math.round(baseProfile[slotIdx] * tierFactor);
    if (isHeavyBulk && slotIdx === 0) qty += 2;
    if (isDelicate && slotIdx === 0) qty = Math.max(2, qty - 2);
    if (complexity > 0 && slotIdx === 1) qty += 1;
    if ((indexInBand + slotIdx) % 3 === 1 && slotIdx > 0) qty += 1;
    return Math.max(1, qty);
  });

  return { maxSlots, slotQuantities };
}

function generateBlueprintsForType(cfg: TypeBlueprintConfig): Blueprint[] {
  const meta = EQUIPMENT_TYPES.find((t) => t.id === cfg.typeId)!;
  const list: Blueprint[] = [];
  const usedNames = new Set<string>();
  let globalIndex = 0;
  let prevTierList: Blueprint[] = [];

  for (const band of TIER_BANDS) {
    const currentTierList: Blueprint[] = [];

    for (let i = 0; i < band.count; i++) {
      const isFirstStarter =
        Boolean(cfg.starterName) && band.tier === 'Apprentice' && i === 0;

      const prefix = cfg.prefixes[(globalIndex + i * 3) % cfg.prefixes.length];
      const silhouette =
        cfg.silhouettes[(i + globalIndex * 2) % cfg.silhouettes.length];

      let name = isFirstStarter ? cfg.starterName! : `${prefix} ${silhouette}`;
      let suffixNum = 2;
      while (usedNames.has(name)) {
        name = `${prefix} ${silhouette} Mk.${suffixNum}`;
        suffixNum++;
      }
      usedNames.add(name);

      const tier: BlueprintTier = isFirstStarter ? 'Starter' : band.tier;
      const difficulty = isFirstStarter
        ? 6
        : Math.round(band.diffStart + i * band.diffStep);

      const { maxSlots, slotQuantities } = buildArchetypeSlots(
        band,
        cfg.typeId,
        silhouette,
        i,
        isFirstStarter
      );

      // Branching / tier-gated prerequisites (requires 1-2 parent designs in the prior tier, not 51 linear steps)
      let prerequisiteName: string | null = null;
      if (!isFirstStarter) {
        if (band.tier === 'Apprentice') {
          if (i === 0) {
            prerequisiteName = null;
          } else if (i < 5) {
            prerequisiteName = currentTierList[0]?.name ?? null;
          } else {
            prerequisiteName =
              currentTierList[Math.min(1, currentTierList.length - 1)]?.name ?? null;
          }
        } else if (prevTierList.length > 0) {
          // 2 specialization branches per tier pointing to anchor designs from the previous tier
          const branchAnchors =
            prevTierList.length >= 2
              ? [prevTierList[0], prevTierList[Math.floor(prevTierList.length / 2)]]
              : [prevTierList[0]];
          prerequisiteName = branchAnchors[i % branchAnchors.length].name;
        }
      }

      const effort = isFirstStarter
        ? 0
        : Math.round(12 + Math.pow(difficulty, 1.38) * 1.15);
      const days = isFirstStarter ? 0 : Math.max(1, Math.round(difficulty / 13));
      const gold = isFirstStarter
        ? 0
        : Math.round(25 + Math.pow(difficulty, 1.65) * 2.1);

      const setId =
        !isFirstStarter &&
        cfg.setIdPool.length > 0 &&
        (tier === 'Veteran' || tier === 'Master' || tier === 'Mythic') &&
        i % 3 === 0
          ? cfg.setIdPool[i % cfg.setIdPool.length]
          : null;

      const powerScale = 1 + difficulty / 26;
      const basePowerMin = Math.round(cfg.basePower * powerScale * 0.85);
      const basePowerMax = Math.round(cfg.basePower * powerScale * 1.15);

      const bp: Blueprint = {
        id: `${cfg.typeId}_${globalIndex + 1}`,
        name,
        typeId: cfg.typeId,
        typeName: meta.name,
        tier,
        silhouette,
        lore: isFirstStarter
          ? `A foundational ${meta.name.toLowerCase()} pattern taught to every apprentice before touching complex alloys.`
          : `A ${tier.toLowerCase()}-grade ${silhouette.toLowerCase()} geometry accepting ${maxSlots} free-choice material slots (${slotQuantities.join(' / ')} units).`,
        maxMaterialSlots: maxSlots,
        slotQuantities,
        difficulty,
        recommendedMainXp: isFirstStarter ? 1 : Math.max(2, Math.round(difficulty * 0.72)),
        recommendedTypeXp: isFirstStarter ? 1 : Math.max(1, Math.round(difficulty * 0.65)),
        baseVolume: Number((cfg.baseVolume * (0.9 + (i % 4) * 0.08)).toFixed(2)),
        primaryStatLabel: meta.primaryStatLabel,
        basePowerMin,
        basePowerMax,
        isStarter: isFirstStarter,
        researchCost: {
          effort,
          days,
          gold,
          prerequisiteName,
        },
        setId,
        unlockSource: isFirstStarter ? 'Unlocked at Game Start (Starter)' : band.unlockSource,
      };

      list.push(bp);
      currentTierList.push(bp);
      globalIndex++;
    }

    prevTierList = currentTierList;
  }

  return list;
}

export const ALL_BLUEPRINTS: Blueprint[] = TYPE_CONFIGS.flatMap(generateBlueprintsForType);

export const STARTER_BLUEPRINTS: Blueprint[] = ALL_BLUEPRINTS.filter((b) => b.isStarter);
