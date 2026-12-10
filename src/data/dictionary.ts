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
  // =========================================================================
  // FORGING & RISK
  // =========================================================================
  {
    id: 'dict_slag',
    term: 'Ruined / Slag',
    category: 'Forging & Risk',
    shortTag: 'Failure State',
    definition:
      'A catastrophic forging failure caused by negative Readiness, under-heated furnace fuel, unmitigated material instability, missed hammer timing, or stacked Risk Modifiers. Ruined gear spawns with fractured geometry, less than half durability, zero emerged traits, zero Fame gain, and sells for far below raw material cost.',
    formulaOrRule:
      'Power Scale ~0.44× · Quality Value Mult = 0.25× · Max Durability = 45% of normal · 0 Fame earned.',
    relatedTerms: ['Readiness Delta', 'Risk Modifiers', 'Furnace Fuels'],
  },
  {
    id: 'dict_readiness',
    term: 'Readiness Delta (XP vs Difficulty)',
    category: 'Forging & Risk',
    shortTag: 'Core Forging Check',
    definition:
      'Before striking the anvil, the forge weighs your Three-Tier Experience (Main up to 200, Type up to 200, Blueprint up to 150), Forge Hammer Tier, Workshop Heat & Temper synergies, and hired Blacksmith quality bonuses against the blueprint’s Difficulty. Positive Readiness lowers Slag risk and opens Epic+ eligibility; negative Readiness sharply raises failure risk.',
    formulaOrRule:
      'Readiness = (MainXP×0.36) + (TypeXP×0.44) + (BlueprintXP×0.28) + (HammerTier×3.6) + Workshop & Staff Bonuses - Difficulty',
    relatedTerms: ['Three-Tier Experience', 'Forge Hammers', 'Luck & Quality Breakthroughs'],
  },
  {
    id: 'dict_three_tier_xp',
    term: 'Three-Tier Experience & Skill Points (SP)',
    category: 'Forging & Risk',
    shortTag: 'Main · Guild · Type · Blueprint',
    definition:
      'Your smithing mastery grows across three forging tracks plus Guild progression: Main Level (global forge intuition, cap 200), Type Level (23 separate weapon, armor, accessory, pickaxe, and tool tracks, cap 200), and Blueprint Level (one pattern, cap 150). Every level-up feeds your shared Skill Points (SP) pool: Main grants 1 + floor(Lv/25) SP, Guild grants 1 + floor(GuildLv/5) SP, Type grants +5 SP, and Blueprint grants +2 SP.',
    formulaOrRule:
      'Main SP = 1 + floor(Lv/25) · Guild SP = 1 + floor(GuildLv/5) · Type +5 SP · Blueprint +2 SP.',
    relatedTerms: ['Readiness Delta', '88-Node Player Skill Tree & Reset Rules', 'Research Workstation, Queue & Tech Tree'],
  },
  {
    id: 'dict_uncertainty',
    term: 'Class-Dependent Forecast & Appraisal Skill',
    category: 'Forging & Risk',
    shortTag: 'Skill-Scaled Per-Tier Bands',
    definition:
      'Before striking the anvil, the Forge Simulator projects separate outcomes for every Quality Class you can roll (Ruined through Mysterious)—listing each class’s probability %, Min–Max Primary Stat, and Est. Gold value. How tight those Min–Max bands are depends on your Smith Appraisal Precision Skill (0–100), grown from Main XP, Type XP, Blueprint XP, Forge Hammer Tier, and hired Blacksmiths: novices see hazy guesses on Unique–Mysterious tiers, while master smiths narrow bands to crisp ±2–4% margins.',
    formulaOrRule:
      'Appraisal Skill = MainXP×0.24 + TypeXP×0.34 + BlueprintXP×0.26 + HammerTier×2.5 + BlacksmithBonus · Margin narrows from ±34% down to ±2%.',
    relatedTerms: ['Quality Classes', 'Three-Tier Experience', 'Forge Hammers'],
  },
  {
    id: 'dict_fixed_slots',
    term: 'Structural Slots, Specialized Sockets & Free Mixing',
    category: 'Forging & Risk',
    shortTag: 'Blueprint Geometry & Sockets',
    definition:
      'Blueprints define 2 to 6 slots with fixed unit quantities. Starter blueprints contain only basic structural slots (Metal, Wood, Hide), keeping rare monster affixes dormant. Researched Apprentice+ blueprints unlock Specialized Sockets—Monster Core Sockets, Gemstone Inlays, and Runic Channels—needed to awaken high-tier RPG affixes like +Fire Damage, Lifesteal %, Cast Speed %, and Rare Drop %. Within each compatible family, mix materials freely to shape weight and stats.',
    formulaOrRule:
      'Starter = Structural Only · Apprentice+ = Specialized Sockets (Monster Core, Gemstone Inlay, Runic Channel).',
    relatedTerms: ['Blueprint Stat Ceilings & Quality Caps', 'Crucible Alloy Smelting', 'Blueprint Research'],
  },
  {
    id: 'dict_stat_ceilings_caps',
    term: 'Blueprint Stat Ceilings & Quality Caps',
    category: 'Forging & Risk',
    shortTag: 'Why Research Matters',
    definition:
      'Every blueprint enforces a hard Stat Ceiling and a Maximum Quality Class cap so Starter gear cannot scale infinitely even with mythic alloys (e.g. Starter Copper Pickaxe caps at 18 Mining Power and cannot enter deep veins). Starter caps at Uncommon/Rare, Apprentice at Rare, Journeyman unlocks Epic (Grand Auction!), Veteran unlocks Legendary, and Master/Mythic unlocks Mysterious—while Epic+ breakthroughs multiply past baseline ceilings.',
    formulaOrRule:
      'Max Quality: Starter (Rare) · Apprentice (Rare) · Journeyman (Epic) · Veteran (Legendary) · Master/Mythic (Mysterious).',
    relatedTerms: ['Quality Classes (9 Tiers)', 'Research Workstation, Queue & Tech Tree', 'Grand Forge Auction (Epic+)'],
  },
  {
    id: 'dict_risk_mods',
    term: 'Risk Modifiers',
    category: 'Forging & Risk',
    shortTag: 'Optional Gamble',
    definition:
      'Four pre-forge techniques you can toggle before striking: Over-Temper (+14 Ceiling / +15% Slag), Volatile Flux (+10 Ceiling / +28% Traits / +18% Slag), Thin-Edge Hollow Core (-15% Weight / +12% Slag), and Abyssal Oil Quench (+20 Ceiling / +35% Traits / +24% Slag). Stack them when hunting Epic–Mysterious breakthroughs.',
    formulaOrRule:
      'Risk Modifiers stack additively on Quality Ceiling, Trait Odds, and Slag Risk.',
    relatedTerms: ['Mysterious Quality Class', 'Ruined / Slag', 'Quench Baths'],
  },
  {
    id: 'dict_fuel_flux',
    term: 'Furnace Fuels, Heat Window & Fluxes (Purity-Scaled)',
    category: 'Forging & Risk',
    shortTag: 'Thermal Control & Quality',
    definition:
      'Every slotted material has an Optimal Heat rating, and Fuel/Flux/Quench consumables each carry Purity grades (Cracked → Primordial). Mirefen Dried Peat (46°), Hardwood Charcoal (55°), Deep-Seam Coal (82°), Dragon-Coke (100°), and World-Forge Soul Coal (116°, +12 Quality Ceiling) scale with Fuel Purity (-6° Cracked up to +16° Primordial, plus -6% Slag & 0.82× Forge Time). Limestone (-5% Slag), Borax (-12% Slag), and Nether-Vein Sulfur (-16% Slag, +8% Fire/Armor Pen) scale from 0.72× to 1.85× strength by Flux Purity. Hover any material in the Stone Hearth Forge to inspect its exact forging effects.',
    formulaOrRule:
      'Fuel Units = ceil(Difficulty / 28) · Purity shifts Fuel Heat (-6° to +16°), Slag (+4% to -6%), and Flux Power (0.72×–1.85×).',
    relatedTerms: ['Quench Baths & Execution Timing', 'Material Purity (6 Grades)', 'Crucible Alloy Smelting (6 Composites)'],
  },
  {
    id: 'dict_quench_timing',
    term: 'Quench Baths & Execution Timing',
    category: 'Forging & Risk',
    shortTag: 'Crack Guard · Traits · Purity',
    definition:
      'After shaping the metal, your Quench medium cools the piece and locks in traits: Cold Brine (+4% crack guard, +5% traits), Tempering Oil (+9% crack guard, +9% traits), Star-Tallow (+15% crack guard, +16% traits), and Glacial Amber Oil (+20% crack guard, +24% traits, -10° overheat relief). Quench Purity scales effectiveness from 0.74× (Cracked) up to 1.75× (Primordial). Tempering Oil, Star-Tallow, and Glacial Amber all cut Obsidian micro-chip risk. Your Execution Skill (0–100) also shifts Slag threshold and Quality Score.',
    formulaOrRule:
      'Quench Power scales 0.74×–1.75× by Purity · Adjusted Slag = Base Slag + (55 - ExecutionSkill) × 0.42.',
    relatedTerms: ['Furnace Fuels, Heat Window & Fluxes (Purity-Scaled)', 'Armor Shred & Obsidian Micro-Chip', 'Quality Classes (9 Tiers & Non-Linear Jumps)'],
  },
  {
    id: 'dict_quality_classes',
    term: 'Quality Classes (9 Tiers & Non-Linear Jumps)',
    category: 'Forging & Risk',
    shortTag: 'Ruined → Mysterious',
    definition:
      'Every forge attempt rolls across 9 tiers driven by Three-Tier XP, Forge Hammer Tier, Tempering, Risks, and Luck—with steep, non-linear jumps in both power and value between consecutive classes. Common (1.0× val), Uncommon (1.55×), Rare (2.5×), and Very Rare (4.2×) form reliable progression. Epic (2.58× power, 1.75× ceiling breakthrough, 11.0× val) is a massive leap over Very Rare, Unique (3.72× power, 26.0× val) jumps hugely again, Legendary (5.52× power, 70.0× val) is worth heavy investment, and Mysterious (8.10× power, 175.0× val) is a true miracle.',
    formulaOrRule:
      'Value Mults: 0.25× Ruined · 1.0× Common · 1.55× Uncommon · 2.5× Rare · 4.2× Very Rare · 11× Epic · 26× Unique · 70× Legendary · 175× Mysterious.',
    relatedTerms: ['Blueprint Stat Ceilings & Quality Caps', 'Luck & Quality Breakthroughs', 'Grand Forge Auction (Epic+)'],
  },
  {
    id: 'dict_forge_luck',
    term: 'Luck & Quality Breakthroughs',
    category: 'Forging & Risk',
    shortTag: '5th Quality Driver',
    definition:
      'Craft Mastery (3-Tier XP, Tools, Tempering, and Risks) sets your floor and unlocks higher-tier thresholds, but Luck is the decisive multiplier that makes lightning strike for Epic, Unique, Legendary, and Mysterious rolls. In Workshop Mode, Luck (0–100) rises from equipped Jewelry/Orbs/Epic+ gear, Arcane Pedestals displaying masterworks in your 3D shop, Realm Fame, Guild standing, Star-Tallow/Glacial Amber Quenches, and Volatile/Abyssal catalysts.',
    formulaOrRule:
      'Luck Multiplier = 0.20× (0 Luck) up to 2.10× (100 Luck) on rare breakthroughs · Also trims Slag by up to -6%.',
    relatedTerms: ['Quality Classes', 'Mysterious Quality Class', 'Quench Baths'],
  },
  {
    id: 'dict_research',
    term: 'Research Workstation, Queue & 360° Radial Tech Tree',
    category: 'Forging & Risk',
    shortTag: '23 Radial Spokes × Gold & SP',
    definition:
      'You begin with 5 Starter Blueprints and unlock the full blueprint constellation across 23 radiating equipment spokes (including Veteran+ Rings, Bracelets & Necklaces) through the 360° Radial Research Tech Tree (Drafting Desk [R] or Blueprints view). Non-starter nodes require Main/Type Levels, parent Rare+/Epic+ mastery, Gold, and Skill Points (SP: 4 SP Apprentice → 42 SP Mythic). Effort advances day-by-day without instant time-skips.',
    formulaOrRule:
      'Effort/Day = (18 × DeskFocus) + Blacksmith Effort + (Arcanum × 0.2) + Skill Bonuses · Cancel refunds 50% Gold & SP (Active) / 80% (Queued).',
    relatedTerms: ['Three-Tier Experience & Skill Points (SP)', '88-Node Player Skill Tree & Reset Rules', 'Workshop Floor Layout'],
  },
  {
    id: 'dict_player_skill_tree',
    term: '88-Node Player Skill Tree & Reset Rules',
    category: 'Forging & Risk',
    shortTag: '4 Branches · 592 Total SP',
    definition:
      'Spend shared Skill Points (SP) across 88 radial skill nodes (22 per branch, 592 SP total) in 4 branches: Forging Mastery (heat, Slag control, power, quality odds, craft speed), Commerce & Guilds (commission gold, Grand Auctions, shop discounts, Fame, Customer patience), Scholar & Drafting (strictly faster research effort, duration cuts, research Gold/SP discounts, larger queue capacity, and XP gain %), and Expedition & Survival (squad/solo yield, rare & gem drops, hazard guard, and gear durability).',
    formulaOrRule:
      'Reset Gold Cost = 75 + (SpentSP ^ 1.55) × 14 (0g if 0 spent) · Refunds 100% spent SP and NEVER resets unlocked blueprints.',
    relatedTerms: ['Three-Tier Experience & Skill Points (SP)', 'Research Workstation, Queue & 360° Radial Tech Tree'],
  },
  {
    id: 'dict_workshop_synergies',
    term: 'Workshop Floor Layout & Spatial Synergies',
    category: 'Forging & Risk',
    shortTag: '8×8 Grid Adjacency',
    definition:
      'Where you place stations in the 3D Workshop Planner directly modifies forging and business math. Furnaces near Anvils (≤1.5 tiles) grant +12% Heat Retention; Quenches near Anvils grant +10% Temper Precision; Silos near Hearths (≤2.1 tiles) grant +15% Hauling Savings (up to 45%); Quiet Desks (≥2.5 tiles from Anvils) give +15% Research Speed (-10% if noisy); South Shelves/Pedestals (z ≥ 5) add +18% Shop Traffic.',
    formulaOrRule:
      'Heat Retention & Temper Precision raise Quality & cut Slag; Quiet Desks lower Research Gold & raise Effort/Day.',
    relatedTerms: ['Readiness Delta', 'Blueprint Research', 'Equipment Sets'],
  },

  // =========================================================================
  // MATERIALS & EFFECTS
  // =========================================================================
  {
    id: 'dict_scarcity_tiers',
    term: 'Tiered Material Scarcity (3 Shop Tiers)',
    category: 'Materials & Effects',
    shortTag: 'Shop vs Expeditions',
    definition:
      'All 87 materials across 6 families follow three strict economic tiers so Expeditions and World Entities remain the smartest supply line. Tier 1 Basic materials (Copper, Bog Iron, Ashwood, Boarhide, Charcoal, Peat, Limestone, Brine) are always sold in town at a steep 3.4× markup fallback. Tier 2 Mid-Tier materials rotate only 4 items at 3.8× markup with 2–4 unit stock caps. Tier 3 Boss, Super Rare, Mythic Artifact, and Crucible alloys are completely unavailable in shops.',
    formulaOrRule:
      'Tier 1 = 3.4× Fallback · Tier 2 = 4 Rotated Items (2–4 cap, 3.8×) · Tier 3 = World Entities / Expeditions / Crucible Only.',
    relatedTerms: ['Material Rarity Tiers, Difficulty & Requirements', '16 World Biomes, Hazards & Squad Expeditions', 'Crucible Alloy Smelting (6 Composites)'],
  },
  {
    id: 'dict_rare_materials',
    term: 'Material Rarity Tiers, Difficulty & Requirements',
    category: 'Materials & Effects',
    shortTag: '87 Materials · 6 Families · 6 Rarities',
    definition:
      'Every material across all 6 families (Metals & Alloys, Hardwoods & Shafts, Hides & Scales, Monster Cores, Gemstones & Runes, and Forge Fuels & Fluxes) displays a Rarity Tier (Common → Mythic Artifact), Obtain Difficulty (1–100), explicit gathering/smelting Requirements, stat & elemental Effects, and clickable links to exact World Entities. Hover any material card inside the Stone Hearth Forge to see its live stat & forging effects.',
    formulaOrRule:
      '87 Total Materials across 6 Families · Rarity scales Stat Weight, Elemental Affinity, Heat Demand, and Instability risk.',
    relatedTerms: ['World Entities, Mobs, Bosses & Ore Veins', 'Tiered Material Scarcity (3 Shop Tiers)', 'Crucible Alloy Smelting (6 Composites)'],
  },
  {
    id: 'dict_purity',
    term: 'Material Purity (6 Grades · Ore & Fuel/Flux/Quench)',
    category: 'Materials & Effects',
    shortTag: 'Cracked → Primordial',
    definition:
      'Every unit in your Material Silo—including Metals, Woods, Cores, Gems, Fuels, Fluxes, and Quenches—is tracked by Purity grade: Cracked (0.8× stats, +22% Slag), Impure (0.9× stats, +10% Slag), Standard (1.0×), Pure (1.15× stats, -6% Slag, +12% Traits), Radiant (1.35× stats, -10% Slag, +24% Traits), and Primordial (1.60× stats, +8% volatility, +35% Traits). Pure+ Fuels, Fluxes, and Quenches also boost thermal ceiling, slag damping, and forge speed.',
    formulaOrRule:
      'Purity scales Equipment Power & Trait Emergence, plus Fuel Heat (-6° to +16°), Flux Power (0.72×–1.85×), and Quench Guard (0.74×–1.75×).',
    relatedTerms: ['Ore & Material Purity Refining', 'Furnace Fuels, Heat Window & Fluxes (Purity-Scaled)', 'Mysterious Quality Class (Tier 8)'],
  },
  {
    id: 'dict_ore_refining',
    term: 'Ore & Material Purity Refining',
    category: 'Materials & Effects',
    shortTag: '1-Day Silo Upgrade',
    definition:
      'Use the Workshop Refining bench in the Materials view to upgrade any non-fuel Silo stock one Purity step higher (Cracked → Impure → Standard → Pure → Radiant → Primordial). Lower purities burn Hardwood Charcoal; upgrading Pure or Radiant batches requires Deep-Seam Coal. Refining finishes automatically when you End the Day.',
    formulaOrRule:
      'Fuel Cost = ceil(BatchQty / 2) Charcoal or Deep-Seam Coal · Completes in 1 Day.',
    relatedTerms: ['Material Purity', 'Daily Upkeep', 'Material Silo'],
  },
  {
    id: 'dict_alloy',
    term: 'Crucible Alloy Smelting (6 Composites)',
    category: 'Materials & Effects',
    shortTag: 'Composite Metals',
    definition:
      'Combine refined base metals, flux, and fuel inside the Crucible to create 6 composite alloys: High-Carbon Steel, Blazemithril, Glacial Obsidian-Iron, Solar Orichalcum Alloy (Orichalcum + Embersteel + Sunstone + Dragon-Coke), Astral Adamant (Adamant + Star-Iron + Star-Tallow + Dragon-Coke), and pinnacle Chrono-Void Titanium (Celestial Iridium + Astral Adamant + Void Opal + World-Forge Soul Coal).',
    formulaOrRule:
      'Crucible Power = (Furnaces×1) + (Crucibles×2) · Solar Orichalcum & Astral Adamant need Power ≥ 2; Chrono-Void needs Power ≥ 3.',
    relatedTerms: ['Tiered Material Scarcity', 'Workshop Floor Layout', 'Material Rarity Tiers, Difficulty & Requirements'],
  },
  {
    id: 'dict_ignite',
    term: 'Ignite & Fire Resonance',
    category: 'Materials & Effects',
    shortTag: 'Fire Element',
    definition:
      'Slotting Embersteel, Blazemithril, Cinder Heart, Drake Carapace, or Sunstone builds Fire elemental affinity. High Fire affinity awakens flat Fire Elemental Damage, raises Critical Damage %, boosts Magic Power, and draws eager bids from Crimson Arcanum Mages and Iron Vanguard captains.',
    formulaOrRule:
      'Cinder Heart gives highest Fire weighting (18×Purity) · Fuels +14%×Purity Crit Damage.',
    relatedTerms: ['Lightning, Venom & Stun', 'Buyer-Fit Pricing', 'Equipping Boss Cores'],
  },
  {
    id: 'dict_chill',
    term: 'Chill Slow & Frost Resonance',
    category: 'Materials & Effects',
    shortTag: 'Ice Element',
    definition:
      'Imparted by Frostsilver, Glacial Obsidian-Iron, and Frost Marrow cores. Builds Ice elemental damage, +5%×Purity Crit Chance, and Magic Power while unlocking shatter combos when paired with Frostbite Vanguard set bonuses.',
    formulaOrRule:
      'Frost Marrow grants 17×Purity Ice weight · Glacial Obsidian merges Frost with +32% Armor Pen.',
    relatedTerms: ['Crucible Alloy Smelting', 'Equipment Sets', 'Armor Shred'],
  },
  {
    id: 'dict_lightning_venom_stun',
    term: 'Lightning, Venom, Bleed & Stun Affixes',
    category: 'Materials & Effects',
    shortTag: 'Status & Elemental Affixes',
    definition:
      'Beyond Fire and Ice, monster parts and dense alloys add specialized RPG affixes: Storm Gland drives Lightning damage, Attack Speed, and Stun %; Venom Sac and Basilisk Hide add Poison damage, Bleed, and Crit; Titan Spark, Adamant, Ironbark, and Bronze build Stun Chance (up to 45%); High-Carbon Steel and Bloodstone add Bleed Damage; Garnet spikes Crit Chance and Crit Damage.',
    formulaOrRule:
      'Highest elemental score among Fire/Ice/Lightning/Poison/Arcane determines the item’s Elemental Damage type.',
    relatedTerms: ['Classic RPG Item Stats', 'Ignite', 'Soul Siphon'],
  },
  {
    id: 'dict_armor_shred',
    term: 'Armor Shred & Obsidian Micro-Chip',
    category: 'Materials & Effects',
    shortTag: 'Penetration Trade-Off',
    definition:
      'Obsidian-Iron and Glacial Obsidian add +14%×Purity Armor Penetration to pierce heavy enemy plating. Raw Obsidian-Iron lowers base Durability (-14) and carries a 35% chance to roll a Minor Obsidian Micro-Chip flaw unless stabilized with Tempering Oil or Star-Tallow Quench (cutting chip odds to 8%).',
    formulaOrRule:
      'Armor Pen caps at 75% · Star-Tallow or Tempering Oil reduces Obsidian flaw chance by 77%.',
    relatedTerms: ['Quench Baths', 'Crucible Alloy Smelting', 'Gear Durability'],
  },
  {
    id: 'dict_siphon',
    term: 'Soul Siphon & Lifesteal',
    category: 'Materials & Effects',
    shortTag: 'HP Recovery Affix',
    definition:
      'Forged from Bloodoak, Vein Bloodstone, and Abyssal Heart Shards. Grants Lifesteal % (up to 20% capped) on weapon and arcane focus strikes, restoring your health during tough Biome battles and solo Endless Abyss runs.',
    formulaOrRule:
      'Bloodoak/Bloodstone = +4%×Purity Lifesteal · Abyssal Heart Shard = +9%×Purity Lifesteal.',
    relatedTerms: ['Player Loadout & Biome Combat', 'Endless Abyss', 'Classic RPG Item Stats'],
  },
  {
    id: 'dict_featherweight',
    term: 'Featherweight Balance & Material Density',
    category: 'Materials & Effects',
    shortTag: 'Density Trade-Off',
    definition:
      'Every material has a physical Density rating. Ultra-light materials like Mithril (0.56), Whisperwillow, and Astral Silk slash finished Weight, boost Attack/Cast Speed (+0.12 to +0.14), and raise Crit %. Dense metals (≥1.10 like Adamant at 1.45) boost Durability (+16×Purity) and Armor Pen (+5) while slowing swing speed slightly.',
    formulaOrRule:
      'Density ≤ 0.72 = Speed & Crit bonus · Density ≥ 1.10 = Durability & Armor Pen bonus.',
    relatedTerms: ['Physical Item Weight', 'Crucible Alloy Smelting', 'Buyer-Fit Pricing'],
  },
  {
    id: 'dict_enchantment_gems',
    term: 'Enchantment Gems (Lv I–IV) & Gemcutting Altar',
    category: 'Materials & Effects',
    shortTag: '25 RPG Stats · Mob Drops Only',
    definition:
      'Every RPG stat has a dedicated percentage-scaling (%) Enchantment Gem across 4 upgradeable levels (Lv I–IV), never sold in town shops. Slaying biome mobs and bosses can rarely drop gems directly at Lv I–IV—higher tiers are dramatically rarer (Mobs: 91% Lv I, 7.5% Lv II, 1.3% Lv III, 0.2% Lv IV; Bosses: 74% Lv I, 20% Lv II, 5% Lv III, 1% Lv IV). Place the Arcane Gemcutting & Socketing Altar from Borin’s Furniture Shop to merge 2 identical gems (+1 Lv) and socket Veteran (2), Master (4), or Mythic (6) crafted gear.',
    formulaOrRule:
      'All 25 Gems grant % bonuses · Socket Caps: Veteran = 2 · Master = 4 · Mythic = 6 · Merge = 2 Identical Gems → +1 Lv.',
    relatedTerms: ['Rings, Bracelets & Necklaces (Veteran+ Gem Vessels)', 'Player Loadout, 16 Biomes & Biome Travel Store', 'Classic RPG Item Stats (6 Categories)'],
  },

  // =========================================================================
  // COMBAT & WEIGHT
  // =========================================================================
  {
    id: 'dict_rpg_stats',
    term: 'Classic RPG Item Stats (6 Categories)',
    category: 'Combat & Weight',
    shortTag: 'Intuitive Itemization',
    definition:
      'Every forged piece rolls clear RPG stats matching its category: Weapons (Attack Power, Attack Speed, Crit %, Crit Dmg %, Armor Pen, Range); Magic Focuses (Magic Power, Cast Speed, Mana Cap & Regen); Armor (Defense, Magic Resist, Max HP, Dodge/Move %); Shields (Defense, Block % & Block Power); Pickaxes (Mining Power, Gather Yield %, Rare Drop %); Forge Hammers (Crafting Speed %, Quality Bonus %). Veteran+ gear and Rings/Bracelets/Necklaces can also socket any of the 25 Enchantment Gems.',
    formulaOrRule:
      'Weapon DPS = AttackPower × AttackSpeed × CritFactor · Socketed Gems add % boosts to matching stats & gold value.',
    relatedTerms: ['Enchantment Gems (Lv I–IV) & Gemcutting Altar', 'Rings, Bracelets & Necklaces (Veteran+ Gem Vessels)', 'Physical Item Weight'],
  },
  {
    id: 'dict_gem_accessories',
    term: 'Rings, Bracelets & Necklaces (Veteran+ Gem Vessels)',
    category: 'Combat & Weight',
    shortTag: '3 Equippable Accessory Slots',
    definition:
      'Rings, Bracelets, and Necklaces are dedicated stat-customization vessels whose blueprints begin strictly at Veteran tier (2 gem slots), ascending through Master (4 slots) and Mythic (6 slots). When forged, they roll minimal innate baseline stats (3–16 Magic Power) so their true power comes from socketing percentage-scaling Enchantment Gems at the Gemcutting Altar to amplify your entire equipped loadout. You can wear a Ring, Bracelet, and Necklace simultaneously in your 6-slot Player Loadout.',
    formulaOrRule:
      'Unlocked at Veteran/Master/Mythic only · Socketed % Gems scale your equipped Weapon, Armor, Pickaxe & Loadout stats.',
    relatedTerms: ['Enchantment Gems (Lv I–IV) & Gemcutting Altar', 'Player Loadout, 16 Biomes & Biome Travel Store', 'Luck & Quality Breakthroughs'],
  },
  {
    id: 'dict_personal_combat',
    term: 'Player Loadout, 16 Biomes & Biome Travel Store',
    category: 'Combat & Weight',
    shortTag: '6 Gear Slots · Wayfarer Portal',
    definition:
      'Equip your forged Weapon/Staff, Body Armor, Offhand, plus Ring, Bracelet, and Necklace across 6 Player Loadout slots and visit the Wayfarer’s Biome Travel Gate ([J] or Town Plaza South-East) to raid all 16 Biomes (Guild Lv 1–44+). Slaying biome mobs and bosses awards Materials (across 6 Purity grades), Gold, Fame, Main XP, and scarce Lv I–IV Enchantment Gems.',
    formulaOrRule:
      '6 Loadout Slots contribute Atk/Mag, Def, Armor Pen, Mining Power & Rare Drop % · Bosses have boosted Lv II–IV Gem drop weights.',
    relatedTerms: ['Rings, Bracelets & Necklaces (Veteran+ Gem Vessels)', 'Enchantment Gems (Lv I–IV) & Gemcutting Altar', 'Paid Worker Expeditions'],
  },

  // =========================================================================
  // ECONOMY & AUCTIONS
  // =========================================================================
  {
    id: 'dict_buyer_pricing',
    term: 'Characteristic & Buyer-Fit Pricing',
    category: 'Economy & Auctions',
    shortTag: '3 RPG Buyer Archetypes',
    definition:
      'Items have no flat arbitrary price—value derives from RPG combat output (DPS/Toughness/Tool Power) × Quality Multiplier × remaining Durability × Active Market Event. Three guild buyers bid differently: Warriors pay +28% for high Attack/Defense/Block/Stun; Rogues pay +32% for speed/Crit/Dodge/Bleed; Mages pay +36% for Magic Power/Cast Speed/Mana/Elemental gear (penalizing mismatches -10% to -15%).',
    formulaOrRule:
      'Offer = BaseRPGValue × QualityMult × DurabilityRatio × MarketEventMult × ArchetypeFit.',
    relatedTerms: ['Classic RPG Item Stats (6 Categories)', 'Grand Forge Auction (Epic+)', 'Dynamic Market Events'],
  },
  {
    id: 'dict_auction',
    term: 'Grand Forge Auction (Epic+)',
    category: 'Economy & Auctions',
    shortTag: 'Epic · Unique · Legendary · Mysterious',
    definition:
      'Any creation forged at Epic, Unique, Legendary, or Mysterious quality qualifies for the Grand Forge Auction instead of standard shelf sales. Guild Envoys and elite collectors compete aggressively, stacking 1.55× (Epic), 2.10× (Unique), 2.85× (Legendary), and 4.00× (Mysterious) auction multipliers atop their massive non-linear quality values plus huge Realm Fame surges.',
    formulaOrRule:
      'Requires Quality ≥ Epic (Journeyman+ Blueprint) · Auction Payout = EstValue × (1.55× to 4.00×) × Traffic × Event.',
    relatedTerms: ['Quality Classes (9 Tiers & Non-Linear Jumps)', 'Dynamic Market Events', 'Universal NPC Relationships & Fame'],
  },
  {
    id: 'dict_market_events',
    term: 'Dynamic Market Events',
    category: 'Economy & Auctions',
    shortTag: 'Multi-Day Supply & Demand',
    definition:
      'Instead of predictable price waves, 5 multi-day Market Events reshape the economy: Border Mobilization (5d: swords/armor +60% sell, iron/steel/coal +55% cost), Deep-Seam Cave-In (4d: ores +65%, Miner risk +12%, pickaxes +45% sell), Caravan Surplus (3d: woods/hides/charcoal -35%), Arcanum Convergence (4d: orbs/staves/auctions +50%, +35% Fame), and Frostpeak Blizzard (4d: frost gear scarce, fire/cloaks surge).',
    formulaOrRule:
      'Each Market Event rotation also refreshes the 4 capped Tier 2 rare materials in the town shop.',
    relatedTerms: ['Tiered Material Scarcity', 'Daily Upkeep', 'Buyer-Fit Pricing'],
  },
  {
    id: 'dict_daily_ledger',
    term: 'Daily Upkeep, Payroll & End-of-Day Ledger',
    category: 'Economy & Auctions',
    shortTag: 'Recurring Expenses',
    definition:
      'Ending the day settles your workshop ledger automatically. You pay daily wages for all hired staff plus Hearth Fuel Upkeep (12g + 6g per Furnace/Crucible—cut by 55% if 1 Hardwood Charcoal is burned from your Silo), while Merchants earn passive floor sales (14g + 6g/level). Research Effort and Ore Refining tick forward, and running short of gold triggers a Low-Treasury Warning (-10 worker morale).',
    formulaOrRule:
      'Net Cashflow = (Gear/Material Sales + Merchant Floor Sales) - (Staff Wages + Hearth Fuel).',
    relatedTerms: ['Four Employee Classes', 'Blueprint Research', 'Ore & Material Purity Refining'],
  },
  {
    id: 'dict_trade_taxes',
    term: 'Guild Trade Tax & Fee Discounts',
    category: 'Economy & Auctions',
    shortTag: 'Cartel + Garrison Perk',
    definition:
      'Building standing with The Gilded Cartel and Crown Garrison lowers external shop material costs and raises contract/sale margins. Every 10 combined standing points between Cartel and Garrison grants -1% trade tax overhead up to a 25% discount.',
    formulaOrRule:
      'Trade Tax Discount = min(25%, floor((CartelStanding + GarrisonStanding) / 10)).',
    relatedTerms: ['Five Guilds', 'Guild Contracts', 'Tiered Material Scarcity'],
  },
  {
    id: 'dict_market_storage',
    term: 'Owned-Only Storage Chest, Silo & Gear Vault',
    category: 'Economy & Auctions',
    shortTag: 'Purity & Armory Storage',
    definition:
      'Your Workshop Storage Chest displays only the materials you actually own (qty > 0) along with exact per-Purity unit counts across all 6 grades (Cracked through Primordial), keeping unowned catalog items out of the way. Your Finished Gear Vault holds crafted and purchased equipment for multi-item commissions, crew assignment, personal combat loadout, shop shelves, repairs, guild contracts, or auctions.',
    formulaOrRule:
      'Storage Chest & Refining Bench filter strictly to Owned Stock > 0 · Vault items track Durability, Weight & RPG Stats.',
    relatedTerms: ['Material Purity', 'Gear Durability', 'Gear Feedback Loop'],
  },
  {
    id: 'dict_detailed_commissions',
    term: 'Detailed Multi-Item Commissions & Buyer Classes',
    category: 'Economy & Auctions',
    shortTag: '1–3 Units · Exact Specs',
    definition:
      'Every visiting shop customer places a detailed commission naming their expected RPG Class (Warrior, Rogue, Mage, Paladin, Ranger, or Miner Captain), exact Blueprint, required quantity (1 to 3 items), minimum Quality tier, minimum Primary Stat, minimum Durability, optional Weight cap, and optional Desired Element. Delivering matching gear earns per-item gold (+25% for exact blueprint matches) plus a multi-item Completion Bonus and Fame.',
    formulaOrRule:
      'Deliverable only if Type/Blueprint, Quality, Primary Stat, Durability, Weight & Element checks all pass.',
    relatedTerms: ['Customer Stay Timer', 'Characteristic & Buyer-Fit Pricing', 'Finished Gear Vault'],
  },
  {
    id: 'dict_customer_stay_timer',
    term: 'Persistent Shop Customer & 1-Hour Stay Timer',
    category: 'Economy & Auctions',
    shortTag: '60m Window Across Tabs',
    definition:
      'The visiting customer at your counter persists in global workshop state—switching to the Forge Bench, Blueprints Tech Tree, or Materials never despawns or replaces them. Each customer waits for 1 in-game hour (60 minutes) before departing for the next patron, giving you time to inspect specs, craft their weapons, and return to deliver.',
    formulaOrRule:
      'Default Stay = 60 in-game minutes · Chat (+5m) and Gift Ale (+10m) extend stay up to 60m.',
    relatedTerms: ['Time Speed Controls', 'Detailed Multi-Item Commissions', 'Chat & Gift Limits'],
  },

  // =========================================================================
  // NPCS, STAFF & GUILDS
  // =========================================================================
  {
    id: 'dict_employees',
    term: 'Four Employee Classes & Morale',
    category: 'NPCs, Staff & Guilds',
    shortTag: 'Blacksmiths · Merchants · Miners · Hunters',
    definition:
      'Recruit rotating candidates and pay daily wages to four worker classes: Blacksmiths (boost forge speed/quality and daily Research Effort), Merchants (generate passive daily floor sales and boost haggling), Miners (quarry ores, coal, and gems), and Hunters (harvest hides, rare woods, and monster cores). Timely payroll raises morale (+2/day); missed payroll drops morale (-10/day).',
    formulaOrRule:
      'Merchants earn (14 + 6×Level)g passive sales/day · Workers level up every 100 XP (+4g daily wage).',
    relatedTerms: ['Daily Upkeep', 'Paid Worker Expeditions', 'Gear Feedback Loop'],
  },
  {
    id: 'dict_expeditions',
    term: '16 World Biomes, Travel Distance & Squad Expeditions',
    category: 'NPCs, Staff & Guilds',
    shortTag: '4 Tiers · Own vs External Charter',
    definition:
      'All Hunting and Mining raids operate across 16 escalating Biomes across 4 Tiers: Borderlands (2h–8h travel, 45g–420g), Deep Frontier (12h–24h travel, 1.2k–6.5k), High-Hazard (32h–56h travel, 14k–48k), and Abyss & Rift (72h–144h travel, 95k–260k). Dispatch your Own Guild Squad (earns crew XP, risks injury & gear wear) or hire an External Guild Charter (2.20×–2.50× upfront gold, discounted up to -30% by Standing, 100% loot kept, 0% crew injury & 0 gear wear).',
    formulaOrRule:
      'Total Raid Time = Fixed Round-Trip Travel (0 Loot) + On-Site Cycles · External Charters take 0% material cut.',
    relatedTerms: ['4 Employee Ranks & Provision Tiers', 'World Entities, Mobs, Bosses & Ore Veins', 'Five Guilds & Standing Calibration'],
  },
  {
    id: 'dict_expedition_odds',
    term: '4 Employee Ranks, Provision Trade-Off & Charters',
    category: 'NPCs, Staff & Guilds',
    shortTag: 'Travel Saved vs Supply/Drop',
    definition:
      'Hired crew progress through 4 Ranks: Rookie (Lv 1–10), Seasoned (Lv 11–22), Veteran (Lv 23–35), and Guild Master (Lv 36+). Choose 4 Provision Tiers: Light Scout (4h on-site, 1.00× supply/drop, no Bosses), Standard Kit (12h), Extended Caravan (24h, +65% Boss/Rare weight), or Grand Siege (48h, ~1.27× supply/drop, +140% Boss/Rare weight, +20% carry haul, -28% wear). On distant 3–6 day biomes, larger sieges save days of dead travel time for a modest supply premium.',
    formulaOrRule:
      'Grand Siege delivers 12× Light Scout cycles per trip at ~1.27× supply/drop · Standing grants up to -30% Charter fee.',
    relatedTerms: ['16 World Biomes, Travel Distance & Squad Expeditions', 'World Entities, Mobs, Bosses & Ore Veins', 'Five Guilds & Standing Calibration'],
  },
  {
    id: 'dict_world_entities',
    term: 'World Entities, Mobs, Bosses & Ore Veins',
    category: 'NPCs, Staff & Guilds',
    shortTag: 'Levels · Hardness · Drop Rates',
    definition:
      'Every monster, apex boss, harvest node, and mineral deposit across all 16 Biomes displays custom iconography, exact Combat Level (Mobs & Bosses) or Vein Hardness (Ores & Gems), Spawn Weight %, minimum depth cycle, and exact per-drop % rates. Higher-tier veins like Mithril, Obsidian, and Primordial Aether strictly require researched higher-tier Pickaxes and Armor Penetration.',
    formulaOrRule:
      'Drop Chance % and Ore Hardness / Mob Level govern both Squad Expeditions and Personal Biome Raids.',
    relatedTerms: ['Material Rarity Tiers, Difficulty & Requirements', '16 World Biomes, Hazards & Squad Expeditions', 'Blueprint Stat Ceilings & Quality Caps'],
  },
  {
    id: 'dict_guild_calibration',
    term: 'Five Guilds & Standing Calibration',
    category: 'NPCs, Staff & Guilds',
    shortTag: 'Factions & Perks',
    definition:
      'Build reputation across 5 Guilds: The Iron Vanguard (heavy poise & sieges), Crimson Arcanum (orbs, staves & +Research Effort), The Gilded Cartel (auctions & trade tax cuts), Crown Garrison (zero-flaw reliability & Fame), and The Shadow Syndicate (ultra-light crit/bleed/venom). Higher standing raises contract payouts and unlocks faction perks.',
    formulaOrRule:
      'Standing Bonus adds +(Standing / 150) to Contract Gold · Crimson Arcanum adds +(Standing×0.2) Research Effort.',
    relatedTerms: ['Guild Contracts', 'Guild Trade Tax', 'Equipment Sets'],
  },
  {
    id: 'dict_guild_contracts',
    term: 'Guild Contracts & Faction Rivalries',
    category: 'NPCs, Staff & Guilds',
    shortTag: 'Targeted Gear Orders',
    definition:
      'Each Guild posts repeatable Contracts requiring crafted Vault gear that meets exact rules (Equipment Type, minimum Quality tier, minimum Durability, or maximum Weight in kg). Fulfilling a contract removes the item for instant gold, Fame, and +18 to +22 Standing—note that aiding Vanguard or Crown Garrison drops Shadow Syndicate standing by -4 (and vice versa).',
    formulaOrRule:
      'Contract Payout = (BaseGold + 45% Item Value) × (1 + GuildStanding / 150).',
    relatedTerms: ['Five Guilds', 'Physical Item Weight', 'Gear Durability'],
  },
  {
    id: 'dict_npc_relations',
    term: 'Universal NPC Relationships & Fame',
    category: 'NPCs, Staff & Guilds',
    shortTag: 'All 6 Character Roles',
    definition:
      'Customers, Independent Merchants, Miners, Hunters, Employees, and Guild Envoys all carry modular portraits, distinct personalities, liking scores, and multi-chapter story arcs. Fulfilling commissions on spec, trading fairly, and building Guild standing grow your Total Realm Fame and attract higher-tier patrons.',
    formulaOrRule:
      'Total Fame grows from Commissions, Epic+ forging, Grand Auctions, Guild Contracts & Expeditions.',
    relatedTerms: ['Chat & Gift Limits', 'Grand Forge Auction', 'Four Employee Classes'],
  },
  {
    id: 'dict_social_limits',
    term: 'Chat, Greet & Gift Limits (Anti-Farm Rule)',
    category: 'NPCs, Staff & Guilds',
    shortTag: 'Daily & Visit Caps',
    definition:
      'Social actions cannot be spammed endlessly for infinite Trust. Shop Counter customers allow up to 2 Chat & Greet interactions (+4 Trust, +5m stay each) and 1 Gift Ale (-30g, +18 Trust, +10m stay) per visit; wandering Town NPCs allow 2 Chats and 1 Gift per day; NPC Studio social actions cap at 3 interactions per NPC each day.',
    formulaOrRule:
      'Counter = 2 Chats + 1 Gift/Visit · Town NPC = 2 Chats + 1 Gift/Day · NPC Studio = 3 Social Actions/Day.',
    relatedTerms: ['Universal NPC Relationships', 'Persistent Shop Customer'],
  },

  // =========================================================================
  // PROGRESSION & ENDLESS
  // =========================================================================
  {
    id: 'dict_time_controls',
    term: 'Time Speed Controls (Pause · 1× · 2×) & Shop Hours',
    category: 'Progression & Endless',
    shortTag: '0× · 1× · 2× Clock',
    definition:
      'A live workshop clock ticks from 08:00 AM to 10:00 PM across every screen. Use the Time Speed bar at the top to Pause (0×) while browsing blueprints or forging complex orders, run Normal (1× = 1 in-game min/sec), or Fast-Forward (2× = 2 in-game min/sec). Reaching 10:00 PM automatically settles the End-of-Day Ledger.',
    formulaOrRule:
      'Shop Day = 08:00 AM → 10:00 PM · Pause (0×) freezes both the day clock and the 60m customer countdown.',
    relatedTerms: ['Persistent Shop Customer', 'Daily Upkeep', 'Research Workstation'],
  },
  {
    id: 'dict_first_person_shop',
    term: 'First-Person 3D Shop, Town Plaza & Customization',
    category: 'Progression & Endless',
    shortTag: 'Walkable Smithy & Outposts',
    definition:
      'Explore your expandable 3D Smithy (Base → East Showroom → Grand Foundry Annex) and Town Square with smooth momentum movement, forward-only sprinting, and live Minecraft-style held weapons grabbed straight from display stands or forged at the Hearth. Rearrange stations in Move Mode [M], inspect Vault gear via Overgeared cards, visit Alder’s Emporium, Borin’s Joinery [B], Crimson Recruitment Hall [H], or the Biome Travel Gate [J], and toggle Shadows, Texture Resolution (256/512/1024), or Wandering Town NPCs in Options [O].',
    formulaOrRule:
      'Solid OBB collision · Move Mode [M] ghost preview · Options [O] controls Sensitivity, Shadows, Resolution & Wandering NPCs.',
    relatedTerms: ['Workshop Floor Layout & Spatial Synergies', 'Research Workstation, Queue & 360° Radial Tech Tree', 'Player Loadout, 16 Biomes & Biome Travel Store'],
  },
  {
    id: 'dict_gear_feedback',
    term: 'Gear Feedback Loop (Equip Crew First)',
    category: 'Progression & Endless',
    shortTag: 'Core Progression Engine',
    definition:
      'Crafted gear does not just vanish for gold—it drives every workshop system. Assigning high-tier Forge Hammers to Blacksmiths speeds research & quality; giving Pickaxes and Armor to Miners beats higher Vein Hardness across Biomes; arming Hunters lets them survive Apex Boss hunts; wearing Sets yourself conquers Biomes and the Endless Abyss.',
    formulaOrRule:
      'Equipping top gear on crew before selling accelerates rare Tier 3 material income & Epic+ output.',
    relatedTerms: ['Forge Hammers', 'Mining Pickaxes', 'Player Loadout, 16 Biomes & Biome Travel Store'],
  },
  {
    id: 'dict_mysterious',
    term: 'Mysterious Quality Class (Tier 8)',
    category: 'Progression & Endless',
    shortTag: 'Class 8 of 8 · One of a Kind',
    definition:
      'The pinnacle anomalous tier beyond Legendary—a true one-of-a-kind miracle (~0.02% to 0.40% even for master smiths). Unlocks only on Master/Mythic blueprints when Mastery Index reaches 114+ with a Tier 7+ Forge Hammer, strong Tempering (≥21), and an active Risk Modifier, Primordial purity, or Star-Tallow/Glacial Amber Quench, shattering stat ceilings by 5.4× and commanding 175× base value.',
    formulaOrRule:
      '~8.10× Power Scale · 5.4× Ceiling Breakthrough · 175.0× Base Value (4.0× Grand Auction) · Bonus "Anomalous Resonance".',
    relatedTerms: ['Quality Classes (9 Tiers & Non-Linear Jumps)', 'Luck & Quality Breakthroughs', 'Material Purity'],
  },
  {
    id: 'dict_endless',
    term: 'Endless Abyss & Uncapped Mastery',
    category: 'Progression & Endless',
    shortTag: 'No Hard Cap',
    definition:
      'Progression never hits a dead end: Endless Abyss Depth scales from Depth 1 → ∞ with escalating enemy power and Primordial drop potential; Workers gain levels endlessly from expeditions; Three-Tier XP and Masterwork Sets let you push into astronomical Auction bids and Realm Fame.',
    formulaOrRule:
      'Endless Depth unlocks +1 per victorious Abyss dive · Worker Level climbs every 100 Expedition XP.',
    relatedTerms: ['Player Loadout & Biome Combat', 'Soul Siphon', 'Three-Tier Experience'],
  },
];
