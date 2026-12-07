import type {
  BiomeSpec,
  EmployeeClassSpec,
  GuildSpec,
  MaterialPurityId,
  QualityClassSpec,
  RiskModifierSpec,
} from '../types/wiki';

export const QUALITY_CLASSES: QualityClassSpec[] = [
  {
    id: 'Ruined',
    tierOrder: 0,
    isFailure: true,
    auctionEligible: false,
    colorClass: 'text-rose-400',
    borderClass: 'border-rose-500/40',
    statProfile: 'Fractured structure, -35% to -55% base power, unpredictable weight imbalance and brittle flaws.',
    howItHappens:
      'Attempting blueprints above your Main/Type/Blueprint XP readiness, overheating the furnace, missing hammer strikes, or failing volatile risk rolls.',
    valuationNote:
      'Sells for less than raw material cost. Often best salvaged back into scrap ingots to recover partial losses.',
  },
  {
    id: 'Common',
    tierOrder: 1,
    isFailure: false,
    auctionEligible: false,
    colorClass: 'text-stone-300',
    borderClass: 'border-stone-600/50',
    statProfile: 'Baseline blueprint geometry with muted material tendencies and zero emergent bonus affixes.',
    howItHappens:
      'Standard early-game forging with basic tools, Standard/Impure materials, and cautious execution.',
    valuationNote:
      'Valued strictly by material cost + utilitarian need. Bought by town militia, novice adventurers, and budget miners.',
  },
  {
    id: 'Uncommon',
    tierOrder: 2,
    isFailure: false,
    auctionEligible: false,
    colorClass: 'text-emerald-400',
    borderClass: 'border-emerald-500/40',
    statProfile: 'Clean temper (+10–18% power variance), tighter weight balance, faint trace of primary material trait.',
    howItHappens:
      'Consistent hammer rhythm and matching Type Experience, or using Pure-grade materials on a mastered starter blueprint.',
    valuationNote:
      'Steady shelf staple; buyers pay modestly more when weight and material traits match their fighting style.',
  },
  {
    id: 'Rare',
    tierOrder: 3,
    isFailure: false,
    auctionEligible: false,
    colorClass: 'text-sky-400',
    borderClass: 'border-sky-500/40',
    statProfile: 'Strong grain alignment (+22–38% stats), 1 reliable special effect awakened from slotted materials.',
    howItHappens:
      'Solid Forge Hammer, good Blueprint-specific XP, controlled quench timing, and synergistic material blends.',
    valuationNote:
      'Sought by veteran mercenaries and guild scouts. A well-matched Rare item can outsell higher tiers to the right buyer.',
  },
  {
    id: 'Very Rare',
    tierOrder: 4,
    isFailure: false,
    auctionEligible: false,
    colorClass: 'text-indigo-400',
    borderClass: 'border-indigo-500/40',
    statProfile: 'Refined micro-structure (+40–60% stats), 1–2 special effects, superior durability and poise.',
    howItHappens:
      'Veteran Main + Type XP paired with Pure/Radiant materials and deliberate bellows management.',
    valuationNote:
      'Commands serious shelf prices and favorable negotiation leverage with loyal Guild officers and named adventurers.',
  },
  {
    id: 'Epic',
    tierOrder: 5,
    isFailure: false,
    auctionEligible: true,
    colorClass: 'text-violet-400',
    borderClass: 'border-violet-500/50',
    statProfile: 'Exceptional craft (+65–90% stats), 2+ potent traits, emerging passive combat resonance.',
    howItHappens:
      'High 3-tier XP, custom forged Hammer, Pure/Radiant alloys, and at least one successful Risk Modifier.',
    valuationNote:
      'First tier eligible for the Grand Forge Auction! Sparks competitive bidding for higher gold and Total Fame.',
  },
  {
    id: 'Unique',
    tierOrder: 6,
    isFailure: false,
    auctionEligible: true,
    colorClass: 'text-amber-400',
    borderClass: 'border-amber-500/50',
    statProfile: 'Bespoke named signature trait (+95–130% stats), distinct metallic/arcane luster, zero structural flaws.',
    howItHappens:
      'Master-tier Forge Hammer + high Blueprint XP + Monster Core or Gemstone fusion executed cleanly.',
    valuationNote:
      'Rarely placed on ordinary shelves—named champions and Guild collectors bid fiercely at Auction.',
  },
  {
    id: 'Legendary',
    tierOrder: 7,
    isFailure: false,
    auctionEligible: true,
    colorClass: 'text-orange-400',
    borderClass: 'border-orange-500/60',
    statProfile: 'Peak mortal mastery (+140–195% stats), multi-material synergy burst, commanding aura.',
    howItHappens:
      'Near-perfect heat, hammer, and quench execution with Radiant/Primordial inputs and stacked Risk Modifiers.',
    valuationNote:
      'Realm-famous creation. Selling at Auction triggers massive Fame surges and attracts Grand Guild envoys.',
  },
  {
    id: 'Mysterious',
    tierOrder: 8,
    isFailure: false,
    auctionEligible: true,
    colorClass: 'text-cyan-300',
    borderClass: 'border-cyan-400/60',
    statProfile: 'Anomalous hidden attributes (+200%+ ceiling), reality-bending resonance, uncapped Endless potential.',
    howItHappens:
      'An ultra-rare forge breakthrough during high-risk Legendary attempts using Abyssal/Primordial essences.',
    valuationNote:
      'Priceless to ordinary shopgoers; Grand Auctions ignite bidding wars among Archmages, Warlords, and Royal Crowns.',
  },
];

export const PURITY_TIERS: {
  id: MaterialPurityId;
  statMod: string;
  riskShift: string;
  traitBonus: string;
  summary: string;
}[] = [
  {
    id: 'Cracked',
    statMod: '-20%',
    riskShift: '+22% Slag Risk',
    traitBonus: '0',
    summary: 'Raw fractured ore or scarred hide; cheap on the market, dangerous in complex blueprints.',
  },
  {
    id: 'Impure',
    statMod: '-10%',
    riskShift: '+10% Slag Risk',
    traitBonus: '0',
    summary: 'Contains slag veins or moisture; Blacksmith employees can refine Impure stock into Standard.',
  },
  {
    id: 'Standard',
    statMod: 'Baseline',
    riskShift: '0%',
    traitBonus: 'Base Odds',
    summary: 'Clean, workshop-ready material with predictable density and thermal window.',
  },
  {
    id: 'Pure',
    statMod: '+15%',
    riskShift: '-6% Slag Risk',
    traitBonus: '+15% Trait Awaken',
    summary: 'Carefully refined or harvested from deep veins; widens the anvil strike sweet-spot.',
  },
  {
    id: 'Radiant',
    statMod: '+35%',
    riskShift: '-10% Slag Risk',
    traitBonus: '+1 Bonus Affix Roll',
    summary: 'Luminous high-density crystal or ingot that resonates strongly during quench.',
  },
  {
    id: 'Primordial',
    statMod: '+60%',
    riskShift: '+8% Volatility',
    traitBonus: '+2 Affix Rolls + Mysterious Key',
    summary: 'Endless Abyss relic material; immense potency paired with wild furnace energy.',
  },
];

export const RISK_MODIFIERS: RiskModifierSpec[] = [
  {
    id: 'over_temper',
    name: 'Over-Temper',
    description: 'Push furnace heat past safe limits to tighten metal grain and boost max quality ceiling.',
    ceilingBonus: 14,
    slagRiskPenalty: 15,
    traitBonusChance: 12,
    weightShift: -0.04,
  },
  {
    id: 'volatile_flux',
    name: 'Volatile Flux',
    description: 'Dust the crucible with reactive salts to coax hidden traits out of Monster Cores and Gems.',
    ceilingBonus: 10,
    slagRiskPenalty: 18,
    traitBonusChance: 28,
    weightShift: 0,
  },
  {
    id: 'thin_edge',
    name: 'Thin-Edge / Hollow Core',
    description: 'Draw the profile thinner to shave off Weight and boost agility, risking structural cracks.',
    ceilingBonus: 8,
    slagRiskPenalty: 12,
    traitBonusChance: 8,
    weightShift: -0.15,
  },
  {
    id: 'abyssal_quench',
    name: 'Abyssal Oil Quench',
    description: 'Plunge white-hot metal into volatile spirit oil; the primary doorway to Unique–Mysterious breakthroughs.',
    ceilingBonus: 20,
    slagRiskPenalty: 24,
    traitBonusChance: 35,
    weightShift: 0.03,
  },
];

export const EMPLOYEE_CLASSES: EmployeeClassSpec[] = [
  {
    id: 'blacksmith',
    title: 'Blacksmiths',
    roleSummary:
      'Work at auxiliary anvils to refine Impure ores, smelt Crucible Alloys, fulfill routine orders, and assist your masterwork projects.',
    tracksThreeTierXp: true,
    equipsPlayerCraftedGear: 'Forged Hammers, Tongs & Heat-Ward Aprons (directly improves their output quality & speed)',
    wageRange: '25 – 180g / day',
    trainingFocus: [
      'Main Smithing Intuition & Bellows Control',
      'Type Specialization (e.g., Spears, Orbs, Heavy Plate)',
      'Blueprint Muscle Memory on High-Demand Designs',
    ],
    riskAndLoyalty:
      'High relationship & fair wages stop them from poaching recipes or leaving during lean weeks. Unhappy smiths produce more Slag.',
  },
  {
    id: 'merchant',
    title: 'Merchants',
    roleSummary:
      'Run the shopfront floor, greet adventurers, handle multi-round haggling, manage Auction submissions, and forecast tomorrow’s Market prices.',
    tracksThreeTierXp: false,
    equipsPlayerCraftedGear: 'Rings, Amulets & Fine Cloaks (Charisma/Presence traits raise negotiation acceptance)',
    wageRange: '20 – 150g / day',
    trainingFocus: [
      'Appraisal & Characteristic Value Pitching',
      'Haggling Tact (prevents liking loss on failed counters)',
      'Guild Liaison & Market Rumor Network',
    ],
    riskAndLoyalty:
      'Loyal merchants squeeze extra coin out of wealthy collectors without offending them; neglected merchants skim margins.',
  },
  {
    id: 'miner',
    title: 'Miners',
    roleSummary:
      'Venture into quarries, deep seams, and crystal caverns to harvest Metals, Coal, Fluxes, and Gemstones for your Material Silo.',
    tracksThreeTierXp: false,
    equipsPlayerCraftedGear: 'Helmets, Shields, War Hammers/Picks & Heavy Boots (reduces cave-in injury & boosts deep haul)',
    wageRange: '18 – 130g / day + expedition fee',
    trainingFocus: [
      'Vein Spotting (higher Pure & Radiant drop odds)',
      'Tunnel Bracing (reduces cave-in failure rate)',
      'Carry Capacity & Ore Sorting',
    ],
    riskAndLoyalty:
      'Miners who trust you bring back hidden bonus gems instead of selling them to outside brokers.',
  },
  {
    id: 'hunter',
    title: 'Hunters',
    roleSummary:
      'Track dangerous beasts and dungeon monsters to bring back Hides, Scales, Hardwoods, and volatile Monster Cores.',
    tracksThreeTierXp: false,
    equipsPlayerCraftedGear: 'Spears, Bows, Crossbows, Daggers & Light Armor (essential to survive high-tier hunts)',
    wageRange: '22 – 165g / day + expedition fee',
    trainingFocus: [
      'Core Extraction (prevents shattering Cinder/Storm cores)',
      'Beast Tracking & Ambush Evasion',
      'Elemental Weak-Point Exploitation',
    ],
    riskAndLoyalty:
      'Sending under-geared Hunters into deadly biomes risks failed/ambushed trips or permanent resentment.',
  },
];

export const GUILDS: GuildSpec[] = [
  {
    id: 'iron_vanguard',
    name: 'The Iron Vanguard',
    alignment: 'Frontline Mercenaries, Siege Breakers & Heavy Knights',
    calibrationAxes: ['Durability Standard', 'Heavy Armor Quota', 'Frontline Supply Pact'],
    preferredCharacteristics: ['High Defense & Poise', 'Heavy/Substantial Weight', 'Armor Shred & Stagger', 'Chestplates, Shields, Spears & Greatswords'],
    rivalryNote: 'Deep alignment cools pricing with the Shadow Syndicate.',
    tierUnlocks: ['Vanguard Halberd Blueprints', 'Bulk Steel Caravans', 'Siege Banneret Set Pedestal Bonus'],
  },
  {
    id: 'crimson_arcanum',
    name: 'Crimson Arcanum',
    alignment: 'Battlemages, Elementalists & Crystal Researchers',
    calibrationAxes: ['Arcane Resonance Calibration', 'Core Purity Mandate', 'Research Grant Pact'],
    preferredCharacteristics: ['Orbs & Staves', 'Gemstone & Monster Core Blends', 'Light Weight', 'Burn / Frost / Mana Conduit'],
    rivalryNote: 'Distrusts brute-force Crown Garrison regulations.',
    tierUnlocks: ['Astral Orb Schematics', 'Research Time Reduction (-20%)', 'Arcane Auction Bidders'],
  },
  {
    id: 'gilded_cartel',
    name: 'The Gilded Cartel',
    alignment: 'Trade Syndicates, Caravan Lords & Auction Brokers',
    calibrationAxes: ['Auction Brokerage Terms', 'Warehouse Financing', 'Wholesale Import Pact'],
    preferredCharacteristics: ['High Purity Metals & Gems', 'Complete Set Pedestals', 'Epic+ Auction Volume'],
    rivalryNote: 'Neutral toward combat guilds, but demands punctual delivery schedules.',
    tierUnlocks: ['Reduced Auction House Fees', 'Warehouse Silo Expansion Discounts', 'Advance Market Event Forecasts'],
  },
  {
    id: 'crown_garrison',
    name: 'Crown Garrison',
    alignment: 'Royal Armories, Border Forts & Paladin Orders',
    calibrationAxes: ['Standardized Militia Quotas', 'On-Time Delivery Streak', 'Royal Warranty'],
    preferredCharacteristics: ['Zero-Flaw Reliability', 'Longswords, Spears & Brigandine', 'Radiant/Pure Defense'],
    rivalryNote: 'Harshly penalizes missed deadlines or selling Ruined goods under Guild seal.',
    tierUnlocks: ['Royal Bastion Set Blueprints', 'Fame Multiplier on Contracts', 'Tax-Free Shopfront Charter'],
  },
  {
    id: 'shadow_syndicate',
    name: 'The Shadow Syndicate',
    alignment: 'Scout Guilds, Nightblades & Black-Market Collectors',
    calibrationAxes: ['Silent Discretion', 'Low-Weight Lethality Standard', 'Contraband Material Exchange'],
    preferredCharacteristics: ['Ultra-Light Weight', 'Daggers, Bows, Crossbows & Cloaks', 'Crit, Bleed & Venom Traits'],
    rivalryNote: 'Clashes directly with Crown Garrison & Iron Vanguard.',
    tierUnlocks: ['Whisperblade & Venom Schematics', 'Off-Market Abyssal Cores', 'Rogue Collector Auctions'],
  },
];

export const BIOMES: BiomeSpec[] = [
  {
    id: 'sootwood',
    name: 'Sootwood Fringe & Copper Pits',
    tierRange: 'Tier 1 (Starter)',
    dangerRating: 15,
    recommendedWeightClass: 'Any (Light–Medium)',
    keyHazards: ['Feral Boars', 'Mine Damp', 'Rust Sprites'],
    harvestableMaterials: ['Copper Ore', 'Bog Iron', 'Ashwood', 'Boarhide', 'Wood Charcoal'],
    bossCore: 'Alpha Tusker Fang',
  },
  {
    id: 'frostpeak',
    name: 'Frostpeak Cavern',
    tierRange: 'Tier 2–3',
    dangerRating: 45,
    recommendedWeightClass: 'Balanced + Cold Ward',
    keyHazards: ['Glacial Stalkers', 'Brittle Chill (lowers un-tempered gear durability)'],
    harvestableMaterials: ['High-Carbon Steel', 'Frostsilver', 'Whisperwillow', 'Sapphire', 'Deep-Seam Coal'],
    bossCore: 'Frost Marrow',
  },
  {
    id: 'cinder_rift',
    name: 'Cinder Rift Caldera',
    tierRange: 'Tier 3–4',
    dangerRating: 75,
    recommendedWeightClass: 'Medium–Heavy + Heat Ward',
    keyHazards: ['Magma Drakes', 'Molten Slag Rain', 'Armor Melt'],
    harvestableMaterials: ['Embersteel', 'Obsidian-Iron', 'Drake Carapace', 'Dragon-Coke', 'Garnet'],
    bossCore: 'Cinder Heart',
  },
  {
    id: 'sunken_vault',
    name: 'Sunken Starlight Vault',
    tierRange: 'Tier 5–6',
    dangerRating: 110,
    recommendedWeightClass: 'Optimized Weight + Arcane Resist',
    keyHazards: ['Construct Wardens', 'Arcane Nullification'],
    harvestableMaterials: ['Mithril', 'Petrified Yew', 'Astral Silk', 'Astral Quartz', 'Star-Tallow'],
    bossCore: 'Titan Spark',
  },
  {
    id: 'endless_abyss',
    name: 'The Endless Abyss (Depth 1 → ∞)',
    tierRange: 'Uncapped Endless',
    dangerRating: 150,
    recommendedWeightClass: 'Masterwork+ Full Sets Required',
    keyHazards: ['Scaling Void Horrors', 'Cursed Resonance', 'Boss Enrage'],
    harvestableMaterials: ['Void-Titanium', 'Star-Iron', 'Heart-Ebony', 'Primordial Purities'],
    bossCore: 'Abyssal Shard',
  },
];

import type {
  ExpeditionZoneSpec,
  GuildContractSpec,
  MarketEventSpec,
} from '../types/wiki';

export const DYNAMIC_MARKET_EVENTS: MarketEventSpec[] = [
  {
    id: 'border_mobilization',
    name: 'Border Mobilization',
    durationDays: 5,
    effect:
      'Swords, Spears & Armor sell prices surge +60% while Bog Iron, High-Carbon Steel & Coal spike +55% from wartime levies.',
    strategy:
      'Craft blades & armor using alternative metals (Bronze, Mithril, Frostsilver) or stockpiled ores while avoiding raw iron shop purchases.',
    familyMultipliers: { 'Metals & Alloys': 1.25 },
    materialMultipliers: {
      bog_iron: 1.55,
      carbon_steel: 1.55,
      deep_coal: 1.55,
      wood_charcoal: 1.35,
    },
    sellTypeMultipliers: {
      shortswords: 1.6,
      longswords: 1.6,
      greatswords: 1.6,
      spears: 1.6,
      chestplates: 1.6,
      shields: 1.6,
      helmets: 1.45,
    },
    minerRiskDelta: 0,
    auctionFameMult: 1.15,
  },
  {
    id: 'deep_seam_cave_in',
    name: 'Deep-Seam Cave-In',
    durationDays: 4,
    effect:
      'Raw ore & coal prices spike +65% as northern shafts collapse; Miner expedition hazard rises +12%, while Pickaxes & Helmets sell +40% higher.',
    strategy:
      'Rely on stored Material Silo reserves, equip sturdy Pickaxes/Helmets on braced Miners, or profit selling stockpiled ores.',
    familyMultipliers: { 'Metals & Alloys': 1.65, 'Forge Fuels & Fluxes': 1.45 },
    materialMultipliers: { deep_coal: 1.75, bog_iron: 1.65, carbon_steel: 1.6, silver_alloy: 1.55 },
    sellTypeMultipliers: { pickaxes: 1.45, helmets: 1.35, warhammers: 1.3 },
    minerRiskDelta: 12,
    auctionFameMult: 1.0,
  },
  {
    id: 'merchant_caravan_surplus',
    name: 'Merchant Caravan Surplus',
    durationDays: 3,
    effect:
      'Timber, Hides & Basic Fuels drop -35% on the open market for 3 days as southern river barges unload bulk cargo.',
    strategy:
      'Stockpile Hardwood Charcoal, Ashwood, Boarhide, and Limestone Flux while supply exceeds demand.',
    familyMultipliers: {
      'Hardwoods & Shafts': 0.65,
      'Hides & Scales': 0.68,
      'Forge Fuels & Fluxes': 0.72,
    },
    materialMultipliers: { wood_charcoal: 0.62, ashwood: 0.65, boarhide: 0.65 },
    sellTypeMultipliers: { bows: 1.15, light_armor: 1.15 },
    minerRiskDelta: 0,
    auctionFameMult: 1.0,
  },
  {
    id: 'arcanum_convergence',
    name: 'Arcanum Convergence',
    durationDays: 4,
    effect:
      'Orbs, Staves, Rings & Elemental Blades command +50% Auction & Mage buyer premiums (+35% Fame), while Sapphires & Silver surge.',
    strategy:
      'Hold Epic+ Orbs, Staves, and Blazemithril pieces for Grand Auctions and Mages Guild contracts.',
    familyMultipliers: { 'Gemstones & Runes': 1.45 },
    materialMultipliers: { sapphire: 1.5, silver_alloy: 1.45, embersteel: 1.35 },
    sellTypeMultipliers: { orbs: 1.55, staves: 1.5, jewelry: 1.45, daggers: 1.2 },
    minerRiskDelta: -4,
    auctionFameMult: 1.35,
  },
  {
    id: 'frostpeak_blizzard',
    name: 'Frostpeak Pass Blizzard',
    durationDays: 4,
    effect:
      'Frostsilver & Whisperwillow trade dries up (+50% cost); Hunters & Vanguard pay +45% for Fire-aspected gear and Cloaks.',
    strategy:
      'Forge Embersteel blades and Cloaks for northern scouts, and dispatch equipped Hunters into Cinder Rift instead.',
    familyMultipliers: { 'Hides & Scales': 1.25 },
    materialMultipliers: { frostsilver: 1.55, whisperwillow: 1.5, embersteel: 1.3 },
    sellTypeMultipliers: { cloaks: 1.45, light_armor: 1.3, greatswords: 1.25 },
    minerRiskDelta: 6,
    auctionFameMult: 1.1,
  },
];

export const EXPEDITION_ZONES: ExpeditionZoneSpec[] = [
  // MINER ZONES
  {
    id: 'mine_sootwood_pits',
    name: 'Sootwood Iron & Coal Pits',
    workerRole: 'miner',
    biomeId: 'sootwood',
    tierLabel: 'Tier 1 · Safe Quarry',
    difficulty: 12,
    hardnessOrDangerReq: 18,
    feeGold: 35,
    rareDropTargetId: 'carbon_steel',
    rareDropBaseRate: 18,
    secondaryDropIds: ['bog_iron', 'bronze', 'wood_charcoal', 'deep_coal', 'limestone_flux'],
    summary: 'Cheap starter shaft yielding Bog Iron, Cast Bronze, Charcoal, and Deep-Seam Coal.',
  },
  {
    id: 'mine_frostpeak_seams',
    name: 'Frostpeak Silver & Sapphire Veins',
    workerRole: 'miner',
    biomeId: 'frostpeak',
    tierLabel: 'Tier 2–3 · Deep Vein',
    difficulty: 36,
    hardnessOrDangerReq: 42,
    feeGold: 180,
    rareDropTargetId: 'frostsilver',
    rareDropBaseRate: 16,
    secondaryDropIds: ['silver_alloy', 'sapphire', 'deep_coal', 'borax_flux', 'garnet'],
    summary: 'High-value silver, coal, and sapphire seams; demands a Tempered Pickaxe.',
  },
  {
    id: 'mine_cinder_caldera',
    name: 'Cinder Rift Obsidian & Coke Shaft',
    workerRole: 'miner',
    biomeId: 'cinder_rift',
    tierLabel: 'Tier 4 · Volcanic Vein',
    difficulty: 62,
    hardnessOrDangerReq: 72,
    feeGold: 620,
    rareDropTargetId: 'obsidian_iron',
    rareDropBaseRate: 15,
    secondaryDropIds: ['embersteel', 'dragon_coke', 'garnet', 'deep_coal'],
    summary: 'Only source of shop-locked Dragon-Coke & Obsidian-Iron. Heat-warded gear advised.',
  },
  {
    id: 'mine_sunken_vault',
    name: 'Sunken Starlight Mithril Gallery',
    workerRole: 'miner',
    biomeId: 'sunken_vault',
    tierLabel: 'Tier 5 · Ancient Vault',
    difficulty: 88,
    hardnessOrDangerReq: 105,
    feeGold: 2400,
    rareDropTargetId: 'mithril',
    rareDropBaseRate: 14,
    secondaryDropIds: ['adamant', 'sunstone', 'astral_quartz', 'borax_flux'],
    summary: 'Yields Mithril, Adamant Ingots, Sunstone & Astral Quartz unavailable in town shops.',
  },
  {
    id: 'mine_abyss_meteor',
    name: 'Endless Abyss Star-Iron Fissure',
    workerRole: 'miner',
    biomeId: 'endless_abyss',
    tierLabel: 'Tier 6 · Abyssal Core',
    difficulty: 120,
    hardnessOrDangerReq: 150,
    feeGold: 11500,
    rareDropTargetId: 'star_iron',
    rareDropBaseRate: 12,
    secondaryDropIds: ['void_titanium', 'bloodstone', 'astral_quartz', 'dragon_coke'],
    summary: 'High-stakes excavation for Star-Iron and Void-Titanium at crushing abyssal depth.',
  },

  // HUNTER ZONES
  {
    id: 'hunt_sootwood_boars',
    name: 'Sootwood Timber & Boar Run',
    workerRole: 'hunter',
    biomeId: 'sootwood',
    tierLabel: 'Tier 1 · Fringe Hunt',
    difficulty: 12,
    hardnessOrDangerReq: 18,
    feeGold: 40,
    rareDropTargetId: 'ironbark',
    rareDropBaseRate: 20,
    secondaryDropIds: ['boarhide', 'ashwood', 'cold_brine'],
    summary: 'Low-cost harvest of Boarhide, Ashwood, and Ironbark Timber.',
  },
  {
    id: 'hunt_frostpeak_stalkers',
    name: 'Frostpeak Stalker & Willow Hunt',
    workerRole: 'hunter',
    biomeId: 'frostpeak',
    tierLabel: 'Tier 2–3 · Alpine Hunt',
    difficulty: 38,
    hardnessOrDangerReq: 45,
    feeGold: 220,
    rareDropTargetId: 'frost_marrow',
    rareDropBaseRate: 15,
    secondaryDropIds: ['whisperwillow', 'basilisk_hide', 'venom_sac', 'tempering_oil'],
    summary: 'Tracks Glacial Stalkers for Frost Marrow cores, Whisperwillow, and Viper sacs.',
  },
  {
    id: 'hunt_cinder_drakes',
    name: 'Cinder Rift Magma Drake Hunt',
    workerRole: 'hunter',
    biomeId: 'cinder_rift',
    tierLabel: 'Tier 4 · Drake Hunt',
    difficulty: 68,
    hardnessOrDangerReq: 78,
    feeGold: 850,
    rareDropTargetId: 'cinder_heart',
    rareDropBaseRate: 14,
    secondaryDropIds: ['drake_carapace', 'wyvern_scale', 'bloodoak', 'tempering_oil'],
    summary: 'Dangerous hunt for shop-locked Cinder Heart cores and Magma Drake Carapace.',
  },
  {
    id: 'hunt_storm_behemoth',
    name: 'Storm-Vault Titan & Wyrm Hunt',
    workerRole: 'hunter',
    biomeId: 'sunken_vault',
    tierLabel: 'Tier 5 · Giant Beast',
    difficulty: 95,
    hardnessOrDangerReq: 118,
    feeGold: 3600,
    rareDropTargetId: 'titan_spark',
    rareDropBaseRate: 13,
    secondaryDropIds: ['storm_gland', 'astral_silk', 'petrified_yew', 'star_tallow'],
    summary: 'Expensive expedition targeting Titan Spark Cores, Storm Glands, and Star-Tallow.',
  },
  {
    id: 'hunt_abyssal_leviathan',
    name: 'Endless Abyss Void Leviathan Hunt',
    workerRole: 'hunter',
    biomeId: 'endless_abyss',
    tierLabel: 'Tier 6 · Apex Behemoth',
    difficulty: 130,
    hardnessOrDangerReq: 165,
    feeGold: 16000,
    rareDropTargetId: 'abyssal_shard',
    rareDropBaseRate: 11,
    secondaryDropIds: ['heart_ebony', 'astral_silk', 'drake_carapace', 'star_tallow'],
    summary: 'Massive bounty expedition for Abyssal Heart Shards & Heart-Ebony (+5% tracking pity on miss).',
  },
];

export const GUILD_CONTRACTS: GuildContractSpec[] = [
  {
    id: 'gc_vanguard_plate',
    guildId: 'iron_vanguard',
    title: 'Siege-Line Bulwark & Plate Order',
    requiredTypeIds: ['chestplates', 'shields', 'warhammers', 'greatswords'],
    minQualityTier: 2, // Uncommon+
    minDurability: 85,
    rewardGold: 260,
    rewardReputation: 18,
    rewardFame: 15,
    unlockNote: 'Raises Iron Vanguard durability & heavy siege contract payouts.',
  },
  {
    id: 'gc_arcanum_focus',
    guildId: 'crimson_arcanum',
    title: 'Lightweight Arcane Conduit Calibration',
    requiredTypeIds: ['orbs', 'staves', 'jewelry'],
    minQualityTier: 3, // Rare+
    maxWeightKg: 1.8,
    rewardGold: 380,
    rewardReputation: 22,
    rewardFame: 20,
    unlockNote: 'Boosts Crimson Arcanum Research Grant (+daily study effort).',
  },
  {
    id: 'gc_cartel_masterwork',
    guildId: 'gilded_cartel',
    title: 'Caravan Syndicate Auction Showcase',
    requiredTypeIds: ['longswords', 'axes', 'bows', 'pickaxes'],
    minQualityTier: 3, // Rare+
    rewardGold: 340,
    rewardReputation: 20,
    rewardFame: 18,
    unlockNote: 'Reduces market trade taxes and boosts Auction house hammer floors.',
  },
  {
    id: 'gc_garrison_warranty',
    guildId: 'crown_garrison',
    title: 'Border Garrison Zero-Flaw Spear Quota',
    requiredTypeIds: ['spears', 'longswords', 'helmets', 'shields'],
    minQualityTier: 2,
    minDurability: 90,
    rewardGold: 290,
    rewardReputation: 18,
    rewardFame: 22,
    unlockNote: 'Lowers Guild shopfront tax & increases Royal Fame gain.',
  },
  {
    id: 'gc_syndicate_shadow',
    guildId: 'shadow_syndicate',
    title: 'Featherweight Nightblade Armament',
    requiredTypeIds: ['daggers', 'bows', 'light_armor', 'cloaks'],
    minQualityTier: 3,
    maxWeightKg: 1.6,
    rewardGold: 360,
    rewardReputation: 22,
    rewardFame: 16,
    unlockNote: 'Unlocks black-market rare buyer margins & crit specialist patrons.',
  },
];

export const MARKET_EVENTS = [
  {
    name: 'Border Mobilization',
    effect: 'Swords, Spears, and Armor sell +60% higher; Iron, Steel, and Coal cost +55%.',
    strategy: 'Shift production toward Bronze, Silver, or Mithril blades using stored Silo stock.',
  },
  {
    name: 'Deep-Seam Cave-In',
    effect: 'Raw ores & coal spike +65%; Miner expedition hazard rises +12%.',
    strategy: 'Rely on stored reserves and equip high-tier Pickaxes & Helmets on Miners.',
  },
  {
    name: 'Merchant Caravan Surplus',
    effect: 'Hardwoods, Hides, and Charcoal drop -35% for 3 days.',
    strategy: 'Stockpile cheap woods, hides, and fuel in your Material Silo.',
  },
  {
    name: 'Arcanum Convergence',
    effect: 'Gemstones, Orbs, Staves, and Auctions surge (+50% payout, +35% Fame).',
    strategy: 'Hold Epic+ Orbs, Staves, and Rings for Grand Auctions and Mages Guild.',
  },
];

export const STORAGE_TIERS = [
  {
    facility: 'Material Silo',
    starterCap: '120 units',
    maxCap: 'Uncapped (Modular Warehouse Wings)',
    purpose: 'Holds Metals, Woods, Hides, Gems, Cores, Alloys, and Purity grades for market timing.',
  },
  {
    facility: 'Finished Gear Vault',
    starterCap: '12 items',
    maxCap: 'Uncapped (Armory Racks)',
    purpose: 'Stores crafted gear so you can equip Miners/Hunters/Blacksmiths, run Biomes, or auction.',
  },
  {
    facility: 'Shop Display Shelves',
    starterCap: '4 slots',
    maxCap: '32+ Display Racks',
    purpose: 'Active showroom slots visible to daily Adventurers and Guild Quartermasters.',
  },
  {
    facility: 'Set Pedestals',
    starterCap: '1 pedestal (unlocked via Fame)',
    maxCap: '8+ Grand Pedestals',
    purpose: 'Locks matching Set pieces together; selling a full Set triggers huge Collector profits.',
  },
];

