import { useState } from 'react';
import { Compass, Gift, Handshake, RefreshCw, Shield, Store, Users } from 'lucide-react';
import { MaterialIconSvg } from '../components/MaterialIconSvg';
import { NpcPortraitSvg } from '../components/NpcPortraitSvg';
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
  EMPLOYEE_CLASSES,
  GUILDS,
  MARKET_EVENTS,
  STORAGE_TIERS,
} from '../data/systemsAndLore';

const NPC_ROLES: NpcRole[] = [
  'Customer / Adventurer',
  'Independent Merchant',
  'Miner',
  'Hunter',
  'Hired Employee',
  'Guild Envoy',
];

export function NpcsWorldView() {
  const [roleFilter, setRoleFilter] = useState<NpcRole>('Customer / Adventurer');
  const [npc, setNpc] = useState<GeneratedNpc>(() => generateRandomNpc('Customer / Adventurer'));
  const [famePoints, setFamePoints] = useState<number>(240);
  const [interactionLog, setInteractionLog] = useState<string>(
    'Adjust gifts, discounts, or negotiations below to test how NPC liking and Total Fame evolve.'
  );

  const rerollNpc = (role?: NpcRole) => {
    const targetRole = role ?? roleFilter;
    setNpc(generateRandomNpc(targetRole));
    setInteractionLog('Generated a new persistent NPC with procedural appearance and story.');
  };

  const applyRelationDelta = (delta: number, fameDelta: number, message: string) => {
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
    setFamePoints((f) => Math.max(0, f + fameDelta));
    setInteractionLog(message);
  };

  const handleNegotiate = () => {
    const roll = Math.random() * 100;
    if (roll <= npc.negotiationAcceptChance) {
      applyRelationDelta(
        3,
        6,
        `Negotiation accepted (${Math.round(roll)} <= ${npc.negotiationAcceptChance}%)! Fair margin earned +3 Liking and +6 Fame.`
      );
    } else {
      applyRelationDelta(
        -12,
        -4,
        `Negotiation rejected (${Math.round(roll)} > ${npc.negotiationAcceptChance}%)! Pushing too hard lowered Liking by -12.`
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
            NPC Relationships, Staff, Guilds &amp; World
          </h1>
          <p className="text-sm text-stone-300 max-w-3xl leading-relaxed">
            Every Customer, Merchant, Miner, Hunter, Employee, and Guild Envoy is a named,
            persisting character with a randomized look built from{' '}
            <strong className="text-stone-100">{TOTAL_NPC_MODULAR_PARTS} face and clothing parts</strong>,
            two personality traits, and multi-chapter life stories. Building strong bonds boosts{' '}
            <strong className="text-stone-100">Total Fame</strong>, attracts richer buyers, and
            raises negotiation acceptance.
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
                  {npc.relationshipTier} ({npc.relationshipScore > 0 ? `+${npc.relationshipScore}` : npc.relationshipScore}) · {famePoints} Fame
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
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() =>
                    applyRelationDelta(
                      12,
                      8,
                      `Gave ${npc.favoriteGift}! Liking rose +12 and Fame increased +8.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181C24] border border-slate-400/20 hover:border-amber-500/50 text-xs text-stone-200 cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5 text-amber-400" />
                  <span>Give Gift (+12 Liking)</span>
                </button>
                <button
                  onClick={() =>
                    applyRelationDelta(
                      9,
                      5,
                      'Offered a fair discount on quality work! Liking +9, Fame +5.'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181C24] border border-slate-400/20 hover:border-amber-500/50 text-xs text-stone-200 cursor-pointer"
                >
                  <Store className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Fair Discount (+9 Liking)</span>
                </button>
                <button
                  onClick={() =>
                    applyRelationDelta(
                      14,
                      12,
                      'Delivered custom order ahead of deadline! Liking +14, Fame +12.'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181C24] border border-slate-400/20 hover:border-amber-500/50 text-xs text-stone-200 cursor-pointer"
                >
                  <Handshake className="w-3.5 h-3.5 text-sky-400" />
                  <span>Deliver On Time (+14 Liking)</span>
                </button>
                <button
                  onClick={handleNegotiate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 text-xs text-amber-300 cursor-pointer"
                >
                  <span>Attempt Price Negotiation ({npc.negotiationAcceptChance}%)</span>
                </button>
              </div>
              <div className="text-xs text-stone-400">{interactionLog}</div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5">
          <div className="text-xs font-semibold text-stone-200 mb-2">
            Visual Appearance Pool Breakdown ({TOTAL_NPC_MODULAR_PARTS} Total Modular Parts)
          </div>
          <div className="text-xs text-stone-400 leading-relaxed">
            10 Skin Tones · 8 Face Shapes · 10 Eye Styles · 8 Eyebrow Curves · 8 Nose Shapes · 10 Mouths · 14 Hairstyles · 8 Hair Colors · 10 Beards &amp; Mustaches · 10 Scars, Runes &amp; Spectacles · 14 Outfits &amp; Armors · 8 Outfit Colors · 10 Cloaks &amp; Pauldrons · 12 Hats &amp; Helms · 8 Held Props.
          </div>
        </div>
      </section>

      {/* 2. Four Employee Classes */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-amber-400" />
          <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
            Four Employee Classes (Train, Equip &amp; Pay Daily Wages)
          </h2>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {EMPLOYEE_CLASSES.map((emp) => (
            <div
              key={emp.id}
              className="rounded-xl border border-amber-500/15 bg-[#12151C] p-6 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-[#F3EFE6]">{emp.title}</h3>
                <span className="font-mono tabular-nums text-xs text-amber-400">
                  {emp.wageRange}
                </span>
              </div>
              <p className="text-sm text-stone-300 leading-relaxed">{emp.roleSummary}</p>
              <div className="text-xs text-stone-300 space-y-1 pt-2 border-t border-slate-400/10">
                <div>
                  <strong className="text-stone-100">Equips Your Gear:</strong>{' '}
                  {emp.equipsPlayerCraftedGear}
                </div>
                <div>
                  <strong className="text-stone-100">Training Tracks:</strong>{' '}
                  {emp.trainingFocus.join(' · ')}
                </div>
                <div className="text-stone-400">{emp.riskAndLoyalty}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Long-Term Guild Calibration Matrix */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-amber-400" />
          <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
            Long-Term Guild Calibration &amp; Diplomacy
          </h2>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {GUILDS.map((g) => (
            <div
              key={g.id}
              className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-3"
            >
              <div>
                <h3 className="font-display text-lg font-bold text-[#F3EFE6]">{g.name}</h3>
                <div className="text-xs text-stone-400 mt-0.5">{g.alignment}</div>
              </div>
              <div className="text-xs space-y-1.5 text-stone-300 pt-2 border-t border-slate-400/10">
                <div>
                  <strong className="text-amber-400">Calibration Axes:</strong>{' '}
                  {g.calibrationAxes.join(' · ')}
                </div>
                <div>
                  <strong className="text-stone-100">Values:</strong>{' '}
                  {g.preferredCharacteristics.join(' · ')}
                </div>
                <div>
                  <strong className="text-stone-100">Unlocks:</strong>{' '}
                  {g.tierUnlocks.join(' · ')}
                </div>
                <div className="text-rose-300/90">{g.rivalryNote}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Biomes, Endless Abyss, Market & Expandable Storage (Zero photo assets) */}
      <section className="space-y-5">
        <div className="rounded-xl border border-amber-500/20 bg-[#12151C] p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-amber-400">
              <Compass className="w-4 h-4" />
              <span>Personal Exploration · Hired Miners &amp; Hunters · Market &amp; Storage</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
              Biomes, Market Swings &amp; Expandable Warehouses
            </h2>
            <p className="text-sm text-stone-300 leading-relaxed">
              Equip your finest forged set and enter biomes yourself, play fluctuating Market prices
              using expandable Material Silos and Gear Vaults, or dispatch Miners and Hunters on
              risky resource runs.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {biomeMaterials.map((m) => (
              <MaterialIconSvg key={m.id} material={m} className="w-11 h-11" />
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {BIOMES.map((b) => (
            <div
              key={b.id}
              className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-2"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-amber-400">{b.tierRange}</span>
                <span className="font-mono tabular-nums text-stone-400">
                  Danger {b.dangerRating}
                </span>
              </div>
              <h3 className="font-display text-base font-bold text-[#F3EFE6]">{b.name}</h3>
              <div className="text-xs text-stone-400">Weight Fit: {b.recommendedWeightClass}</div>
              <div className="text-xs text-stone-300 pt-1">
                Drops: {b.harvestableMaterials.join(' · ')}
              </div>
              <div className="text-xs text-amber-300">Boss Core: {b.bossCore}</div>
            </div>
          ))}
        </div>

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
            <h3 className="font-display text-lg font-bold text-[#F3EFE6]">
              Dynamic Market World Events
            </h3>
            <div className="divide-y divide-slate-400/10">
              {MARKET_EVENTS.map((ev) => (
                <div key={ev.name} className="py-2.5 text-xs space-y-1">
                  <div className="font-medium text-amber-300">{ev.name}</div>
                  <div className="text-stone-300">{ev.effect}</div>
                  <div className="text-stone-400">Play: {ev.strategy}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
