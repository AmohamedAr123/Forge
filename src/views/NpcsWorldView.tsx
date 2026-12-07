import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  Gift,
  Handshake,
  Pickaxe,
  RefreshCw,
  Shield,
  Store,
  Swords,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import { MaterialIconSvg } from '../components/MaterialIconSvg';
import { NpcPortraitSvg } from '../components/NpcPortraitSvg';
import {
  evaluateExpeditionForecast,
  useGameState,
  type PlayerLoadout,
  type VaultGearItem,
} from '../context/GameStateContext';
import { MATERIALS } from '../data/materials';
import {
  generateRandomNpc,
  getRelationshipTierLabel,
  NPC_PART_CATALOG,
  TOTAL_NPC_MODULAR_PARTS,
  type GeneratedNpc,
  type NpcRole,
} from '../data/npcParts';
import {
  BIOMES,
  DYNAMIC_MARKET_EVENTS,
  EXPEDITION_ZONES,
  GUILDS,
  GUILD_CONTRACTS,
  QUALITY_CLASSES,
  STORAGE_TIERS,
  WORLD_ENTITIES,
} from '../data/systemsAndLore';
import type { MaterialPurityId, WorkerRole } from '../types/wiki';

const NPC_ROLES: NpcRole[] = [
  'Customer / Adventurer',
  'Independent Merchant',
  'Miner',
  'Hunter',
  'Hired Employee',
  'Guild Envoy',
];

const ARMOR_TYPES = new Set([
  'helmets',
  'chestplates',
  'light_armor',
  'gauntlets',
  'greaves',
  'cloaks',
  'shields',
]);

function isPrimaryCompatible(role: WorkerRole, item: VaultGearItem): boolean {
  if (role === 'miner') return item.typeId === 'pickaxes';
  if (role === 'blacksmith') return item.typeId === 'forge_hammers';
  if (role === 'merchant') return item.typeId === 'jewelry' || item.typeId === 'cloaks';
  // hunter
  return (
    item.rpgStats.category === 'weapon' ||
    item.typeId === 'bows' ||
    item.typeId === 'crossbows' ||
    item.typeId === 'spears' ||
    item.typeId === 'daggers'
  );
}

export function NpcsWorldView() {
  const {
    state,
    activeMarketEventSpec,
    dailyWageTotal,
    dailyHearthUpkeep,
    guildTaxDiscountPct,
    dispatch,
    adjustStats,
    repairVaultGear,
  } = useGameState();

  const [roleFilter, setRoleFilter] = useState<NpcRole>('Customer / Adventurer');
  const [npc, setNpc] = useState<GeneratedNpc>(() => generateRandomNpc('Customer / Adventurer'));
  const [interactionLog, setInteractionLog] = useState<string>(
    'Adjust gifts, discounts, or negotiations below to build NPC bonds and Total Fame.'
  );

  // Worker Expedition state
  const dispatchableWorkers = useMemo(
    () => state.workers.filter((w) => w.role === 'miner' || w.role === 'hunter'),
    [state.workers]
  );
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>(
    () => dispatchableWorkers[0]?.id ?? ''
  );
  const activeWorker = useMemo(
    () =>
      dispatchableWorkers.find((w) => w.id === selectedWorkerId) ??
      dispatchableWorkers[0] ??
      null,
    [dispatchableWorkers, selectedWorkerId]
  );

  const matchingZones = useMemo(
    () =>
      activeWorker
        ? EXPEDITION_ZONES.filter((z) => z.workerRole === activeWorker.role)
        : EXPEDITION_ZONES.filter((z) => z.workerRole === 'miner'),
    [activeWorker]
  );
  const [selectedZoneId, setSelectedZoneId] = useState<string>(EXPEDITION_ZONES[0].id);
  const activeZone = useMemo(
    () => matchingZones.find((z) => z.id === selectedZoneId) ?? matchingZones[0],
    [matchingZones, selectedZoneId]
  );
  const [stance, setStance] = useState<'cautious' | 'deep'>('cautious');
  const [crewFeedback, setCrewFeedback] = useState<string | null>(null);
  const [guildFeedback, setGuildFeedback] = useState<string | null>(null);

  // Personal Biome Combat state
  const [selectedBiomeId, setSelectedBiomeId] = useState<string>(BIOMES[0].id);
  const [biomeLog, setBiomeLog] = useState<string | null>(null);

  const npcSocialKey = `${state.day}_${npc.name}`;
  const npcDailyInteractions = state.dailyNpcChats[npcSocialKey] ?? 0;
  const maxDailyNpcInteractions = 3;

  const rerollNpc = (role?: NpcRole) => {
    const targetRole = role ?? roleFilter;
    setNpc(generateRandomNpc(targetRole));
    setInteractionLog('Generated a new persistent NPC with procedural appearance and story.');
  };

  const applyRelationDelta = (delta: number, fameDelta: number, message: string, countsTowardDailyLimit = true) => {
    if (countsTowardDailyLimit && npcDailyInteractions >= maxDailyNpcInteractions) {
      setInteractionLog(`${npc.name} has already reached today's social limit (${maxDailyNpcInteractions}/${maxDailyNpcInteractions}). Advance the day to interact again.`);
      return;
    }
    if (countsTowardDailyLimit) {
      dispatch({ type: 'TOWN_NPC_CHAT', npcKey: npcSocialKey, currentScore: npc.relationshipScore });
    }
    setNpc((prev) => {
      const nextScore = Math.max(-100, Math.min(100, prev.relationshipScore + delta));
      const nextNeg = Math.max(6, Math.min(97, Math.round(42 + nextScore * 0.45)));
      return {
        ...prev,
        relationshipScore: nextScore,
        relationshipTier: getRelationshipTierLabel(nextScore),
        negotiationAcceptChance: nextNeg,
      };
    });
    if (fameDelta !== 0) adjustStats(0, fameDelta, false);
    setInteractionLog(message);
  };

  const handleNegotiate = () => {
    if (npcDailyInteractions >= maxDailyNpcInteractions) {
      setInteractionLog(`${npc.name} is done bargaining for today (${maxDailyNpcInteractions}/${maxDailyNpcInteractions}).`);
      return;
    }
    const roll = Math.random() * 100;
    if (roll <= npc.negotiationAcceptChance) {
      applyRelationDelta(
        3,
        6,
        `Negotiation accepted (${Math.round(roll)} <= ${npc.negotiationAcceptChance}%)! Earned +3 Liking and +6 Fame.`
      );
    } else {
      applyRelationDelta(
        -12,
        -2,
        `Negotiation rejected (${Math.round(roll)} > ${npc.negotiationAcceptChance}%)! Liking dropped by -12.`
      );
    }
  };

  const cycleTrait = (
    key: 'hairStyle' | 'beardStyle' | 'scarOrMark' | 'outfitStyle' | 'hatOrHelm',
    len: number
  ) => {
    setNpc((prev) => ({
      ...prev,
      traits: {
        ...prev.traits,
        [key]: (prev.traits[key] + 1) % len,
      },
    }));
  };

  const expeditionForecast = useMemo(() => {
    if (!activeWorker || !activeZone) return null;
    const pity = state.expeditionPity[activeZone.id] ?? 0;
    return evaluateExpeditionForecast(
      activeWorker,
      activeZone,
      stance,
      state.gearVault,
      activeMarketEventSpec,
      pity
    );
  }, [activeWorker, activeZone, stance, state.gearVault, state.expeditionPity, activeMarketEventSpec]);

  // Combined Player Combat Loadout Stats
  const loadoutItems = useMemo(() => {
    const get = (id: string | null) =>
      id ? state.gearVault.find((g) => g.id === id) ?? null : null;
    return {
      weapon: get(state.playerLoadout.weaponId),
      armor: get(state.playerLoadout.armorId),
      offhand: get(state.playerLoadout.offhandId),
      trinket: get(state.playerLoadout.trinketId),
    };
  }, [state.playerLoadout, state.gearVault]);

  const combinedCombatStats = useMemo(() => {
    const pieces = Object.values(loadoutItems).filter(
      (g): g is VaultGearItem => g !== null && g.durability > 0
    );
    let attackOrMagic = 14;
    let attackSpeed = 1.1;
    let critChance = 6;
    let defense = 6;
    let magicResist = 4;
    let maxHealth = 120;
    let dodgePct = 8;
    let elemDmg = 0;
    let lifesteal = 0;
    let totalWeight = 0;

    pieces.forEach((g) => {
      totalWeight += g.weightKg;
      const s = g.rpgStats;
      if (s.category === 'weapon') {
        attackOrMagic += s.attackPower ?? 10;
        attackSpeed = s.attackSpeed ?? attackSpeed;
        critChance += s.critChance ?? 0;
      } else if (s.category === 'magic') {
        attackOrMagic += s.magicPower ?? 12;
        critChance += Math.round((s.castSpeed ?? 10) * 0.4);
      } else {
        defense += s.defense ?? 0;
        magicResist += s.magicResist ?? 0;
        maxHealth += s.maxHealth ?? 0;
        dodgePct += s.dodgeMoveSpeed ?? 0;
      }
      if (s.elementalDamage) elemDmg += s.elementalDamage.amount;
      lifesteal += s.lifestealPct ?? 0;
    });

    const dps = Math.round((attackOrMagic + elemDmg) * attackSpeed * (1 + critChance / 180));
    const powerRating = Math.round(dps * 1.4 + defense * 1.3 + magicResist * 0.9 + maxHealth * 0.25 + dodgePct * 0.8);

    return {
      dps,
      attackOrMagic,
      attackSpeed: Number(attackSpeed.toFixed(2)),
      critChance: Math.min(75, critChance),
      defense,
      magicResist,
      maxHealth,
      dodgePct: Math.max(0, dodgePct),
      elemDmg,
      lifesteal: Math.min(30, lifesteal),
      totalWeight: Number(totalWeight.toFixed(2)),
      powerRating,
      brokenCount: Object.values(loadoutItems).filter((g) => g && g.durability <= 0).length,
    };
  }, [loadoutItems]);

  const handleRunPersonalBiome = () => {
    const biome = BIOMES.find((b) => b.id === selectedBiomeId) ?? BIOMES[0];
    const isEndless = biome.id === 'endless_abyss';
    const effectiveDanger = isEndless
      ? biome.dangerRating + (state.endlessDepthUnlocked - 1) * 28
      : biome.dangerRating;

    if (combinedCombatStats.brokenCount > 0) {
      setBiomeLog('Repair your broken equipped gear in the Crew/Vault panel before entering combat!');
      return;
    }

    const ratio = combinedCombatStats.powerRating / Math.max(20, effectiveDanger * 1.45);
    const winChance = Math.max(12, Math.min(96, Math.round(52 + (ratio - 1) * 60)));
    const victory = Math.random() * 100 <= winChance;

    const biomeDrops: Record<string, string[]> = {
      sootwood: ['bog_iron', 'ashwood', 'boarhide', 'malachite_ore', 'pyrite_dust', 'alpha_tusk_ivory'],
      frostpeak: ['carbon_steel', 'frostsilver', 'sapphire', 'glacial_amber', 'frost_marrow', 'glacier_heart'],
      cinder_rift: ['embersteel', 'obsidian_iron', 'drake_carapace', 'pyroclast_ruby', 'cinder_heart', 'phoenix_ash_plume'],
      sunken_vault: ['mithril', 'petrified_yew', 'lumina_sap', 'astral_silk', 'orichalcum_ore', 'titan_spark'],
      endless_abyss: [
        'void_titanium',
        'star_iron',
        'heart_ebony',
        'celestial_cypress',
        'shadow_pelt',
        'void_opal',
        'celestial_iridium',
        'world_soul_coal',
        'abyssal_shard',
        'chronos_core',
      ],
    };

    const pool = biomeDrops[biome.id] ?? ['bog_iron'];
    const lootMaterials: { materialId: string; qty: number; purity: MaterialPurityId }[] = [];

    if (victory) {
      const m1 = pool[Math.floor(Math.random() * Math.max(1, pool.length - 1))];
      const bossMat = pool[pool.length - 1];
      lootMaterials.push({
        materialId: m1,
        qty: 2 + Math.floor(Math.random() * 2),
        purity: Math.random() < 0.35 ? 'Pure' : 'Standard',
      });
      if (Math.random() < 0.55 || isEndless) {
        lootMaterials.push({
          materialId: bossMat,
          qty: 1,
          purity: isEndless && state.endlessDepthUnlocked >= 3 ? 'Radiant' : 'Pure',
        });
      }
    }

    const goldReward = victory ? Math.round(effectiveDanger * 4.5 + 35) : 0;
    const fameReward = victory ? Math.round(effectiveDanger * 0.25 + 8) : 2;
    const durabilityLoss = victory ? 8 : 16;

    dispatch({
      type: 'COMPLETE_BIOME_RUN',
      biomeId: biome.id,
      victory,
      goldReward,
      fameReward,
      lootMaterials,
      durabilityLoss,
      advanceEndless: victory && isEndless,
    });

    if (victory) {
      const dropNames = lootMaterials
        .map((d) => {
          const mat = MATERIALS.find((m) => m.id === d.materialId);
          return `${d.qty}× ${mat?.name ?? d.materialId} (${d.purity})`;
        })
        .join(', ');
      setBiomeLog(
        `Victory in ${biome.name}${isEndless ? ` (Depth ${state.endlessDepthUnlocked})` : ''}! Earned ${goldReward}g, +${fameReward} Fame, and looted ${dropNames}. (-${durabilityLoss} Dur)`
      );
    } else {
      setBiomeLog(
        `Retreated from ${biome.name} (Rating ${combinedCombatStats.powerRating} vs Threat ${effectiveDanger}, ${winChance}% odds). Forge stronger gear or raise Defense/DPS! (-${durabilityLoss} Dur)`
      );
    }
  };

  const biomeMaterials = [
    MATERIALS.find((m) => m.id === 'bog_iron'),
    MATERIALS.find((m) => m.id === 'frostsilver'),
    MATERIALS.find((m) => m.id === 'cinder_heart'),
    MATERIALS.find((m) => m.id === 'astral_quartz'),
    MATERIALS.find((m) => m.id === 'abyssal_shard'),
  ].filter((m): m is NonNullable<typeof m> => Boolean(m));

  return (
    <div className="space-y-12">
      {/* 1. Procedural NPC Studio & Modular Parts */}
      <section className="space-y-6">
        <div className="space-y-2">
          <div className="text-xs font-mono text-amber-400">
            Universal Relationships · {TOTAL_NPC_MODULAR_PARTS} Modular Visual Parts Across All Roles
          </div>
          <h1 className="font-display text-3xl font-bold text-[#F3EFE6]">
            Crew Payroll, Worker Expeditions, Guilds &amp; Biomes
          </h1>
          <p className="text-sm text-stone-300 max-w-3xl leading-relaxed">
            Hire Blacksmiths, Merchants, Miners, and Hunters onto your active payroll, equip them
            with crafted Pickaxes, Forge Hammers, Weapons, and Armor from your Vault, fulfill
            Five-Guild calibration contracts, and battle through Biomes and the Endless Abyss.
          </p>
        </div>

        {/* Role Selector */}
        <div className="flex flex-wrap items-center gap-2">
          {NPC_ROLES.map((r) => (
            <button
              key={r}
              onClick={() => {
                setRoleFilter(r);
                rerollNpc(r);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                roleFilter === r
                  ? 'bg-amber-500 text-[#0B0D11]'
                  : 'bg-[#12151C] border border-slate-400/15 text-stone-300 hover:text-white'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {/* Interactive NPC Card */}
        <div className="grid lg:grid-cols-12 gap-6 rounded-xl border border-amber-500/20 bg-[#12151C] p-6">
          <div className="lg:col-span-4 flex flex-col items-center space-y-4">
            <NpcPortraitSvg traits={npc.traits} className="w-44 h-44" />

            <button
              onClick={() => rerollNpc()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] font-semibold text-xs transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Generate Random {roleFilter}</span>
            </button>

            <div className="w-full grid grid-cols-2 gap-2 text-[11px]">
              <button
                onClick={() => cycleTrait('hairStyle', NPC_PART_CATALOG.hairStyles.length)}
                className="px-2.5 py-1.5 rounded bg-[#181C24] border border-slate-400/15 text-stone-300 hover:text-white truncate cursor-pointer"
              >
                Hair: {NPC_PART_CATALOG.hairStyles[npc.traits.hairStyle]}
              </button>
              <button
                onClick={() => cycleTrait('beardStyle', NPC_PART_CATALOG.beards.length)}
                className="px-2.5 py-1.5 rounded bg-[#181C24] border border-slate-400/15 text-stone-300 hover:text-white truncate cursor-pointer"
              >
                Beard: {NPC_PART_CATALOG.beards[npc.traits.beardStyle]}
              </button>
              <button
                onClick={() => cycleTrait('scarOrMark', NPC_PART_CATALOG.scarsAndMarks.length)}
                className="px-2.5 py-1.5 rounded bg-[#181C24] border border-slate-400/15 text-stone-300 hover:text-white truncate cursor-pointer"
              >
                Mark: {NPC_PART_CATALOG.scarsAndMarks[npc.traits.scarOrMark]}
              </button>
              <button
                onClick={() => cycleTrait('hatOrHelm', NPC_PART_CATALOG.hatsAndHelms.length)}
                className="px-2.5 py-1.5 rounded bg-[#181C24] border border-slate-400/15 text-stone-300 hover:text-white truncate cursor-pointer"
              >
                Head: {NPC_PART_CATALOG.hatsAndHelms[npc.traits.hatOrHelm]}
              </button>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-400/10">
              <div>
                <div className="text-xs font-mono text-amber-400">
                  {npc.role} · {npc.guildAffiliation}
                </div>
                <h2 className="font-display text-2xl font-bold text-[#F3EFE6] mt-0.5">
                  {npc.name}
                </h2>
                <div className="text-xs text-stone-400 mt-1">
                  Personality: {npc.personalities.join(' & ')} · Favorite Gift: {npc.favoriteGift}
                </div>
              </div>

              <div className="text-left sm:text-right">
                <div className="text-xs text-stone-400">Relationship · Total Fame</div>
                <div className="font-mono tabular-nums text-lg font-semibold text-amber-400">
                  {npc.relationshipTier} ({npc.relationshipScore > 0 ? `+${npc.relationshipScore}` : npc.relationshipScore}) · {state.fame} Fame
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg bg-[#181C24] p-3">
                <div className="text-stone-400">Desired Gear</div>
                <div className="text-stone-200 mt-0.5">{npc.preferredGear}</div>
              </div>
              <div className="rounded-lg bg-[#181C24] p-3">
                <div className="text-stone-400">Weight Tolerance</div>
                <div className="text-stone-200 mt-0.5">{npc.weightPreference}</div>
              </div>
              <div className="rounded-lg bg-[#181C24] p-3">
                <div className="text-stone-400">Negotiation Odds</div>
                <div className="font-mono tabular-nums text-sm font-semibold text-amber-400 mt-0.5">
                  {npc.negotiationAcceptChance}% Accept
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-stone-200">
                Long-Term Evolving Story Arc
              </div>
              <div className="space-y-1 text-xs text-stone-300">
                {npc.storyChapters.map((ch) => (
                  <div key={ch}>{ch}</div>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-slate-400/10">
              <div className="flex items-center justify-between text-[11px] font-mono text-stone-400">
                <span>Daily Social Interactions Used</span>
                <span className={npcDailyInteractions >= maxDailyNpcInteractions ? 'text-rose-300' : 'text-amber-300'}>
                  {Math.min(maxDailyNpcInteractions, npcDailyInteractions)} / {maxDailyNpcInteractions} today
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={npcDailyInteractions >= maxDailyNpcInteractions}
                  onClick={() =>
                    applyRelationDelta(
                      12,
                      8,
                      `Gave ${npc.favoriteGift}! Liking rose +12 and Fame increased +8.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181C24] border border-slate-400/20 hover:border-amber-500/50 disabled:opacity-40 text-xs text-stone-200 cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5 text-amber-400" />
                  <span>Give Gift (+12 Liking)</span>
                </button>
                <button
                  disabled={npcDailyInteractions >= maxDailyNpcInteractions}
                  onClick={() =>
                    applyRelationDelta(
                      9,
                      5,
                      'Offered a fair discount on quality work! Liking +9, Fame +5.'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181C24] border border-slate-400/20 hover:border-amber-500/50 disabled:opacity-40 text-xs text-stone-200 cursor-pointer"
                >
                  <Store className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Fair Discount (+9 Liking)</span>
                </button>
                <button
                  disabled={npcDailyInteractions >= maxDailyNpcInteractions}
                  onClick={() =>
                    applyRelationDelta(
                      14,
                      12,
                      'Delivered custom order ahead of deadline! Liking +14, Fame +12.'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181C24] border border-slate-400/20 hover:border-amber-500/50 disabled:opacity-40 text-xs text-stone-200 cursor-pointer"
                >
                  <Handshake className="w-3.5 h-3.5 text-sky-400" />
                  <span>Deliver On Time (+14 Liking)</span>
                </button>
                <button
                  disabled={npcDailyInteractions >= maxDailyNpcInteractions}
                  onClick={handleNegotiate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 disabled:opacity-40 text-xs text-amber-300 cursor-pointer"
                >
                  <span>Attempt Price Negotiation ({npc.negotiationAcceptChance}%)</span>
                </button>
              </div>
              <div className="text-xs text-stone-400">{interactionLog}</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ACTIVE CREW ROSTER, PAYROLL, GEAR ASSIGNMENT & PAID EXPEDITIONS */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-amber-400" />
              <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
                Workshop Crew, Daily Payroll &amp; Paid Expeditions
              </h2>
            </div>
            <p className="text-xs text-stone-400">
              Every worker charges a daily wage settled at end-of-day. Equip Pickaxes on Miners,
              Forge Hammers on Blacksmiths, and Weapons/Armor on Hunters.
            </p>
          </div>

          <div className="rounded-lg border border-amber-500/25 bg-[#12151C] px-4 py-2 text-xs font-mono flex flex-wrap items-center gap-3">
            <span>
              Treasury: <strong className="text-amber-300">{state.gold}g</strong>
            </span>
            <span className="text-stone-600">·</span>
            <span>
              Payroll: <strong className="text-rose-300">{dailyWageTotal}g/day</strong>
            </span>
            <span className="text-stone-600">·</span>
            <span>
              Hearth: <strong className="text-orange-300">~{dailyHearthUpkeep.goldCost}g/day</strong>
            </span>
          </div>
        </div>

        {crewFeedback && (
          <div className="rounded-xl border border-amber-500/35 bg-[#1B160D] px-4 py-3 text-xs text-amber-200">
            {crewFeedback}
          </div>
        )}

        {/* Hired Roster */}
        <div className="grid md:grid-cols-2 gap-4">
          {state.workers.map((w) => {
            const primaryGear = w.equippedPrimaryId
              ? state.gearVault.find((g) => g.id === w.equippedPrimaryId) ?? null
              : null;
            const armorGear = w.equippedArmorId
              ? state.gearVault.find((g) => g.id === w.equippedArmorId) ?? null
              : null;

            const compatiblePrimaries = state.gearVault.filter(
              (g) =>
                isPrimaryCompatible(w.role, g) &&
                (!g.assignedToWorkerId || g.assignedToWorkerId === w.id)
            );
            const compatibleArmors = state.gearVault.filter(
              (g) =>
                ARMOR_TYPES.has(g.typeId) &&
                (!g.assignedToWorkerId || g.assignedToWorkerId === w.id)
            );

            return (
              <div
                key={w.id}
                className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <NpcPortraitSvg traits={w.traits} className="w-14 h-14 shrink-0" />
                    <div>
                      <div className="text-xs font-mono uppercase text-amber-400">
                        {w.role} · Lv {w.level} ({w.xp}/100 XP)
                      </div>
                      <h3 className="font-display text-base font-bold text-[#F3EFE6]">{w.name}</h3>
                      <div className="text-[11px] text-stone-400">{w.specialty}</div>
                    </div>
                  </div>
                  <div className="text-right text-xs font-mono">
                    <div className="text-rose-300">{w.dailyWage}g / day</div>
                    <div className="text-emerald-300">Morale {w.morale}%</div>
                    <button
                      onClick={() => {
                        dispatch({ type: 'FIRE_WORKER', workerId: w.id });
                        setCrewFeedback(`Dismissed ${w.name} from payroll.`);
                      }}
                      className="text-[11px] text-stone-500 hover:text-rose-400 mt-1 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>

                {/* Gear Slots */}
                <div className="grid sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-400/10 text-xs">
                  <div className="space-y-1">
                    <label className="text-[11px] text-stone-400 block">
                      {w.role === 'miner'
                        ? 'Equipped Pickaxe'
                        : w.role === 'blacksmith'
                        ? 'Equipped Forge Hammer'
                        : w.role === 'hunter'
                        ? 'Equipped Weapon'
                        : 'Equipped Charm/Cloak'}
                    </label>
                    <select
                      value={w.equippedPrimaryId ?? ''}
                      onChange={(e) =>
                        dispatch({
                          type: 'EQUIP_WORKER_GEAR',
                          workerId: w.id,
                          slot: 'primary',
                          gearId: e.target.value || null,
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-md bg-[#0B0D11] border border-slate-400/20 text-xs text-stone-100"
                    >
                      <option value="">-- Unarmed / Bare Hands --</option>
                      {compatiblePrimaries.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({g.primaryStatLabel} {g.power} · {g.durability}/{g.maxDurability} Dur)
                        </option>
                      ))}
                    </select>
                    {primaryGear && (
                      <div className="flex items-center justify-between text-[11px] text-stone-400">
                        <span>
                          Durability: {primaryGear.durability}/{primaryGear.maxDurability}
                        </span>
                        {primaryGear.durability < primaryGear.maxDurability && (
                          <button
                            onClick={() => repairVaultGear(primaryGear.id)}
                            className="inline-flex items-center gap-1 text-amber-300 hover:underline cursor-pointer"
                          >
                            <Wrench className="w-3 h-3" /> Repair
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-stone-400 block">
                      Protective Armor / Shield
                    </label>
                    <select
                      value={w.equippedArmorId ?? ''}
                      onChange={(e) =>
                        dispatch({
                          type: 'EQUIP_WORKER_GEAR',
                          workerId: w.id,
                          slot: 'armor',
                          gearId: e.target.value || null,
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-md bg-[#0B0D11] border border-slate-400/20 text-xs text-stone-100"
                    >
                      <option value="">-- Cloth Tunic (0 Def) --</option>
                      {compatibleArmors.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} (Def {g.rpgStats.defense ?? g.power} · {g.durability}/{g.maxDurability} Dur)
                        </option>
                      ))}
                    </select>
                    {armorGear && (
                      <div className="flex items-center justify-between text-[11px] text-stone-400">
                        <span>
                          Durability: {armorGear.durability}/{armorGear.maxDurability}
                        </span>
                        {armorGear.durability < armorGear.maxDurability && (
                          <button
                            onClick={() => repairVaultGear(armorGear.id)}
                            className="inline-flex items-center gap-1 text-amber-300 hover:underline cursor-pointer"
                          >
                            <Wrench className="w-3 h-3" /> Repair
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Hire Candidates */}
        <div className="rounded-xl border border-slate-400/15 bg-[#12151C] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F3EFE6]">
              <UserPlus className="w-4 h-4 text-amber-400" />
              <span>Tavern &amp; Guild Hiring Board (Refreshes Every 3 Days)</span>
            </div>
            <span className="text-xs text-stone-400">Blacksmiths boost research &amp; forge quality</span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {state.hireCandidates.map((c) => (
              <div
                key={c.id}
                className="rounded-lg bg-[#181C24] border border-slate-400/15 p-3 space-y-2 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <NpcPortraitSvg traits={c.traits} className="w-10 h-10 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-semibold text-[#F3EFE6] truncate">{c.name}</div>
                    <div className="text-[11px] text-amber-400 capitalize">
                      {c.role} · Lv {c.level}
                    </div>
                  </div>
                </div>
                <div className="text-[11px] text-stone-400">{c.specialty}</div>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono text-stone-300">{c.dailyWage}g/d</span>
                  <button
                    disabled={state.gold < c.hireCost}
                    onClick={() => {
                      dispatch({ type: 'HIRE_WORKER', candidateId: c.id });
                      setCrewFeedback(`Hired ${c.name} (${c.role}) for ${c.hireCost}g!`);
                    }}
                    className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0B0D11] font-semibold cursor-pointer"
                  >
                    Hire ({c.hireCost}g)
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Paid Miner & Hunter Expedition Console */}
        <div className="rounded-xl border border-amber-500/25 bg-[#12151C] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Pickaxe className="w-5 h-5 text-amber-400" />
              <h3 className="font-display text-xl font-bold text-[#F3EFE6]">
                Paid Miner &amp; Hunter Expeditions (Primary Source of Tier 2–3 Materials)
              </h3>
            </div>
            <span className="text-xs font-mono text-emerald-300">
              +5% Tracking Pity per missed rare drop
            </span>
          </div>

          {dispatchableWorkers.length === 0 ? (
            <p className="text-xs text-stone-400">
              Hire at least one Miner or Hunter above to launch resource expeditions.
            </p>
          ) : (
            <div className="grid lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-6 space-y-3 text-xs">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-stone-400 mb-1">1. Select Worker</label>
                    <select
                      value={activeWorker?.id ?? ''}
                      onChange={(e) => {
                        setSelectedWorkerId(e.target.value);
                        const w = dispatchableWorkers.find((x) => x.id === e.target.value);
                        if (w) {
                          const firstZone = EXPEDITION_ZONES.find((z) => z.workerRole === w.role);
                          if (firstZone) setSelectedZoneId(firstZone.id);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-stone-100"
                    >
                      {dispatchableWorkers.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({w.role} Lv {w.level})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-stone-400 mb-1">2. Risk Stance</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => setStance('cautious')}
                        className={`py-2 rounded-lg border font-medium cursor-pointer ${
                          stance === 'cautious'
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                            : 'border-slate-400/20 bg-[#0B0D11] text-stone-300'
                        }`}
                      >
                        Cautious (+14% Safe)
                      </button>
                      <button
                        onClick={() => setStance('deep')}
                        className={`py-2 rounded-lg border font-medium cursor-pointer ${
                          stance === 'deep'
                            ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                            : 'border-slate-400/20 bg-[#0B0D11] text-stone-300'
                        }`}
                      >
                        Deep Hunt (+Yield/Rare)
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-stone-400 mb-1">
                    3. Target Vein or Giant Beast Hunt
                  </label>
                  <select
                    value={activeZone?.id ?? ''}
                    onChange={(e) => setSelectedZoneId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-stone-100"
                  >
                    {matchingZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} ({z.tierLabel} · Fee {z.feeGold.toLocaleString()}g)
                      </option>
                    ))}
                  </select>
                </div>

                {activeZone && (
                  <div className="rounded-lg bg-[#181C24] p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#F3EFE6]">{activeZone.name}</span>
                      <span className="font-mono text-amber-300">
                        Fee: {activeZone.feeGold.toLocaleString()}g
                      </span>
                    </div>
                    <p className="text-stone-300">{activeZone.summary}</p>
                    <div className="text-[11px] text-amber-300">
                      Rare Target:{' '}
                      {MATERIALS.find((m) => m.id === activeZone.rareDropTargetId)?.name ??
                        activeZone.rareDropTargetId}{' '}
                      · Secondary:{' '}
                      {activeZone.secondaryDropIds
                        .map((id) => MATERIALS.find((m) => m.id === id)?.name ?? id)
                        .join(', ')}
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-mono">
                      {activeZone.minMiningPower !== undefined && (
                        <span className="px-2 py-0.5 rounded bg-[#0B0D11] border border-amber-500/30 text-amber-300">
                          Min Mining Power: {activeZone.minMiningPower}
                        </span>
                      )}
                      {activeZone.minAttackPower !== undefined && (
                        <span className="px-2 py-0.5 rounded bg-[#0B0D11] border border-rose-500/30 text-rose-300">
                          Min Attack Power: {activeZone.minAttackPower}
                        </span>
                      )}
                      {activeZone.minArmorPen !== undefined && (
                        <span className="px-2 py-0.5 rounded bg-[#0B0D11] border border-orange-500/30 text-orange-300">
                          Min Armor Pen: {activeZone.minArmorPen}%
                        </span>
                      )}
                      {activeZone.minDefense !== undefined && activeZone.minDefense > 0 && (
                        <span className="px-2 py-0.5 rounded bg-[#0B0D11] border border-sky-500/30 text-sky-300">
                          Min Armor Def: {activeZone.minDefense}
                        </span>
                      )}
                    </div>
                    <div className="pt-1.5 border-t border-slate-400/10 flex flex-wrap gap-1.5">
                      {activeZone.entityIds.map((eid) => {
                        const ent = WORLD_ENTITIES.find((e) => e.id === eid);
                        if (!ent) return null;
                        return (
                          <span
                            key={eid}
                            className="px-2 py-0.5 rounded bg-[#0B0D11] border border-slate-400/20 text-[10px] text-stone-300 font-mono"
                          >
                            {ent.name} ({ent.entityType.replace('_', ' ')} · {ent.requiredPower}+ Pwr)
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 3-Factor Pre-Departure Odds & Dispatch */}
              <div className="lg:col-span-6 space-y-3 rounded-xl bg-[#181C24] border border-slate-400/15 p-4 text-xs">
                {activeZone && expeditionForecast && activeWorker && (
                  <>
                    <div className="flex items-center justify-between border-b border-slate-400/10 pb-2">
                      <span className="font-mono uppercase tracking-wider text-amber-400">
                        Pre-Departure 3-Factor Odds
                      </span>
                      <span className="font-mono font-bold text-stone-100">
                        Success: {expeditionForecast.successChance}%
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded bg-[#0B0D11] p-2.5">
                        <div className="text-[10px] text-stone-400">1. Level vs Diff</div>
                        <div
                          className={`font-mono font-semibold ${
                            expeditionForecast.levelVsDiffScore >= 0
                              ? 'text-emerald-300'
                              : 'text-rose-300'
                          }`}
                        >
                          Lv {activeWorker.level} vs {activeZone.difficulty}
                        </div>
                      </div>
                      <div className="rounded bg-[#0B0D11] p-2.5">
                        <div className="text-[10px] text-stone-400">2. Gear vs Req</div>
                        <div
                          className={`font-mono font-semibold ${
                            expeditionForecast.gearRequirementMet
                              ? 'text-emerald-300'
                              : 'text-rose-400'
                          }`}
                        >
                          {expeditionForecast.gearPowerScore} / {expeditionForecast.gearRequirement}
                        </div>
                      </div>
                      <div className="rounded bg-[#0B0D11] p-2.5">
                        <div className="text-[10px] text-stone-400">3. Rare Drop (+Pity)</div>
                        <div className="font-mono font-semibold text-sky-300">
                          {expeditionForecast.rareDropChance}% (+{expeditionForecast.pityBonus}%)
                        </div>
                      </div>
                    </div>

                    {expeditionForecast.unmetStatRequirements.length > 0 && (
                      <div className="rounded-lg border border-amber-500/40 bg-[#1B160D] p-2.5 text-[11px] font-mono text-amber-200 space-y-1">
                        <div className="text-amber-400 font-semibold">Unmet Expedition Gear Gates:</div>
                        <div>{expeditionForecast.unmetStatRequirements.join(' · ')}</div>
                      </div>
                    )}

                    {expeditionForecast.warningText && (
                      <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 flex items-start gap-2 text-rose-300">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{expeditionForecast.warningText}</span>
                      </div>
                    )}

                    <button
                      disabled={state.gold < activeZone.feeGold}
                      onClick={() => {
                        dispatch({
                          type: 'RUN_WORKER_EXPEDITION',
                          workerId: activeWorker.id,
                          zoneId: activeZone.id,
                          stance,
                        });
                        setCrewFeedback(null);
                      }}
                      className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0B0D11] font-semibold text-sm cursor-pointer transition-colors"
                    >
                      Dispatch {activeWorker.name} ({activeZone.feeGold.toLocaleString()}g Fee)
                    </button>
                  </>
                )}

                {state.lastExpeditionReport && (
                  <div className="rounded-lg border border-amber-500/25 bg-[#12151C] p-3 space-y-1.5">
                    <div className="flex items-center justify-between font-semibold text-amber-300">
                      <span>Latest Expedition Result</span>
                      <span className="font-mono text-[11px]">
                        -{state.lastExpeditionReport.durabilityLost} Tool Dur · +{state.lastExpeditionReport.xpGained} XP
                      </span>
                    </div>
                    <p className="text-stone-200">{state.lastExpeditionReport.summary}</p>
                    {state.lastExpeditionReport.gainedMaterials.length > 0 && (
                      <div className="text-[11px] font-mono text-emerald-300">
                        Loot:{' '}
                        {state.lastExpeditionReport.gainedMaterials
                          .map((m) => `${m.qty}× ${m.name} (${m.purity})`)
                          .join(' · ')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 3. Five Guilds Calibration & Contracts */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
              Five Guilds Calibration &amp; Delivery Contracts
            </h2>
          </div>
          <span className="text-xs font-mono text-emerald-300">
            Active Trade Tax Discount: -{guildTaxDiscountPct}% (Cartel + Garrison Standing)
          </span>
        </div>

        {guildFeedback && (
          <div className="rounded-xl border border-amber-500/35 bg-[#1B160D] px-4 py-3 text-xs text-amber-200">
            {guildFeedback}
          </div>
        )}

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {GUILDS.map((g) => {
            const standing = state.guildStandings[g.id] ?? 0;
            const contract = GUILD_CONTRACTS.find((c) => c.guildId === g.id);
            const qualifyingGear = contract
              ? state.gearVault.filter((item) => {
                  const qSpec = QUALITY_CLASSES.find((q) => q.id === item.qualityClass);
                  const qOrd = qSpec?.tierOrder ?? 0;
                  if (!contract.requiredTypeIds.includes(item.typeId)) return false;
                  if (qOrd < contract.minQualityTier) return false;
                  if (contract.maxWeightKg && item.weightKg > contract.maxWeightKg) return false;
                  if (contract.minDurability && item.durability < contract.minDurability) return false;
                  return true;
                })
              : [];

            return (
              <div
                key={g.id}
                className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#F3EFE6]">{g.name}</h3>
                      <div className="text-xs text-stone-400 mt-0.5">{g.alignment}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#181C24] border border-amber-500/30 font-mono text-xs text-amber-300 shrink-0">
                      Rep {standing}/100
                    </span>
                  </div>

                  <div className="h-1.5 rounded-full bg-[#0B0D11] overflow-hidden">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${Math.min(100, standing)}%` }}
                    />
                  </div>

                  <div className="text-xs space-y-1 text-stone-300 pt-1">
                    <div>
                      <strong className="text-amber-400">Values:</strong>{' '}
                      {g.preferredCharacteristics.slice(0, 3).join(' · ')}
                    </div>
                    <div className="text-rose-300/90 text-[11px]">{g.rivalryNote}</div>
                  </div>
                </div>

                {contract && (
                  <div className="rounded-lg bg-[#181C24] border border-slate-400/15 p-3 space-y-2 text-xs">
                    <div className="font-semibold text-[#F3EFE6]">{contract.title}</div>
                    <div className="text-[11px] text-stone-400">
                      Needs: {contract.requiredTypeIds.join(', ')} (
                      {QUALITY_CLASSES.find((q) => q.tierOrder === contract.minQualityTier)?.id}+
                      {contract.maxWeightKg ? ` · <=${contract.maxWeightKg}kg` : ''}
                      {contract.minDurability ? ` · >=${contract.minDurability} Dur` : ''})
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-amber-300">
                      <span>+{contract.rewardGold}g Base + Gear Value</span>
                      <span>+{contract.rewardReputation} Rep</span>
                    </div>
                    {qualifyingGear.length > 0 ? (
                      <button
                        onClick={() => {
                          const target = qualifyingGear[0];
                          dispatch({
                            type: 'FULFILL_GUILD_CONTRACT',
                            contractId: contract.id,
                            gearId: target.id,
                          });
                          setGuildFeedback(
                            `Delivered ${target.name} to ${g.name}! Earned contract gold, +${contract.rewardReputation} Standing, and +${contract.rewardFame} Fame.`
                          );
                        }}
                        className="w-full py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-[#0B0D11] font-semibold cursor-pointer"
                      >
                        Deliver {qualifyingGear[0].name}
                      </button>
                    ) : (
                      <div className="text-[11px] text-stone-500 italic">
                        Forge a qualifying piece in Forge Bench to fulfill.
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Playable Biomes & Endless Abyss Combat + Active Market Event */}
      <section className="space-y-5">
        <div className="rounded-xl border border-amber-500/20 bg-[#12151C] p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-amber-400">
              <Compass className="w-4 h-4" />
              <span>Personal Combat Loadout · Endless Abyss Depth {state.endlessDepthUnlocked}</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
              Biomes &amp; Endless Abyss (Wear Your Own Forged Gear)
            </h2>
            <p className="text-sm text-stone-300 leading-relaxed">
              Equip crafted Weapons, Armor, Shields, and Orbs/Jewelry from your Vault. Combat
              outcome scales directly from your RPG DPS, Defense, Weight/Dodge, Elemental Affixes,
              and Lifesteal—dropping Tier 2–3 Boss Cores unavailable in town shops.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {biomeMaterials.map((m) => (
              <MaterialIconSvg key={m.id} material={m} className="w-11 h-11" />
            ))}
          </div>
        </div>

        {/* Personal Loadout & Live Biome Encounter */}
        <div className="grid lg:grid-cols-12 gap-6 rounded-xl border border-amber-500/20 bg-[#12151C] p-6">
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F3EFE6] flex items-center gap-2">
                <Swords className="w-4 h-4 text-amber-400" />
                Your Combat Loadout
              </h3>
              <span className="font-mono text-xs text-amber-300">
                Power Rating: {combinedCombatStats.powerRating}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              {(
                [
                  {
                    slot: 'weaponId' as keyof PlayerLoadout,
                    label: 'Primary Weapon / Staff',
                    filter: (g: VaultGearItem) =>
                      g.rpgStats.category === 'weapon' || g.typeId === 'staves',
                  },
                  {
                    slot: 'armorId' as keyof PlayerLoadout,
                    label: 'Body Armor / Helm',
                    filter: (g: VaultGearItem) => g.rpgStats.category === 'armor',
                  },
                  {
                    slot: 'offhandId' as keyof PlayerLoadout,
                    label: 'Shield / Arcane Orb',
                    filter: (g: VaultGearItem) =>
                      g.typeId === 'shields' || g.typeId === 'orbs',
                  },
                  {
                    slot: 'trinketId' as keyof PlayerLoadout,
                    label: 'Ring / Amulet',
                    filter: (g: VaultGearItem) => g.typeId === 'jewelry',
                  },
                ] as const
              ).map((cfg) => (
                <div key={cfg.slot} className="space-y-1">
                  <label className="text-[11px] text-stone-400 block">{cfg.label}</label>
                  <select
                    value={state.playerLoadout[cfg.slot] ?? ''}
                    onChange={(e) =>
                      dispatch({
                        type: 'EQUIP_PLAYER_LOADOUT',
                        slot: cfg.slot,
                        gearId: e.target.value || null,
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-stone-100"
                  >
                    <option value="">-- None Equipped --</option>
                    {state.gearVault.filter(cfg.filter).map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.primaryStatLabel} {g.power} · {g.durability}/{g.maxDurability})
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 text-xs pt-2 border-t border-slate-400/10">
              <div className="rounded bg-[#181C24] p-2">
                <div className="text-[10px] text-stone-400">Est. DPS</div>
                <div className="font-mono font-semibold text-amber-300">{combinedCombatStats.dps}</div>
              </div>
              <div className="rounded bg-[#181C24] p-2">
                <div className="text-[10px] text-stone-400">Defense / Res</div>
                <div className="font-mono font-semibold text-stone-100">
                  {combinedCombatStats.defense} / {combinedCombatStats.magicResist}
                </div>
              </div>
              <div className="rounded bg-[#181C24] p-2">
                <div className="text-[10px] text-stone-400">Crit / Dodge</div>
                <div className="font-mono font-semibold text-sky-300">
                  {combinedCombatStats.critChance}% / {combinedCombatStats.dodgePct}%
                </div>
              </div>
              <div className="rounded bg-[#181C24] p-2">
                <div className="text-[10px] text-stone-400">Weight / HP</div>
                <div className="font-mono font-semibold text-emerald-300">
                  {combinedCombatStats.totalWeight}kg / {combinedCombatStats.maxHealth}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#F3EFE6]">
              Launch Biome / Abyss Battle
            </h3>
            <div className="space-y-2 text-xs">
              <select
                value={selectedBiomeId}
                onChange={(e) => setSelectedBiomeId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-slate-400/20 text-stone-100"
              >
                {BIOMES.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.tierRange} · Threat{' '}
                    {b.id === 'endless_abyss'
                      ? b.dangerRating + (state.endlessDepthUnlocked - 1) * 28
                      : b.dangerRating}
                    )
                  </option>
                ))}
              </select>

              {(() => {
                const b = BIOMES.find((x) => x.id === selectedBiomeId) ?? BIOMES[0];
                const threat =
                  b.id === 'endless_abyss'
                    ? b.dangerRating + (state.endlessDepthUnlocked - 1) * 28
                    : b.dangerRating;
                return (
                  <div className="rounded-lg bg-[#181C24] p-3.5 space-y-2">
                    <div className="flex justify-between font-semibold text-[#F3EFE6]">
                      <span>{b.name}</span>
                      <span className="font-mono text-amber-300">Boss Core: {b.bossCore}</span>
                    </div>
                    <div className="text-stone-400">
                      Hazards: {b.keyHazards.join(' · ')} · Threat {threat}
                    </div>
                    <div className="text-emerald-300">
                      Harvestable: {b.harvestableMaterials.join(' · ')}
                    </div>
                    <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-400/10">
                      {b.entityIds.map((eid) => {
                        const ent = WORLD_ENTITIES.find((e) => e.id === eid);
                        if (!ent) return null;
                        return (
                          <span
                            key={eid}
                            className={`px-2 py-0.5 rounded text-[10px] font-mono border bg-[#0B0D11] ${
                              ent.entityType === 'boss'
                                ? 'border-rose-500/40 text-rose-300'
                                : 'border-slate-400/20 text-stone-300'
                            }`}
                          >
                            {ent.name}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            {biomeLog && (
              <div className="rounded-lg border border-amber-500/35 bg-[#1B160D] px-3 py-2 text-xs text-amber-200">
                {biomeLog}
              </div>
            )}

            <button
              onClick={handleRunPersonalBiome}
              className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] font-semibold text-sm cursor-pointer transition-colors"
            >
              Enter Biome &amp; Fight Boss
            </button>
          </div>
        </div>

        {/* Active Market Event & Expandable Storage Summary */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-3">
            <h3 className="font-display text-lg font-bold text-[#F3EFE6]">
              Expandable Storage &amp; Shopfront
            </h3>
            <div className="divide-y divide-slate-400/10">
              {STORAGE_TIERS.map((s) => (
                <div key={s.facility} className="py-2.5 text-xs space-y-1">
                  <div className="flex justify-between font-medium text-stone-100">
                    <span>{s.facility}</span>
                    <span className="font-mono tabular-nums text-amber-400">
                      {s.starterCap} → {s.maxCap}
                    </span>
                  </div>
                  <p className="text-stone-400">{s.purpose}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F3EFE6]">
                Active Market Event &amp; Rotation
              </h3>
              <span className="font-mono text-xs text-amber-300">
                {activeMarketEventSpec.name} ({state.activeMarketEvent.daysRemaining}d left)
              </span>
            </div>
            <div className="divide-y divide-slate-400/10">
              {DYNAMIC_MARKET_EVENTS.map((ev) => {
                const active = ev.id === activeMarketEventSpec.id;
                return (
                  <div
                    key={ev.id}
                    className={`py-2.5 text-xs space-y-1 ${active ? 'bg-amber-500/10 px-2.5 rounded' : ''}`}
                  >
                    <div className="font-medium text-amber-300">
                      {ev.name} {active ? '(ACTIVE NOW)' : `(${ev.durationDays}d)`}
                    </div>
                    <div className="text-stone-300">{ev.effect}</div>
                    <div className="text-stone-400">Play: {ev.strategy}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
