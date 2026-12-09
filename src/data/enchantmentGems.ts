import type { BlueprintTier, EquipmentTypeId, GemLevel, RpgItemStats, SocketedGemEntry } from '../types/wiki';

export type RpgStatKey = Exclude<keyof RpgItemStats, 'category'>;

export interface EnchantmentGemSpec {
  id: string;
  name: string;
  statKey: RpgStatKey;
  statLabel: string;
  categoryGroup: 'Combat' | 'Arcane' | 'Defense' | 'Gathering' | 'Smithing' | 'Affix';
  colorHex: string;
  accentHex: string;
  unitSuffix: string;
  /** Bonus granted at Levels 1, 2, 3, and 4 */
  levelValues: readonly [number, number, number, number];
  /** Market / gemcut valuation multiplier per level */
  baseValueGold: number;
  lore: string;
}

export interface MobGemDropEntry {
  gemId: string;
  /** Low rare drop chance percent (e.g. 2.5 means 2.5%) */
  dropChancePct: number;
}

export const GEM_LEVEL_ROMAN: Record<GemLevel, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
};

export function getMaxGemSlotsForTier(tier: BlueprintTier): number {
  switch (tier) {
    case 'Veteran':
      return 2;
    case 'Master':
      return 4;
    case 'Mythic':
      return 6;
    default:
      return 0;
  }
}

export function gemStorageKey(gemId: string, level: GemLevel): string {
  return `${gemId}::${level}`;
}

export function parseGemStorageKey(key: string): { gemId: string; level: GemLevel } | null {
  const [gemId, rawLv] = key.split('::');
  const lv = Number(rawLv);
  if (!gemId || (lv !== 1 && lv !== 2 && lv !== 3 && lv !== 4)) return null;
  return { gemId, level: lv };
}

export const ENCHANTMENT_GEMS: EnchantmentGemSpec[] = [
  // Combat (6)
  {
    id: 'gem_attack_power',
    name: 'Crimson Fury Ruby',
    statKey: 'attackPower',
    statLabel: 'Attack Power',
    categoryGroup: 'Combat',
    colorHex: '#EF4444',
    accentHex: '#FCA5A5',
    unitSuffix: '%',
    levelValues: [6, 13, 22, 35],
    baseValueGold: 65,
    lore: 'Pulses with martial heat from slain alpha predators; deepens edge impact on heavy swings.',
  },
  {
    id: 'gem_attack_speed',
    name: 'Zephyr Strike Peridot',
    statKey: 'attackSpeed',
    statLabel: 'Attack Speed',
    categoryGroup: 'Combat',
    colorHex: '#84CC16',
    accentHex: '#D9F99D',
    unitSuffix: '%',
    levelValues: [5, 11, 18, 28],
    baseValueGold: 70,
    lore: 'Feather-light crystal formed in sky-wyvern gullets that quickens blade recovery.',
  },
  {
    id: 'gem_crit_chance',
    name: 'Keen-Eye Garnet',
    statKey: 'critChance',
    statLabel: 'Crit Chance',
    categoryGroup: 'Combat',
    colorHex: '#F97316',
    accentHex: '#FDBA74',
    unitSuffix: '%',
    levelValues: [2.5, 5, 8.5, 13],
    baseValueGold: 75,
    lore: 'Refracts weak seams in armor plates directly into the wielder’s sightline.',
  },
  {
    id: 'gem_crit_damage',
    name: 'Executioner Bloodstone',
    statKey: 'critDamage',
    statLabel: 'Crit Damage',
    categoryGroup: 'Combat',
    colorHex: '#DC2626',
    accentHex: '#F87171',
    unitSuffix: '%',
    levelValues: [12, 26, 44, 70],
    baseValueGold: 80,
    lore: 'Dark crimson ironstone harvested from apex beasts; magnifies fatal strikes.',
  },
  {
    id: 'gem_armor_pen',
    name: 'Sunder-Piercer Onyx',
    statKey: 'armorPen',
    statLabel: 'Armor Penetration',
    categoryGroup: 'Combat',
    colorHex: '#64748B',
    accentHex: '#CBD5E1',
    unitSuffix: '%',
    levelValues: [4, 9, 15, 24],
    baseValueGold: 78,
    lore: 'Obsidian-hard wedge gem prized for punching through carapace and dragon-scale.',
  },
  {
    id: 'gem_range',
    name: 'Reachwarden Opal',
    statKey: 'range',
    statLabel: 'Reach / Range',
    categoryGroup: 'Combat',
    colorHex: '#38BDF8',
    accentHex: '#BAE6FD',
    unitSuffix: '%',
    levelValues: [6, 13, 22, 35],
    baseValueGold: 72,
    lore: 'Projects a razor-thin kinetic wake slightly beyond a weapon’s physical edge.',
  },

  // Arcane (4)
  {
    id: 'gem_magic_power',
    name: 'Arcane Nova Sapphire',
    statKey: 'magicPower',
    statLabel: 'Magic Power',
    categoryGroup: 'Arcane',
    colorHex: '#3B82F6',
    accentHex: '#93C5FD',
    unitSuffix: '%',
    levelValues: [6, 13, 22, 35],
    baseValueGold: 85,
    lore: 'Dense astral prism condensed inside spell-soaked guardian cores.',
  },
  {
    id: 'gem_cast_speed',
    name: 'Quicksilver Citrine',
    statKey: 'castSpeed',
    statLabel: 'Cast Speed',
    categoryGroup: 'Arcane',
    colorHex: '#FACC15',
    accentHex: '#FEF08A',
    unitSuffix: '%',
    levelValues: [4, 9, 15, 24],
    baseValueGold: 74,
    lore: 'Crackles with static resonance that accelerates runic channeling.',
  },
  {
    id: 'gem_mana_capacity',
    name: 'Aether-Well Aquamarine',
    statKey: 'manaCapacity',
    statLabel: 'Mana Capacity',
    categoryGroup: 'Arcane',
    colorHex: '#06B6D4',
    accentHex: '#A5F3FC',
    unitSuffix: '%',
    levelValues: [8, 17, 28, 45],
    baseValueGold: 72,
    lore: 'Hollow lattice crystal capable of storing compressed ambient aether.',
  },
  {
    id: 'gem_mana_regen',
    name: 'Springflow Moonstone',
    statKey: 'manaRegen',
    statLabel: 'Mana Regen',
    categoryGroup: 'Arcane',
    colorHex: '#818CF8',
    accentHex: '#C7D2FE',
    unitSuffix: '%',
    levelValues: [8, 17, 28, 45],
    baseValueGold: 76,
    lore: 'Luminous pale stone that steadily siphons residual mist into fresh mana.',
  },

  // Defense (6)
  {
    id: 'gem_defense',
    name: 'Bastion Slate Topaz',
    statKey: 'defense',
    statLabel: 'Defense',
    categoryGroup: 'Defense',
    colorHex: '#D97706',
    accentHex: '#FDE68A',
    unitSuffix: '%',
    levelValues: [6, 13, 22, 35],
    baseValueGold: 68,
    lore: 'Heavy mineral lattice that disperses crushing blows across surrounding steel.',
  },
  {
    id: 'gem_magic_resist',
    name: 'Runewall Amethyst',
    statKey: 'magicResist',
    statLabel: 'Magic Resist',
    categoryGroup: 'Defense',
    colorHex: '#A855F7',
    accentHex: '#E9D5FF',
    unitSuffix: '%',
    levelValues: [6, 13, 22, 35],
    baseValueGold: 72,
    lore: 'Dampens hostile hexes and elemental bursts before they reach the wearer.',
  },
  {
    id: 'gem_block_chance',
    name: 'Aegis Parrying Jade',
    statKey: 'blockChance',
    statLabel: 'Block Chance',
    categoryGroup: 'Defense',
    colorHex: '#10B981',
    accentHex: '#A7F3D0',
    unitSuffix: '%',
    levelValues: [3, 6.5, 11, 17],
    baseValueGold: 74,
    lore: 'Subtly guides shield rims and bracers toward incoming steel.',
  },
  {
    id: 'gem_block_power',
    name: 'Bulwark Amber',
    statKey: 'blockPower',
    statLabel: 'Block Power',
    categoryGroup: 'Defense',
    colorHex: '#F59E0B',
    accentHex: '#FDE68A',
    unitSuffix: '%',
    levelValues: [7, 15, 25, 40],
    baseValueGold: 72,
    lore: 'Resin fossilized around titan bones; absorbs siege-grade recoil on impact.',
  },
  {
    id: 'gem_dodge_speed',
    name: 'Windstep Tourmaline',
    statKey: 'dodgeMoveSpeed',
    statLabel: 'Dodge & Speed',
    categoryGroup: 'Defense',
    colorHex: '#2DD4BF',
    accentHex: '#99F6E4',
    unitSuffix: '%',
    levelValues: [3, 6.5, 11, 17],
    baseValueGold: 75,
    lore: 'Offsets heavy plate drag with buoyant wind-current harmonics.',
  },
  {
    id: 'gem_max_health',
    name: 'Vitality Sunstone',
    statKey: 'maxHealth',
    statLabel: 'Max Health',
    categoryGroup: 'Defense',
    colorHex: '#FB7185',
    accentHex: '#FECDD3',
    unitSuffix: '%',
    levelValues: [6, 13, 22, 35],
    baseValueGold: 78,
    lore: 'Warm solar core that fortifies endurance through prolonged biome sieges.',
  },

  // Gathering (3)
  {
    id: 'gem_mining_power',
    name: 'Earthsplitter Quartz',
    statKey: 'miningPower',
    statLabel: 'Mining Power',
    categoryGroup: 'Gathering',
    colorHex: '#94A3B8',
    accentHex: '#F1F5F9',
    unitSuffix: '%',
    levelValues: [6, 13, 22, 35],
    baseValueGold: 70,
    lore: 'Resonates at bedrock fracture frequencies to shatter deep ore seams.',
  },
  {
    id: 'gem_gather_yield',
    name: 'Bountiful Vein Emerald',
    statKey: 'gatherYieldPct',
    statLabel: 'Gather Yield',
    categoryGroup: 'Gathering',
    colorHex: '#22C55E',
    accentHex: '#BBF7D0',
    unitSuffix: '%',
    levelValues: [6, 13, 22, 35],
    baseValueGold: 82,
    lore: 'Preserves fragile crystal filaments during extraction so fewer shards crumble.',
  },
  {
    id: 'gem_rare_drop',
    name: 'Fortune Starspinel',
    statKey: 'rareDropChancePct',
    statLabel: 'Rare Drop Chance',
    categoryGroup: 'Gathering',
    colorHex: '#EAB308',
    accentHex: '#FEF9C3',
    unitSuffix: '%',
    levelValues: [4, 9, 15, 24],
    baseValueGold: 95,
    lore: 'Ultra-scarce starlight gem prized by hunters tracking high-grade relics.',
  },

  // Smithing (2)
  {
    id: 'gem_crafting_speed',
    name: 'Quickforge Pyrite',
    statKey: 'craftingSpeedPct',
    statLabel: 'Crafting Speed',
    categoryGroup: 'Smithing',
    colorHex: '#FB923C',
    accentHex: '#FED7AA',
    unitSuffix: '%',
    levelValues: [6, 13, 22, 35],
    baseValueGold: 74,
    lore: 'Channels rhythmic hammer heat so smiths finish passes in fewer heats.',
  },
  {
    id: 'gem_quality_bonus',
    name: 'Artisan Crown Diamond',
    statKey: 'qualityBonusPct',
    statLabel: 'Quality Bonus',
    categoryGroup: 'Smithing',
    colorHex: '#E0F2FE',
    accentHex: '#FFFFFF',
    unitSuffix: '%',
    levelValues: [4, 9, 15, 25],
    baseValueGold: 110,
    lore: 'Flawless smithing diamond that steadies grain alignment into Masterwork tiers.',
  },

  // Affixes (4)
  {
    id: 'gem_elemental_damage',
    name: 'Prismatic Flare Alexandrite',
    statKey: 'elementalDamage',
    statLabel: 'Elemental Damage',
    categoryGroup: 'Affix',
    colorHex: '#EC4899',
    accentHex: '#FBCFE8',
    unitSuffix: '%',
    levelValues: [8, 17, 28, 45],
    baseValueGold: 90,
    lore: 'Ignites weapons with stored elemental fury or intensifies existing imbues.',
  },
  {
    id: 'gem_bleed_damage',
    name: 'Rending Serration Jasper',
    statKey: 'bleedDamage',
    statLabel: 'Bleed Damage',
    categoryGroup: 'Affix',
    colorHex: '#B91C1C',
    accentHex: '#FCA5A5',
    unitSuffix: '%',
    levelValues: [8, 17, 28, 45],
    baseValueGold: 76,
    lore: 'Micro-serrated crimson stone that leaves jagged tearing wounds.',
  },
  {
    id: 'gem_stun_chance',
    name: 'Thunderclap Azurite',
    statKey: 'stunChance',
    statLabel: 'Stun Chance',
    categoryGroup: 'Affix',
    colorHex: '#6366F1',
    accentHex: '#C7D2FE',
    unitSuffix: '%',
    levelValues: [3, 6.5, 11, 17],
    baseValueGold: 84,
    lore: 'Discharges a concussive shockwave capable of staggering charging juggernauts.',
  },
  {
    id: 'gem_lifesteal',
    name: 'Sanguine Leech Obsidian',
    statKey: 'lifestealPct',
    statLabel: 'Lifesteal',
    categoryGroup: 'Affix',
    colorHex: '#9F1239',
    accentHex: '#FDA4AF',
    unitSuffix: '%',
    levelValues: [1.5, 3.2, 5.5, 8.5],
    baseValueGold: 98,
    lore: 'Forged in void-touched marrow; drinks vitality from every landed blow.',
  },
];

export const ENCHANTMENT_GEM_BY_ID: Record<string, EnchantmentGemSpec> = Object.fromEntries(
  ENCHANTMENT_GEMS.map((g) => [g.id, g])
);

/**
 * Rare mob-only drop linkage. Veins and shops are never included here.
 * Drop chances are intentionally low (1.5%–5.5% for regular mobs, 4%–10% for bosses).
 */
export const MOB_GEM_DROPS: Record<string, MobGemDropEntry[]> = {
  // Tier I: Whispering Timberlands
  mob_forest_wolf: [
    { gemId: 'gem_attack_speed', dropChancePct: 2.2 },
    { gemId: 'gem_dodge_speed', dropChancePct: 1.8 },
  ],
  mob_briar_boar: [
    { gemId: 'gem_max_health', dropChancePct: 2.0 },
    { gemId: 'gem_bleed_damage', dropChancePct: 1.7 },
  ],
  boss_elder_timberclaw: [
    { gemId: 'gem_attack_power', dropChancePct: 4.8 },
    { gemId: 'gem_bleed_damage', dropChancePct: 4.2 },
  ],

  // Tier I: Shattered Basalt Gorge
  mob_rock_scuttler: [
    { gemId: 'gem_mining_power', dropChancePct: 2.4 },
    { gemId: 'gem_defense', dropChancePct: 1.8 },
  ],
  mob_hill_bandit: [
    { gemId: 'gem_crit_chance', dropChancePct: 2.1 },
    { gemId: 'gem_crafting_speed', dropChancePct: 1.6 },
  ],
  boss_ironjaw_gnoll: [
    { gemId: 'gem_block_power', dropChancePct: 4.6 },
    { gemId: 'gem_mining_power', dropChancePct: 4.4 },
  ],

  // Tier I: Mirewood Fen
  mob_bog_leech: [
    { gemId: 'gem_lifesteal', dropChancePct: 1.8 },
    { gemId: 'gem_mana_regen', dropChancePct: 2.0 },
  ],
  mob_mire_toad: [
    { gemId: 'gem_max_health', dropChancePct: 2.2 },
    { gemId: 'gem_stun_chance', dropChancePct: 1.6 },
  ],
  boss_rotscale_hydra: [
    { gemId: 'gem_lifesteal', dropChancePct: 4.5 },
    { gemId: 'gem_magic_resist', dropChancePct: 4.8 },
  ],

  // Tier I: Sun-Scorched Badlands
  mob_dune_scorpion: [
    { gemId: 'gem_armor_pen', dropChancePct: 2.2 },
    { gemId: 'gem_bleed_damage', dropChancePct: 2.0 },
  ],
  mob_sand_wyvern: [
    { gemId: 'gem_range', dropChancePct: 2.1 },
    { gemId: 'gem_attack_speed', dropChancePct: 2.1 },
  ],
  boss_dread_chitin_rex: [
    { gemId: 'gem_armor_pen', dropChancePct: 5.0 },
    { gemId: 'gem_crit_damage', dropChancePct: 4.4 },
  ],

  // Tier II: Ironcrag Depths
  mob_cave_stalker: [
    { gemId: 'gem_crit_chance', dropChancePct: 2.8 },
    { gemId: 'gem_gather_yield', dropChancePct: 2.4 },
  ],
  mob_stone_golem: [
    { gemId: 'gem_defense', dropChancePct: 3.0 },
    { gemId: 'gem_block_chance', dropChancePct: 2.5 },
  ],
  boss_broodmother_arachne: [
    { gemId: 'gem_gather_yield', dropChancePct: 5.6 },
    { gemId: 'gem_rare_drop', dropChancePct: 4.5 },
  ],

  // Tier II: Frostpeak Glaciers
  mob_frost_wolf: [
    { gemId: 'gem_dodge_speed', dropChancePct: 2.8 },
    { gemId: 'gem_crit_chance', dropChancePct: 2.5 },
  ],
  mob_ice_yeti: [
    { gemId: 'gem_block_power', dropChancePct: 2.9 },
    { gemId: 'gem_stun_chance', dropChancePct: 2.4 },
  ],
  boss_glacier_mammoth: [
    { gemId: 'gem_block_chance', dropChancePct: 5.8 },
    { gemId: 'gem_max_health', dropChancePct: 5.4 },
  ],

  // Tier II: Twilight Mycelium Hollows
  mob_spore_shambler: [
    { gemId: 'gem_mana_capacity', dropChancePct: 2.9 },
    { gemId: 'gem_magic_resist', dropChancePct: 2.5 },
  ],
  mob_myconid_brute: [
    { gemId: 'gem_stun_chance', dropChancePct: 2.8 },
    { gemId: 'gem_max_health', dropChancePct: 2.6 },
  ],
  boss_fungal_sovereign: [
    { gemId: 'gem_mana_regen', dropChancePct: 5.8 },
    { gemId: 'gem_mana_capacity', dropChancePct: 5.4 },
  ],

  // Tier II: Magma-Vein Caverns
  mob_magma_hound: [
    { gemId: 'gem_attack_power', dropChancePct: 3.0 },
    { gemId: 'gem_crafting_speed', dropChancePct: 2.6 },
  ],
  mob_obsidian_gargoyle: [
    { gemId: 'gem_armor_pen', dropChancePct: 2.8 },
    { gemId: 'gem_mining_power', dropChancePct: 2.8 },
  ],
  boss_crag_titan: [
    { gemId: 'gem_crafting_speed', dropChancePct: 6.2 },
    { gemId: 'gem_defense', dropChancePct: 5.8 },
  ],

  // Tier III: Cinder Rift
  mob_magma_elemental: [
    { gemId: 'gem_elemental_damage', dropChancePct: 3.4 },
    { gemId: 'gem_magic_power', dropChancePct: 3.2 },
  ],
  mob_cinder_wyvern: [
    { gemId: 'gem_crit_damage', dropChancePct: 3.3 },
    { gemId: 'gem_range', dropChancePct: 2.9 },
  ],
  boss_ignis_primarch: [
    { gemId: 'gem_elemental_damage', dropChancePct: 7.2 },
    { gemId: 'gem_quality_bonus', dropChancePct: 5.2 },
  ],

  // Tier III: Stormspire Peaks
  mob_thunder_roc: [
    { gemId: 'gem_attack_speed', dropChancePct: 3.6 },
    { gemId: 'gem_cast_speed', dropChancePct: 3.4 },
  ],
  mob_storm_drake: [
    { gemId: 'gem_stun_chance', dropChancePct: 3.4 },
    { gemId: 'gem_range', dropChancePct: 3.2 },
  ],
  boss_tempest_valkyrie: [
    { gemId: 'gem_cast_speed', dropChancePct: 7.4 },
    { gemId: 'gem_stun_chance', dropChancePct: 6.8 },
  ],

  // Tier III: Blighted Catacombs
  mob_crypt_ghoul: [
    { gemId: 'gem_lifesteal', dropChancePct: 3.2 },
    { gemId: 'gem_bleed_damage', dropChancePct: 3.5 },
  ],
  mob_dread_knight: [
    { gemId: 'gem_armor_pen', dropChancePct: 3.6 },
    { gemId: 'gem_block_power', dropChancePct: 3.4 },
  ],
  boss_lich_malakor: [
    { gemId: 'gem_magic_power', dropChancePct: 7.6 },
    { gemId: 'gem_lifesteal', dropChancePct: 6.4 },
  ],

  // Tier III: Astral Crystal Chasm
  mob_crystal_sentinel: [
    { gemId: 'gem_magic_resist', dropChancePct: 3.6 },
    { gemId: 'gem_gather_yield', dropChancePct: 3.5 },
  ],
  mob_astral_wraith: [
    { gemId: 'gem_mana_capacity', dropChancePct: 3.8 },
    { gemId: 'gem_rare_drop', dropChancePct: 3.0 },
  ],
  boss_prismatic_behemoth: [
    { gemId: 'gem_quality_bonus', dropChancePct: 6.4 },
    { gemId: 'gem_rare_drop', dropChancePct: 6.8 },
  ],

  // Tier IV: Dragonbone Graveyard
  mob_bone_wyvern: [
    { gemId: 'gem_crit_damage', dropChancePct: 4.4 },
    { gemId: 'gem_armor_pen', dropChancePct: 4.2 },
  ],
  mob_ash_drake: [
    { gemId: 'gem_attack_power', dropChancePct: 4.6 },
    { gemId: 'gem_elemental_damage', dropChancePct: 4.0 },
  ],
  boss_skeletal_elder_dragon: [
    { gemId: 'gem_crit_damage', dropChancePct: 8.8 },
    { gemId: 'gem_attack_power', dropChancePct: 8.5 },
  ],

  // Tier IV: Abyssal Sunken Trench
  mob_abyssal_naga: [
    { gemId: 'gem_mana_regen', dropChancePct: 4.4 },
    { gemId: 'gem_cast_speed', dropChancePct: 4.2 },
  ],
  mob_tide_leviathan: [
    { gemId: 'gem_block_chance', dropChancePct: 4.5 },
    { gemId: 'gem_max_health', dropChancePct: 4.6 },
  ],
  boss_kraken_sovereign: [
    { gemId: 'gem_dodge_speed', dropChancePct: 8.5 },
    { gemId: 'gem_block_chance', dropChancePct: 8.5 },
  ],

  // Tier IV: Netherflame Abyss
  mob_rift_fiend: [
    { gemId: 'gem_elemental_damage', dropChancePct: 4.8 },
    { gemId: 'gem_lifesteal', dropChancePct: 4.2 },
  ],
  mob_shadow_stalker: [
    { gemId: 'gem_crit_chance', dropChancePct: 4.8 },
    { gemId: 'gem_dodge_speed', dropChancePct: 4.5 },
  ],
  boss_balrog_demon_lord: [
    { gemId: 'gem_lifesteal', dropChancePct: 9.2 },
    { gemId: 'gem_elemental_damage', dropChancePct: 9.2 },
  ],

  // Tier IV: Primordial Void Singularity
  mob_void_construct: [
    { gemId: 'gem_quality_bonus', dropChancePct: 4.2 },
    { gemId: 'gem_crafting_speed', dropChancePct: 4.8 },
  ],
  mob_chrono_seraph: [
    { gemId: 'gem_rare_drop', dropChancePct: 4.6 },
    { gemId: 'gem_magic_power', dropChancePct: 5.0 },
  ],
  boss_aetherion_world_forge: [
    { gemId: 'gem_quality_bonus', dropChancePct: 10.0 },
    { gemId: 'gem_rare_drop', dropChancePct: 9.5 },
  ],
};

/**
 * Fallback mob pool per Personal Combat Biome (NpcsWorldView.tsx) & legacy Expedition Zones.
 */
export const PERSONAL_BIOME_MOB_POOLS: Record<string, string[]> = {
  sootwood: ['mob_forest_wolf', 'mob_briar_boar', 'boss_elder_timberclaw'],
  frostpeak: ['mob_frost_wolf', 'mob_ice_yeti', 'boss_glacier_mammoth'],
  cinder_rift: ['mob_magma_elemental', 'mob_cinder_wyvern', 'boss_ignis_primarch'],
  sunken_vault: ['mob_abyssal_naga', 'mob_tide_leviathan', 'boss_kraken_sovereign'],
  endless_abyss: [
    'mob_rift_fiend',
    'mob_shadow_stalker',
    'mob_void_construct',
    'mob_chrono_seraph',
    'boss_balrog_demon_lord',
    'boss_aetherion_world_forge',
  ],
};

export const GEM_SOURCE_MOBS_BY_GEM_ID: Record<
  string,
  { mobId: string; dropChancePct: number }[]
> = (() => {
  const map: Record<string, { mobId: string; dropChancePct: number }[]> = {};
  for (const gem of ENCHANTMENT_GEMS) {
    map[gem.id] = [];
  }
  for (const [mobId, entries] of Object.entries(MOB_GEM_DROPS)) {
    for (const entry of entries) {
      if (!map[entry.gemId]) map[entry.gemId] = [];
      map[entry.gemId].push({ mobId, dropChancePct: entry.dropChancePct });
    }
  }
  return map;
})();

export function formatGemBonus(gemId: string, level: GemLevel): string {
  const gem = ENCHANTMENT_GEM_BY_ID[gemId];
  if (!gem) return '';
  const val = gem.levelValues[level - 1];
  const valStr = Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, '');
  return `+${valStr}${gem.unitSuffix} ${gem.statLabel}`;
}

export function getGemGoldValue(gemId: string, level: GemLevel): number {
  const gem = ENCHANTMENT_GEM_BY_ID[gemId];
  const base = gem?.baseValueGold ?? 70;
  const mult = level === 1 ? 1 : level === 2 ? 2.4 : level === 3 ? 5.8 : 13.5;
  return Math.round(base * mult);
}

/**
 * Rolls rare gem drops for a slain mob/boss. Higher-tier gems (Lv 2–4) can drop directly,
 * though at steeply lower odds than Lv 1 (players can also merge 2 identical gems at the Gem Altar).
 */
export const MOB_GEM_TIER_ODDS = {
  mob: { lv1: 91.0, lv2: 7.5, lv3: 1.3, lv4: 0.2 },
  boss: { lv1: 74.0, lv2: 20.0, lv3: 5.0, lv4: 1.0 },
} as const;

export function rollGemDropTier(isBoss: boolean, rareBonusPct = 0): GemLevel {
  const luckShift = Math.min(0.4, Math.max(0, rareBonusPct) / 250); // slight shift for high rare-drop gear
  const p = Math.random();
  if (isBoss) {
    const lv4Cutoff = 0.01 * (1 + luckShift);
    const lv3Cutoff = lv4Cutoff + 0.05 * (1 + luckShift * 0.75);
    const lv2Cutoff = lv3Cutoff + 0.20 * (1 + luckShift * 0.5);
    if (p < lv4Cutoff) return 4;
    if (p < lv3Cutoff) return 3;
    if (p < lv2Cutoff) return 2;
    return 1;
  }
  const lv4Cutoff = 0.002 * (1 + luckShift);
  const lv3Cutoff = lv4Cutoff + 0.013 * (1 + luckShift * 0.75);
  const lv2Cutoff = lv3Cutoff + 0.075 * (1 + luckShift * 0.5);
  if (p < lv4Cutoff) return 4;
  if (p < lv3Cutoff) return 3;
  if (p < lv2Cutoff) return 2;
  return 1;
}

export function rollMobGemDrops(
  mobId: string,
  rareBonusPct = 0,
  isBossOverride = false
): { gemId: string; level: GemLevel; qty: number }[] {
  const table = MOB_GEM_DROPS[mobId];
  if (!table || table.length === 0) return [];

  // Modest rare-drop multiplier so gems remain genuinely scarce
  const rareMult = 1 + Math.min(0.45, Math.max(0, rareBonusPct) / 140);
  const dropped: { gemId: string; level: GemLevel; qty: number }[] = [];

  for (const entry of table) {
    const chance = Math.min(18, entry.dropChancePct * rareMult);
    if (Math.random() * 100 <= chance) {
      const isBoss = isBossOverride || mobId.startsWith('boss_');
      const level = rollGemDropTier(isBoss, rareBonusPct);
      dropped.push({ gemId: entry.gemId, level, qty: 1 });
    }
  }
  return dropped;
}

export function formatMobDisplayName(mobId: string): string {
  return mobId
    .replace(/^(mob_|boss_)/, '')
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

function getPrimaryPowerMetric(stats: RpgItemStats, primaryStatLabel: string): number {
  const lbl = primaryStatLabel.toLowerCase();
  if (lbl.includes('magic')) return Math.round(stats.magicPower ?? 0);
  if (lbl.includes('defense') || lbl.includes('guard')) return Math.round(stats.defense ?? 0);
  if (lbl.includes('mining')) return Math.round(stats.miningPower ?? 0);
  if (lbl.includes('speed') && stats.category === 'hammer') {
    return Math.round(stats.craftingSpeedPct ?? 0);
  }
  if (stats.category === 'magic') return Math.round(stats.magicPower ?? 0);
  if (stats.category === 'armor' || stats.category === 'shield') return Math.round(stats.defense ?? 0);
  if (stats.category === 'pickaxe') return Math.round(stats.miningPower ?? 0);
  if (stats.category === 'hammer') return Math.round(stats.craftingSpeedPct ?? 0);
  return Math.round(stats.attackPower ?? 0);
}

export const PCT_POINT_STAT_KEYS = new Set<RpgStatKey>([
  'critChance',
  'critDamage',
  'armorPen',
  'castSpeed',
  'blockChance',
  'dodgeMoveSpeed',
  'gatherYieldPct',
  'rareDropChancePct',
  'craftingSpeedPct',
  'qualityBonusPct',
  'stunChance',
  'lifestealPct',
]);

const DECIMAL_SCALED_STAT_KEYS = new Set<RpgStatKey>([
  'attackSpeed',
  'range',
  'manaRegen',
]);

export function aggregateSocketedGemPctBonuses(
  socketedGems?: (SocketedGemEntry | null | undefined)[]
): Partial<Record<RpgStatKey, number>> {
  const out: Partial<Record<RpgStatKey, number>> = {};
  if (!socketedGems) return out;
  for (const sock of socketedGems) {
    if (!sock) continue;
    const gem = ENCHANTMENT_GEM_BY_ID[sock.gemId];
    if (!gem) continue;
    const pct = gem.levelValues[sock.level - 1];
    out[gem.statKey] = Number(((out[gem.statKey] ?? 0) + pct).toFixed(2));
  }
  return out;
}

export function aggregateAccessoryGemPctBonuses(
  items: ({ socketedGems?: (SocketedGemEntry | null | undefined)[]; durability?: number } | null | undefined)[]
): Record<RpgStatKey, number> {
  const totals: Record<string, number> = {};
  for (const item of items) {
    if (!item || (item.durability !== undefined && item.durability <= 0)) continue;
    const itemPct = aggregateSocketedGemPctBonuses(item.socketedGems);
    for (const [k, v] of Object.entries(itemPct)) {
      if (typeof v === 'number' && v !== 0) {
        totals[k] = Number(((totals[k] ?? 0) + v).toFixed(2));
      }
    }
  }
  return new Proxy(totals, {
    get(target, prop: string) {
      return target[prop] ?? 0;
    },
  }) as Record<RpgStatKey, number>;
}

/**
 * Recomputes rpgStats, primary power metric, and estimated gold value cleanly from base stats + percentage-based socketed gems.
 */
export function applyGemsToStatsAndPower(params: {
  baseRpgStats: RpgItemStats;
  basePower: number;
  baseEstimatedValue: number;
  primaryStatLabel: string;
  socketedGems: SocketedGemEntry[];
  typeId?: EquipmentTypeId;
}): {
  rpgStats: RpgItemStats;
  power: number;
  estimatedValue: number;
} {
  const nextStats: RpgItemStats = {
    ...params.baseRpgStats,
    elementalDamage: params.baseRpgStats.elementalDamage
      ? { ...params.baseRpgStats.elementalDamage }
      : null,
  };

  const isGemVessel =
    params.typeId === 'rings' ||
    params.typeId === 'bracelets' ||
    params.typeId === 'necklaces';

  let addedGemValue = 0;
  let totalPctSum = 0;
  const pctByStat = aggregateSocketedGemPctBonuses(params.socketedGems);

  for (const sock of params.socketedGems) {
    const gem = ENCHANTMENT_GEM_BY_ID[sock.gemId];
    if (!gem) continue;
    addedGemValue += Math.round(getGemGoldValue(gem.id, sock.level) * 0.72);
    totalPctSum += gem.levelValues[sock.level - 1];
  }

  for (const [rawKey, totalPct] of Object.entries(pctByStat)) {
    const statKey = rawKey as RpgStatKey;
    if (!totalPct) continue;

    if (statKey === 'elementalDamage') {
      if (params.baseRpgStats.elementalDamage) {
        nextStats.elementalDamage = {
          type: params.baseRpgStats.elementalDamage.type,
          amount: Math.max(
            1,
            Math.round(params.baseRpgStats.elementalDamage.amount * (1 + totalPct / 100))
          ),
        };
      } else if (!isGemVessel) {
        nextStats.elementalDamage = {
          type: 'Arcane',
          amount: Math.max(1, Math.round(Math.max(18, params.basePower * 0.4) * (totalPct / 100))),
        };
      }
      continue;
    }

    if (statKey === 'bleedDamage') {
      const baseBleed = params.baseRpgStats.bleedDamage ?? 0;
      if (baseBleed > 0) {
        nextStats.bleedDamage = Math.max(1, Math.round(baseBleed * (1 + totalPct / 100)));
      } else if (!isGemVessel && params.baseRpgStats.category === 'weapon') {
        nextStats.bleedDamage = Math.max(
          1,
          Math.round(Math.max(14, params.basePower * 0.28) * (totalPct / 100))
        );
      }
      continue;
    }

    const baseVal = Number(params.baseRpgStats[statKey] ?? 0);
    if (PCT_POINT_STAT_KEYS.has(statKey)) {
      const updated = baseVal + totalPct;
      (nextStats as unknown as Record<string, number | string | null | undefined>)[statKey] =
        Number.isInteger(updated) ? Math.round(updated) : Number(updated.toFixed(1));
    } else if (baseVal > 0) {
      const scaled = baseVal * (1 + totalPct / 100);
      (nextStats as unknown as Record<string, number | string | null | undefined>)[statKey] =
        DECIMAL_SCALED_STAT_KEYS.has(statKey)
          ? Number(scaled.toFixed(2))
          : Math.round(scaled);
    }
  }

  const basePrimary = getPrimaryPowerMetric(params.baseRpgStats, params.primaryStatLabel);
  const nextPrimary = getPrimaryPowerMetric(nextStats, params.primaryStatLabel);
  const primaryDelta = nextPrimary - basePrimary;

  // Give holistic power scaling from percentage gems (especially for Gem Vessel accessories & off-stat sockets)
  const pctPowerBonus = isGemVessel
    ? Math.round(totalPctSum * 0.45)
    : Math.round(totalPctSum * 0.14);

  const power = Math.max(
    1,
    Math.round(params.basePower + primaryDelta + pctPowerBonus)
  );
  const estimatedValue = Math.max(
    params.baseEstimatedValue,
    Math.round(params.baseEstimatedValue + addedGemValue)
  );

  return { rpgStats: nextStats, power, estimatedValue };
}
