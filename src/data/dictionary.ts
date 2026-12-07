export type DictionaryCategory =
  | 'Forging & Risk'
  | 'Materials & Effects'
  | 'Combat & Weight'
  | 'Economy & Auctions'
  | 'NPCs, Staff & Guilds'
  | 'Progression & Endless';

export interface DictionaryEntry {
  id: string;
  term: string;
  category: DictionaryCategory;
  shortTag: string;
  definition: string;
  formulaOrRule: string;
  relatedTerms: string[];
}

export const GAME_DICTIONARY: DictionaryEntry[] = [
  // FORGING & RISK
  {
    id: 'dict_slag',
    term: 'Ruined / Slag',
    category: 'Forging & Risk',
    shortTag: 'Failure State',
    definition:
      'A catastrophic forging failure caused by insufficient XP readiness, mismatched furnace fuel heat, missed hammer strikes, or failed Risk Modifiers. Ruined items have cracked geometry and sell for less than raw material cost.',
    formulaOrRule: 'Slag Value = 32%–54% of Material Cost (Net Loss) · Can be salvaged for scrap.',
    relatedTerms: ['Readiness Delta', 'Risk Modifiers', 'Borax Flux'],
  },
  {
    id: 'dict_readiness',
    term: 'Readiness Delta (XP vs Difficulty)',
    category: 'Forging & Risk',
    shortTag: 'Core Forging Check',
    definition:
      'Compares your weighted Main XP, Type XP, Blueprint XP, and Forge Hammer tier against the blueprint’s Forging Difficulty. Negative readiness sharply increases Slag Risk.',
    formulaOrRule: 'Readiness = (MainXP × 0.55) + (TypeXP × 0.75) + (BlueprintXP × 0.45) + (HammerTier × 4.5)',
    relatedTerms: ['Three-Tier Experience', 'Forging Difficulty', 'Forge Hammers'],
  },
  {
    id: 'dict_three_tier_xp',
    term: 'Three-Tier Experience',
    category: 'Forging & Risk',
    shortTag: 'Player & Blacksmiths',
    definition:
      'Both you and hired Blacksmith employees advance across three separate experience levels: Main Blacksmith XP (overall craft), Type XP (20 independent weapon/armor tracks), and Blueprint XP (familiarity with one exact pattern).',
    formulaOrRule: 'All three pools reduce Slag risk and narrow stat variance even on failed crafts.',
    relatedTerms: ['Readiness Delta', 'Blacksmith Employees', 'Blueprint Research'],
  },
  {
    id: 'dict_uncertainty',
    term: 'Non-Deterministic Forecast',
    category: 'Forging & Risk',
    shortTag: 'Uncertain Outcomes',
    definition:
      'The anvil never shows 100% predictable final stats before crafting. Before lighting the hearth you see estimated Min–Max stat bands, projected Weight range, and trait emergence odds—not exact numbers.',
    formulaOrRule: 'Final Output = Projected Band × Execution Timing × Quality Class Roll × Fate Variance',
    relatedTerms: ['Quality Classes', 'Risk Modifiers', 'Material Purity'],
  },
  {
    id: 'dict_fixed_slots',
    term: 'Fixed Slot Quantities & Free Mixing',
    category: 'Forging & Risk',
    shortTag: 'Blueprint Geometry',
    definition:
      'Complex blueprints open more material slots (2 up to 6), and every slot locks a pre-set unit quantity (e.g. 5 Iron + 3 Bronze). You may freely combine any materials into any slot.',
    formulaOrRule: 'Slot Count (2–6) scales with Tier · Quantities are fixed per Blueprint.',
    relatedTerms: ['Item Weight', 'Crucible Alloys', 'Instability'],
  },
  {
    id: 'dict_risk_mods',
    term: 'Risk Modifiers',
    category: 'Forging & Risk',
    shortTag: 'Optional Gamble',
    definition:
      'Pre-forge techniques (Over-Temper, Volatile Flux, Thin-Edge Grind, Abyssal Oil Quench) toggled before striking. They raise Epic–Mysterious quality ceilings and bonus trait odds at the cost of higher Slag failure.',
    formulaOrRule: '+8 to +20 Quality Ceiling · +12% to +24% Slag Risk.',
    relatedTerms: ['Mysterious Class', 'Ruined / Slag', 'Star-Tallow Quench'],
  },
  {
    id: 'dict_research',
    term: 'Blueprint Research',
    category: 'Forging & Risk',
    shortTag: 'Unlocking 1,036 Designs',
    definition:
      'You start with only 4 starter blueprints. Unlocking higher-tier blueprints requires Research at the Drafting Desk—investing Effort points, Days of study, Gold, and completing prerequisite simpler designs.',
    formulaOrRule: 'Harder Blueprints cost steeply more Effort, Days, and Gold.',
    relatedTerms: ['Starter Blueprints', 'Crimson Arcanum'],
  },
  {
    id: 'dict_forge_hammer',
    term: 'Forge Hammers & Tools',
    category: 'Forging & Risk',
    shortTag: 'Equippable Craft Tools',
    definition:
      'One of the 20 craftable equipment types. Forging higher-tier Blacksmith Hammers lets you equip them yourself AND issue them to your hired Blacksmith employees to raise craft quality.',
    formulaOrRule: 'Each Hammer Tier adds +4.5 Readiness and +3.2 Quality Roll Weight.',
    relatedTerms: ['Blacksmith Employees', 'Readiness Delta'],
  },

  // MATERIALS & EFFECTS
  {
    id: 'dict_purity',
    term: 'Material Purity (6 Grades)',
    category: 'Materials & Effects',
    shortTag: 'Cracked → Primordial',
    definition:
      'Every harvested or bought material carries a Purity grade: Cracked (-20%), Impure (-10%), Standard (base), Pure (+15%), Radiant (+35%), or Primordial (+60%). Blacksmith staff can refine Impure ore upward.',
    formulaOrRule: 'Higher Purity boosts Stat Ceiling and Trait Awakening while reducing Slag risk (except volatile Primordial).',
    relatedTerms: ['Ore Refining', 'Material Families'],
  },
  {
    id: 'dict_ignite',
    term: 'Ignite & Blazing Nova',
    category: 'Materials & Effects',
    shortTag: 'Fire Trait',
    definition:
      'Triggered primarily by Embersteel and Cinder Hearts. Applies burning damage over turns in dungeon combat and draws high demand from Pyromancers and the Iron Vanguard.',
    formulaOrRule: 'Base Emergence ~45%–85% depending on Material Purity and Volatile Flux.',
    relatedTerms: ['Embersteel', 'Cinder Heart'],
  },
  {
    id: 'dict_armor_shred',
    term: 'Armor Shred & Brittle Edge',
    category: 'Materials & Effects',
    shortTag: 'Obsidian Signature',
    definition:
      'Obsidian-Iron grants fierce Armor Penetration that bypasses enemy plating, at the risk of rolling a Brittle Edge flaw that wears down durability faster during parries.',
    formulaOrRule: 'Stabilized by quenching with Star-Tallow instead of cold water.',
    relatedTerms: ['Star-Tallow Quench', 'Obsidian-Iron'],
  },
  {
    id: 'dict_chill',
    term: 'Chill Slow & Flash Freeze',
    category: 'Materials & Effects',
    shortTag: 'Frost Trait',
    definition:
      'Imparted by Frostsilver and Frost Marrow cores. Reduces enemy combat initiative and sets up critical Shatter combos when paired with Frostbite Vanguard set bonuses.',
    formulaOrRule: 'High Thermal Shock risk if paired carelessly with Dragon-Coke.',
    relatedTerms: ['Frostbite Vanguard', 'Frostsilver'],
  },
  {
    id: 'dict_siphon',
    term: 'Soul Siphon & Sanguine Grip',
    category: 'Materials & Effects',
    shortTag: 'Lifesteal Trait',
    definition:
      'Derived from Bloodoak, Vein Bloodstone, and Abyssal Heart Shards. Restores Blacksmith HP on weapon strikes during dangerous Biome and Endless Abyss runs.',
    formulaOrRule: 'Core survival trait for solo Abyss exploration beyond Depth 10.',
    relatedTerms: ['Endless Abyss', 'Abyssal Shard'],
  },
  {
    id: 'dict_featherweight',
    term: 'Featherweight Balance',
    category: 'Materials & Effects',
    shortTag: 'Density Reduction',
    definition:
      'Signature effect of Mithril, Whisperwillow, and Astral Silk. Slashes finished item Weight dramatically without sacrificing Defense or Edge sharpness.',
    formulaOrRule: 'Mithril Density = 0.56 vs. Bog Iron 1.00 and Adamant 1.45.',
    relatedTerms: ['Item Weight', 'Mithril'],
  },
  {
    id: 'dict_alloy',
    term: 'Crucible Alloy Smelting',
    category: 'Materials & Effects',
    shortTag: 'Composite Metals',
    definition:
      'Smelting two base metals with a flux inside the Crucible creates composite alloys (e.g. Blazemithril = Embersteel + Mithril) that inherit both parents’ special effects in a single slot.',
    formulaOrRule: 'Requires upgraded Furnace Tiers and Borax/Star-Tallow flux.',
    relatedTerms: ['Borax Flux', 'Dragon-Coke'],
  },

  // COMBAT & WEIGHT
  {
    id: 'dict_weight',
    term: 'Physical Item Weight (kg)',
    category: 'Combat & Weight',
    shortTag: 'Density × Geometry',
    definition:
      'Every crafted item computes physical Weight from your slotted materials’ densities multiplied by the blueprint’s fixed unit counts and volume. No two material mixes weigh the same.',
    formulaOrRule: 'Weight directly governs Combat Stamina Cost, Turn Initiative, Stagger Force, and NPC Buyer Fit.',
    relatedTerms: ['Featherweight Balance', 'Buyer-Fit Pricing'],
  },
  {
    id: 'dict_sets',
    term: 'Equipment Sets & Set Pedestals',
    category: 'Combat & Weight',
    shortTag: 'Combat + Collector Synergy',
    definition:
      'Selected blueprints belong to named Sets (3–5 pieces). Equipping matching pieces grants 2/3/4/5-piece combat powers; placing a complete Set on a Shop Set Pedestal attracts elite Guild buyers for huge profit.',
    formulaOrRule: '+60% to +150% Collector bundle appeal when sold together on a Set Pedestal.',
    relatedTerms: ['Ashwarden Panoply', 'Astral Sovereign Focus'],
  },
  {
    id: 'dict_personal_combat',
    term: 'Personal Exploration & Combat',
    category: 'Combat & Weight',
    shortTag: 'Gathering Path 1',
    definition:
      'Equip your own forged weapons, armor, orbs, shields, and sets to venture into Biomes yourself. Combat uses tactical turns (Strike, Heavy Skill, Guard/Parry, Potion) where material traits fire dynamically.',
    formulaOrRule: 'Harder biomes impose Gear Power and Elemental Ward thresholds.',
    relatedTerms: ['Biomes & Endless Abyss', 'Item Weight'],
  },

  // ECONOMY & AUCTIONS
  {
    id: 'dict_buyer_pricing',
    term: 'Characteristic & Buyer-Fit Pricing',
    category: 'Economy & Auctions',
    shortTag: 'No Fixed Class Multipliers',
    definition:
      'Rarity classes never apply flat gold multipliers. A nimble Rogue pays far more for a light Rare dagger with Venom than for a heavy Epic maul—while an Iron Vanguard Knight bids the opposite.',
    formulaOrRule: 'Offer = Intrinsic Craft Value × Buyer Weight Fit × Trait Match × Relationship Bonus',
    relatedTerms: ['Grand Forge Auction', 'Negotiation'],
  },
  {
    id: 'dict_auction',
    term: 'Grand Forge Auction (Epic+)',
    category: 'Economy & Auctions',
    shortTag: 'Epic · Unique · Legendary · Mysterious',
    definition:
      'Any creation forged at Epic quality or higher can enter the Grand Auction instead of a regular shelf. Wealthy Collectors and Guild Envoys bid competitively, multiplying both gold yield and Total Fame.',
    formulaOrRule: 'Requires Quality Class ≥ Epic (Tier 5+).',
    relatedTerms: ['Total Fame', 'Gilded Cartel'],
  },
  {
    id: 'dict_market_storage',
    term: 'Dynamic Market & Expandable Storage',
    category: 'Economy & Auctions',
    shortTag: 'Gathering Path 2',
    definition:
      'Material prices fluctuate daily with World Events (Border Mobilization, Cave-Ins, Caravan Surpluses). Expanding your Material Silo and Gear Vault lets you buy cheap surpluses and hold partial Sets.',
    formulaOrRule: 'Material Silo (raw inputs) and Gear Vault (finished gear) upgrade independently.',
    relatedTerms: ['World Events', 'Merchants'],
  },

  // NPCS, STAFF & GUILDS
  {
    id: 'dict_npc_relations',
    term: 'Universal NPC Relationships & Fame',
    category: 'NPCs, Staff & Guilds',
    shortTag: 'All 6 Roles',
    definition:
      'Customers, Independent Merchants, Miners, Hunters, Employees, and Guild Envoys all track personal liking scores, personalities, and multi-chapter story arcs. High liking raises your Total Fame and attracts wealthier patrons.',
    formulaOrRule: 'Grows via fair quality/price, on-time deliveries, Gifts, and Discounts.',
    relatedTerms: ['Negotiation', 'Modular Portraits'],
  },
  {
    id: 'dict_negotiation',
    term: 'Price Negotiation & Haggling',
    category: 'NPCs, Staff & Guilds',
    shortTag: 'Risky Bargaining',
    definition:
      'When haggling over sales or expedition fees, NPCs accept higher margins if they like you and your Merchant employee is skilled—but greedy over-bargaining causes rejections that drop liking.',
    formulaOrRule: 'Accept % scales with Relationship Score + Personality + Merchant Skill.',
    relatedTerms: ['Merchants', 'Universal NPC Relationships'],
  },
  {
    id: 'dict_employees',
    term: 'Four Employee Classes',
    category: 'NPCs, Staff & Guilds',
    shortTag: 'Blacksmiths · Merchants · Miners · Hunters',
    definition:
      'Hire, train, equip, and pay daily wages to Blacksmiths (craft & refine with 3-tier XP), Merchants (sell & haggle), Miners (quarry ores/coal/gems), and Hunters (hunt beasts for hides/scales/monster cores).',
    formulaOrRule: 'Unpaid daily wages erode morale and risk desertion or sabotage.',
    relatedTerms: ['Forge Hammers', 'Gathering Path 3'],
  },
  {
    id: 'dict_guild_calibration',
    term: 'Long-Term Guild Calibration',
    category: 'NPCs, Staff & Guilds',
    shortTag: 'Diplomacy & Standards',
    definition:
      'Calibrate enduring pacts with five major Guilds (Iron Vanguard, Crimson Arcanum, Gilded Cartel, Crown Garrison, Shadow Syndicate). Tune craft standards and exclusive supply contracts while managing rival guild friction.',
    formulaOrRule: 'Standing unlocks secret Guild blueprints, Auction bidders, and tax/storage perks.',
    relatedTerms: ['Grand Forge Auction', 'Blueprint Research'],
  },

  // PROGRESSION & ENDLESS
  {
    id: 'dict_mysterious',
    term: 'Mysterious Quality Class',
    category: 'Progression & Endless',
    shortTag: 'Class 8 of 8',
    definition:
      'The pinnacle anomalous tier beyond Legendary. Only triggers during perilous high-risk crafts using Primordial or Abyssal materials, manifesting hidden reality-bending resonance.',
    formulaOrRule: 'Uncapped Auction prestige and unmatched Endless Abyss combat scaling.',
    relatedTerms: ['Abyssal Shard', 'Grand Forge Auction'],
  },
  {
    id: 'dict_endless',
    term: 'Endless Abyss & Master’s Renown',
    category: 'Progression & Endless',
    shortTag: 'No Hard Cap',
    definition:
      'Progression never hits a dead end: Type/Main/Blueprint Mastery scales infinitely, Forge Tools awaken (+1 to +∞), the Endless Abyss descends forever for higher Material Purities, and Master’s Renown offers permanent prestige.',
    formulaOrRule: 'Depth 1 → ∞ · Uncapped XP & Awakening.',
    relatedTerms: ['Material Purity', 'Three-Tier Experience'],
  },
];
