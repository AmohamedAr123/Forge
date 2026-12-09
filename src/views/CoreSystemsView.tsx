import { ArrowRight, Box, Flame, Gavel, Scale, ShieldAlert, Sparkles, TrendingUp } from 'lucide-react';
import { EquipmentSvg } from '../components/EquipmentSvg';
import { ALL_BLUEPRINTS, EQUIPMENT_TYPES, STARTER_BLUEPRINTS } from '../data/blueprints';
import { TOTAL_NPC_MODULAR_PARTS } from '../data/npcParts';
import { QUALITY_CLASSES } from '../data/systemsAndLore';

interface CoreSystemsViewProps {
  onNavigate: (tab: 'systems' | 'planner' | 'blueprints' | 'skills' | 'dictionary' | 'sandbox' | 'world') => void;
}

export function CoreSystemsView({ onNavigate }: CoreSystemsViewProps) {
  return (
    <div className="space-y-12">
      {/* Medieval RPG Hero Crest Banner (Zero photo assets) */}
      <section className="relative overflow-hidden rounded-xl border border-amber-500/25 bg-[#12151C]">
        <div className="grid lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="text-xs font-mono uppercase tracking-wider text-amber-400">
                Medieval Forge Tome · Complete Systems Specification
              </div>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#F3EFE6] leading-tight">
                Ember &amp; Anvil: Master Blacksmith RPG
              </h1>
              <p className="text-[15px] leading-relaxed text-stone-300 max-w-xl">
                Begin with five humble starter blueprints at a stone charcoal hearth. Research
                hand-crafted blueprints with specialized sockets and quality ceilings, blend
                materials into tailored slots, pursue steep non-linear Epic–Mysterious breakthroughs,
                auction masterworks for gold and fame, expand your 3D shop, and raid 16 deadly
                biomes wearing your own steel.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => onNavigate('planner')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Box className="w-4 h-4" />
                <span>Open 3D Workshop Planner</span>
              </button>
              <button
                onClick={() => onNavigate('blueprints')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-amber-500/30 bg-[#181C24] hover:border-amber-500/60 text-stone-100 font-medium text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Browse {ALL_BLUEPRINTS.length.toLocaleString()} Blueprints</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigate('sandbox')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-400/20 bg-[#181C24] hover:border-amber-500/40 text-stone-200 font-medium text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Forge Sandbox</span>
              </button>
            </div>
          </div>

          {/* Medieval Crest & Iconic Showcase Panel */}
          <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-amber-500/15 bg-[#0E1117] p-8 flex flex-col justify-center items-center gap-5">
            <div className="grid grid-cols-3 gap-3">
              <EquipmentSvg typeId="spears" silhouette="Halberd" tier="Mythic" primaryColor="#EA580C" secondaryColor="#FBBF24" className="w-16 h-16" />
              <EquipmentSvg typeId="orbs" silhouette="Astrolabe Orb" tier="Master" primaryColor="#38BDF8" secondaryColor="#F59E0B" className="w-16 h-16" />
              <EquipmentSvg typeId="forge_hammers" silhouette="Cross-Peen Hammer" tier="Master" primaryColor="#A5B1C2" secondaryColor="#F59E0B" className="w-16 h-16" />
              <EquipmentSvg typeId="longswords" silhouette="Flamberge" tier="Veteran" primaryColor="#93C5FD" secondaryColor="#F59E0B" className="w-16 h-16" />
              <EquipmentSvg typeId="chestplates" silhouette="Gothic Cuirass" tier="Master" primaryColor="#475569" secondaryColor="#F59E0B" className="w-16 h-16" />
              <EquipmentSvg typeId="shields" silhouette="Tower Shield" tier="Veteran" primaryColor="#C68B4B" secondaryColor="#F59E0B" className="w-16 h-16" />
            </div>
            <div className="text-center space-y-1">
              <div className="font-display text-sm font-semibold text-amber-400">
                The Royal Artificer’s Compendium
              </div>
              <div className="text-xs text-stone-400">
                {EQUIPMENT_TYPES.length} Equipment Types · Free Material Blending · Isometric 3D Forge
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Key Scope Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Craftable Equipment Types', value: String(EQUIPMENT_TYPES.length), sub: 'Weapons, Armor, Tools & Gem Accessories' },
          { label: 'Unique Named Blueprints', value: ALL_BLUEPRINTS.length.toLocaleString(), sub: `${STARTER_BLUEPRINTS.length} starters + 23 researchable trees` },
          { label: 'Quality & Gem Tiers', value: '8 + Lv IV', sub: 'Common–Mysterious · Veteran+ 2–6 Gem Slots' },
          { label: 'Modular NPC Portrait Parts', value: String(TOTAL_NPC_MODULAR_PARTS), sub: 'Faces, helms, outfits, scars & props' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-amber-500/15 bg-[#12151C] p-5 space-y-1"
          >
            <div className="text-xs text-stone-400">{kpi.label}</div>
            <div className="font-mono tabular-nums text-2xl font-semibold text-amber-400">
              {kpi.value}
            </div>
            <div className="text-xs text-stone-400 pt-0.5">{kpi.sub}</div>
          </div>
        ))}
      </section>

      {/* Core Gameplay Loop */}
      <section className="space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
            01. The Endless Medieval Workshop Loop
          </h2>
          <p className="text-sm text-stone-400">
            Every system interconnects without hitting an artificial level cap or stale ceiling.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              step: 'I. Gather & Hunt Gems',
              title: '6 Purity Grades, 16 Biomes & Gem Drops',
              body: 'Town merchants only carry Standard & Pure grades—expeditions and solo Biome raids yield Radiant & Primordial stock plus scarce Lv I–IV Enchantment Gems dropped only by mobs and bosses.',
            },
            {
              step: 'II. Level, Earn SP & Socket',
              title: '88-Node Skill Tree, Research & Gem Vessels',
              body: 'Main (+1 to +8 SP scaled), Guild (+1 to +9 SP scaled), Type (+5 SP), and Blueprint (+2 SP) level-ups feed your shared Skill Points (SP) pool—spent on Blueprint Research and the 88-node Player Skill Tree (Forging, Commerce, Scholar & Expedition).',
            },
            {
              step: 'III. Non-Linear Forge & Auction',
              title: 'Massive Epic+ Leaps & Fame',
              body: 'Every jump from Common to Mysterious scales non-linearly: Epic, Unique, and Legendary items dwarf lower tiers in combat power and Grand Auction wealth while cementing Guild bonds.',
            },
          ].map((card) => (
            <div
              key={card.title}
              className="rounded-xl border border-amber-500/15 bg-[#12151C] p-6 space-y-2.5"
            >
              <div className="text-xs font-mono text-amber-400">{card.step}</div>
              <h3 className="font-display text-lg font-semibold text-[#F3EFE6]">{card.title}</h3>
              <p className="text-sm leading-relaxed text-stone-300">{card.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 8 Quality Classes & Auction House */}
      <section className="space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
              02. The 8 Quality Classes &amp; Non-Linear Valuation
            </h2>
            <p className="text-sm text-stone-400 max-w-3xl">
              Power, stat-ceiling breakthroughs, and gold value climb non-linearly across all 8
              classes—making Epic, Unique, Legendary, and Mysterious monumental upgrades over Very
              Rare, amplified further by rolled stats, buyer archetype fit, and Grand Auctions.
            </p>
          </div>
          <button
            onClick={() => onNavigate('sandbox')}
            className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Test quality rolls in Forge Sandbox →
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-amber-500/15 bg-[#12151C]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-amber-500/15 text-xs text-stone-400 bg-[#181C24]">
                <th className="py-3 px-4 font-medium">Class</th>
                <th className="py-3 px-4 font-medium">Auction</th>
                <th className="py-3 px-4 font-medium">Stat &amp; Trait Behavior</th>
                <th className="py-3 px-4 font-medium">How It Happens &amp; Buyer Appeal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-400/10">
              {QUALITY_CLASSES.map((q) => (
                <tr key={q.id} className="hover:bg-[#181C24]/60 transition-colors">
                  <td className="py-3.5 px-4 whitespace-nowrap align-top">
                    <span className={`font-semibold ${q.colorClass}`}>
                      {q.isFailure ? 'Ruined / Slag' : q.id}
                    </span>
                    <div className="text-xs font-mono tabular-nums text-stone-500 mt-0.5">
                      {q.isFailure ? 'Failure' : `Class ${q.tierOrder} of 8`}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap align-top">
                    {q.auctionEligible ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
                        <Gavel className="w-3.5 h-3.5" />
                        Eligible
                      </span>
                    ) : (
                      <span className="text-xs text-stone-500">Shelf / Direct</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-stone-300 align-top max-w-sm">
                    {q.statProfile}
                  </td>
                  <td className="py-3.5 px-4 text-stone-300 align-top">
                    <div>{q.howItHappens}</div>
                    <div className="text-xs text-stone-400 mt-1">{q.valuationNote}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Grand Auction Medieval Proclamation */}
        <div className="rounded-xl border border-amber-500/25 bg-[#12151C] p-6 lg:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-amber-400">
              <Gavel className="w-4 h-4" />
              <span>Epic · Unique · Legendary · Mysterious</span>
            </div>
            <h3 className="font-display text-xl font-bold text-[#F3EFE6]">
              The Grand Forge Auction House
            </h3>
            <p className="text-sm leading-relaxed text-stone-300">
              Any item forged at <strong className="text-stone-100">Epic</strong> quality or higher
              can be entered into the Grand Auction instead of a regular shelf. Rival Guild
              Envoys, Champions, and Collectors bid competitively based on the item’s real traits,
              weight balance, set prestige, and your <strong className="text-stone-100">Total Fame</strong>.
            </p>
          </div>
          <button
            onClick={() => onNavigate('dictionary')}
            className="px-4 py-2.5 rounded-lg bg-[#181C24] border border-amber-500/30 hover:border-amber-500/60 text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Read Auction &amp; Pricing Dictionary →
          </button>
        </div>
      </section>

      {/* Deep Mechanics Grid: 3-Tier XP, Weight, Forge Hammers, Endless */}
      <section className="space-y-5">
        <h2 className="font-display text-2xl font-bold text-[#F3EFE6]">
          03. Experience, Weight, Research &amp; Forgeable Tools
        </h2>

        <div className="grid md:grid-cols-2 gap-5">
          <div className="rounded-xl border border-amber-500/15 bg-[#12151C] p-6 space-y-3">
            <div className="flex items-center gap-2 text-amber-400 text-sm font-semibold">
              <TrendingUp className="w-4 h-4" />
              <span>Three-Tier Blacksmith Experience (Self &amp; Staff)</span>
            </div>
            <p className="text-sm text-stone-300 leading-relaxed">
              Both you and every hired Blacksmith employee track three independent experience pools:
            </p>
            <ul className="space-y-2 text-sm text-stone-300">
              <li>
                <strong className="text-stone-100">1. Main &amp; Guild Levels (+1 to +9 SP scaled):</strong>{' '}
                Global forge intuition and Guild rank grant scaled Skill Points: Main awards{' '}
                <code className="text-fuchsia-300">1 + floor(Lv/25)</code> SP and Guild awards{' '}
                <code className="text-fuchsia-300">1 + floor(GuildLv/5)</code> SP.
              </li>
              <li>
                <strong className="text-stone-100">2. Type Level ({EQUIPMENT_TYPES.length} Tracks · +5 SP/Lv):</strong>{' '}
                Dedicated mastery per equipment branch (Swords, Pickaxes, Rings, Bracelets, Necklaces, etc.).
              </li>
              <li>
                <strong className="text-stone-100">3. Blueprint Level (Fastest · +2 SP/Lv):</strong>{' '}
                Muscle memory on one pattern—lowers Slag risk and tightens appraisal bands.
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-amber-500/15 bg-[#12151C] p-6 space-y-3">
            <div className="flex items-center gap-2 text-amber-400 text-sm font-semibold">
              <Scale className="w-4 h-4" />
              <span>Enchantment Gems &amp; Veteran+ Accessories</span>
            </div>
            <p className="text-sm text-stone-300 leading-relaxed">
              Every crafted item at <strong className="text-stone-100">Veteran (2 slots)</strong>,{' '}
              <strong className="text-stone-100">Master (4 slots)</strong>, or{' '}
              <strong className="text-stone-100">Mythic (6 slots)</strong> unlocks Gem Sockets for the{' '}
              <strong className="text-fuchsia-300">25 percentage-scaling (%) Enchantment Gems</strong> (Levels I–IV)
              dropped exclusively by biome mobs &amp; bosses at steeply rarer tier odds.
            </p>
            <p className="text-sm text-stone-300 leading-relaxed">
              <strong className="text-stone-100">Rings, Bracelets &amp; Necklaces</strong> start at
              Veteran tier with minimal innate stats—merge identical gems (2→1) and socket them at your
              placed <strong className="text-stone-100">Gemcutting Altar</strong> to amplify any RPG stat by percentage.
            </p>
          </div>

          <div className="rounded-xl border border-amber-500/15 bg-[#12151C] p-6 space-y-3">
            <div className="flex items-center gap-2 text-amber-400 text-sm font-semibold">
              <Flame className="w-4 h-4" />
              <span>Blueprint Research &amp; 88-Node Skill Tree (SP)</span>
            </div>
            <p className="text-sm text-stone-300 leading-relaxed">
              You open your shop knowing only <strong className="text-stone-100">5 simple starter blueprints</strong>{' '}
              (Crude Iron Dagger, Simple Shortsword, Wooden Buckler, Apprentice Smith Hammer, Starter Copper Pickaxe).
            </p>
            <p className="text-sm text-stone-300 leading-relaxed">
              Unlocking the remaining {ALL_BLUEPRINTS.length - STARTER_BLUEPRINTS.length} blueprints or investing in the{' '}
              <strong className="text-stone-100">88-Node Skill Tree</strong> spends from your unified{' '}
              <strong className="text-fuchsia-300">Skill Points (SP)</strong> pool. Resetting Skills refunds 100% of spent SP for a scaling Gold fee without resetting unlocked blueprints.
            </p>
          </div>

          <div className="rounded-xl border border-amber-500/15 bg-[#12151C] p-6 space-y-3">
            <div className="flex items-center gap-2 text-amber-400 text-sm font-semibold">
              <ShieldAlert className="w-4 h-4" />
              <span>Forgeable Hammers &amp; Endless Awakening</span>
            </div>
            <p className="text-sm text-stone-300 leading-relaxed">
              <strong className="text-stone-100">Forge Hammers &amp; Tools</strong> are a full
              progression branch. Craft superior hammers using Star-Iron, Titan Cores, or
              Ironbark and equip them on <strong className="text-stone-100">yourself and your Blacksmith employees</strong>.
            </p>
            <div className="flex items-center gap-2 text-xs text-stone-400 pt-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>
                Uncapped Category Mastery, Endless Abyss Depth (1→∞), and Master’s Renown ensure
                zero progression walls.
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
