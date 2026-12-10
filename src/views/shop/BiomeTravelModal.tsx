import { useMemo, useState } from 'react';
import { Compass, Pickaxe, Shield, Swords, X } from 'lucide-react';
import { BiomeIconSvg } from '../../components/BiomeIconSvg';
import { EncounterIconSvg } from '../../components/EncounterIconSvg';
import { GemIconSvg } from '../../components/GemIconSvg';
import { MaterialIconSvg } from '../../components/MaterialIconSvg';
import { useGameState, type VaultGearItem } from '../../context/GameStateContext';
import { WORLD_BIOMES, getWorldBiomeById } from '../../data/biomes';
import {
  aggregateAccessoryGemPctBonuses,
  ENCHANTMENT_GEM_BY_ID,
  formatGemBonus,
  GEM_LEVEL_ROMAN,
  MOB_GEM_DROPS,
  rollMobGemDrops,
} from '../../data/enchantmentGems';
import { MATERIALS } from '../../data/materials';
import { getGuildXpProgress } from '../../engine/expeditionEngine';
import type {
  BiomeEncounterNode,
  BiomeTierRoman,
  EnchantmentGemDropSummary,
  ExpeditionFocus,
  MaterialPurityId,
} from '../../types/wiki';
import {
  ALL_PURITY_IDS,
  computeGatheredPurityDistribution,
  computeToolQualityScore,
  PURITY_GRADE_SPECS,
  rollGatheredMaterialPurity,
} from '../../utils/materialPurity';

interface BiomeTravelModalProps {
  gold: number;
  travelFeedback: string | null;
  setTravelFeedback: (msg: string | null) => void;
  onNavigateNpcs: () => void;
  onClose: () => void;
}

export function BiomeTravelModal({
  gold,
  travelFeedback,
  setTravelFeedback,
  onNavigateNpcs,
  onClose,
}: BiomeTravelModalProps) {
  const { state, skillBonuses, dispatch } = useGameState();
  const vaultGear = state.gearVault;
  const guildProgress = useMemo(() => getGuildXpProgress(state.guildXp), [state.guildXp]);

  const [biomeTierFilter, setBiomeTierFilter] = useState<'All' | BiomeTierRoman>('All');
  const [selectedBiomeId, setSelectedBiomeId] = useState<string>(WORLD_BIOMES[0].id);
  const [travelFocus, setTravelFocus] = useState<ExpeditionFocus>('combined');
  const [packHazardSupplies, setPackHazardSupplies] = useState<boolean>(true);
  const [lastTravelHaul, setLastTravelHaul] = useState<{
    biomeName: string;
    goldGained: number;
    fameGained: number;
    guildXpGained: number;
    travelCost: number;
    durabilityLost: number;
    summary: string;
    loot: { materialId: string; name: string; qty: number; purity: MaterialPurityId }[];
    gems?: EnchantmentGemDropSummary[];
  } | null>(null);

  const selectedBiome = getWorldBiomeById(selectedBiomeId);
  const filteredBiomes = WORLD_BIOMES.filter(
    (b) => biomeTierFilter === 'All' || b.tier === biomeTierFilter
  );
  const equippedWeapon = vaultGear.find((g) => g.id === state.playerLoadout.weaponId) ?? null;
  const equippedOffhand = vaultGear.find((g) => g.id === state.playerLoadout.offhandId) ?? null;
  const equippedArmor = vaultGear.find((g) => g.id === state.playerLoadout.armorId) ?? null;
  const equippedRing = vaultGear.find((g) => g.id === state.playerLoadout.ringId) ?? null;
  const equippedBracelet = vaultGear.find((g) => g.id === state.playerLoadout.braceletId) ?? null;
  const equippedNecklace = vaultGear.find((g) => g.id === state.playerLoadout.necklaceId) ?? null;
  const equippedPick =
    vaultGear.find(
      (g) =>
        g.typeId === 'pickaxes' &&
        (g.id === state.playerLoadout.weaponId || g.id === state.playerLoadout.offhandId)
    ) ??
    vaultGear
      .filter((g) => g.typeId === 'pickaxes')
      .sort((a, b) => (b.rpgStats.miningPower ?? b.power) - (a.rpgStats.miningPower ?? a.power))[0] ??
    null;
  const accessoryList = [equippedRing, equippedBracelet, equippedNecklace].filter(
    (g): g is VaultGearItem => g !== null && g.durability > 0
  );
  const accPct = aggregateAccessoryGemPctBonuses(accessoryList);
  const accPhysAttack = accessoryList.reduce(
    (sum, g) => sum + (g.rpgStats.attackPower ?? 0),
    0
  );
  const accMagAttack = accessoryList.reduce(
    (sum, g) => sum + (g.rpgStats.magicPower ?? 0) * 0.6,
    0
  );
  const accDefense = accessoryList.reduce((sum, g) => sum + (g.rpgStats.defense ?? 0), 0);
  const accArmorPen = accessoryList.reduce((sum, g) => sum + (g.rpgStats.armorPen ?? 0), 0);
  const accMining = accessoryList.reduce((sum, g) => sum + (g.rpgStats.miningPower ?? 0), 0);
  const accRare = accessoryList.reduce((sum, g) => sum + (g.rpgStats.rareDropChancePct ?? 0), 0);

  const rawPhysAttack =
    12 + (equippedWeapon?.rpgStats.attackPower ?? equippedWeapon?.power ?? 0) + accPhysAttack;
  const rawMagAttack =
    (equippedWeapon?.rpgStats.magicPower ?? 0) * 0.6 + accMagAttack;
  const playerAttack =
    rawPhysAttack * (1 + accPct.attackPower / 100) +
    rawMagAttack * (1 + accPct.magicPower / 100);
  const playerArmorPen =
    (equippedWeapon?.rpgStats.armorPen ?? 0) + accArmorPen + accPct.armorPen;
  const playerDefense =
    (8 +
      (equippedArmor?.rpgStats.defense ?? equippedArmor?.power ?? 0) +
      (equippedOffhand?.rpgStats.defense ?? 0) +
      accDefense) *
    (1 + accPct.defense / 100);
  const playerMining =
    (10 + (equippedPick?.rpgStats.miningPower ?? equippedPick?.power ?? 0) + accMining) *
    (1 + accPct.miningPower / 100);
  const playerRareBonus =
    (equippedWeapon?.rpgStats.rareDropChancePct ?? 0) +
    (equippedPick?.rpgStats.rareDropChancePct ?? 0) +
    accRare +
    accPct.rareDropChancePct +
    skillBonuses.rareDropChancePct;
  const { toolScore: soloToolScore, bestToolLabel: soloBestToolLabel } = computeToolQualityScore(
    [
      equippedPick,
      equippedWeapon,
      equippedOffhand,
      equippedArmor,
      ...accessoryList,
    ].map((g) =>
      g
        ? {
            name: g.name,
            tier: g.tier,
            qualityClass: g.qualityClass,
            power: g.power,
            miningPower: g.rpgStats.miningPower,
            rareDropChancePct: g.rpgStats.rareDropChancePct,
            durability: g.durability,
          }
        : null
    )
  );
  const soloPurityDist = computeGatheredPurityDistribution({
    guildLevel: guildProgress.level,
    toolScore: soloToolScore,
    rareBonusPct: playerRareBonus + skillBonuses.purityShiftBonus * 1.4,
    biomeTier: selectedBiome.tier,
  });

  const baseTravelFee = 14 + selectedBiome.requiredGuildLevel * 6;
  const hazardFee = packHazardSupplies ? selectedBiome.hazard.consumableCostGold : 0;
  const totalTravelCost = baseTravelFee + hazardFee;
  const guildLocked = guildProgress.level < selectedBiome.requiredGuildLevel;

  const unmetWarnings: string[] = [];
  if (playerAttack < selectedBiome.statThresholds.attackPower) {
    unmetWarnings.push(`Atk ${Math.round(playerAttack)}/${selectedBiome.statThresholds.attackPower}`);
  }
  if (playerDefense < selectedBiome.statThresholds.defense) {
    unmetWarnings.push(`Def ${Math.round(playerDefense)}/${selectedBiome.statThresholds.defense}`);
  }
  if (playerMining < selectedBiome.statThresholds.miningPower) {
    unmetWarnings.push(`Mining ${Math.round(playerMining)}/${selectedBiome.statThresholds.miningPower}`);
  }
  if (playerArmorPen < selectedBiome.statThresholds.armorPenetration) {
    unmetWarnings.push(`Pen ${Math.round(playerArmorPen)}/${selectedBiome.statThresholds.armorPenetration}`);
  }

  const handleLaunchBiomeTravel = () => {
    if (guildLocked) {
      setTravelFeedback(
        `Requires Guild Lv ${selectedBiome.requiredGuildLevel} (currently Lv ${guildProgress.level}). Earn Guild XP in earlier biomes or Squad Expeditions.`
      );
      return;
    }
    if (gold < totalTravelCost) {
      setTravelFeedback(`Need ${totalTravelCost}g for Wayfarer portal fare & supplies.`);
      return;
    }

    const encounterPool: BiomeEncounterNode[] =
      travelFocus === 'hunting'
        ? selectedBiome.huntingPool
        : travelFocus === 'mining'
        ? selectedBiome.miningPool
        : [...selectedBiome.huntingPool, ...selectedBiome.miningPool];

    const totalWeight = Math.max(
      1,
      encounterPool.reduce((s, e) => s + e.spawnWeightPercent, 0)
    );
    const cycles = 4;
    const lootMap = new Map<
      string,
      { materialId: string; name: string; qty: number; purity: MaterialPurityId }
    >();
    const gemLootMap = new Map<string, EnchantmentGemDropSummary>();
    let goldGained = Math.round(12 + selectedBiome.requiredGuildLevel * 4);
    let bossSlain = false;
    const hazardPenalty =
      !packHazardSupplies && selectedBiome.hazard.unmitigatedFailurePenaltyPct > 0;
    const powerRatio = Math.min(
      1.45,
      Math.max(
        0.55,
        ((playerAttack + playerMining) /
          Math.max(
            20,
            selectedBiome.statThresholds.attackPower + selectedBiome.statThresholds.miningPower
          )) *
          (hazardPenalty ? 0.78 : 1.0)
      )
    );

    for (let c = 0; c < cycles; c++) {
      let roll = Math.random() * totalWeight;
      let picked = encounterPool[0];
      for (let idx = 0; idx < encounterPool.length; idx++) {
        roll -= encounterPool[idx].spawnWeightPercent;
        if (roll <= 0) {
          picked = encounterPool[idx];
          break;
        }
      }
      if (picked.kind === 'boss') bossSlain = true;
      goldGained += Math.round(picked.level * (picked.kind === 'boss' ? 4.2 : 1.5) * powerRatio);

      for (const d of picked.drops) {
        const effChance = Math.min(98, (d.dropChancePercent + playerRareBonus * 0.5) * powerRatio);
        if (Math.random() * 100 <= effChance) {
          const rawQty =
            d.minQty + Math.floor(Math.random() * Math.max(1, d.maxQty - d.minQty + 1));
          const qty = Math.max(1, Math.round(rawQty * (1 + skillBonuses.gatherYieldPct / 100)));
          const purity = rollGatheredMaterialPurity({
            guildLevel: guildProgress.level,
            toolScore: soloToolScore,
            rareBonusPct: playerRareBonus + skillBonuses.purityShiftBonus * 1.4,
            biomeTier: selectedBiome.tier,
            isBoss: picked.kind === 'boss',
          });
          const lootKey = `${d.itemId}::${purity}`;
          const prev = lootMap.get(lootKey);
          if (prev) {
            prev.qty += qty;
          } else {
            lootMap.set(lootKey, {
              materialId: d.itemId,
              name: d.itemName,
              qty,
              purity,
            });
          }
        }
      }

      if (picked.kind === 'mob' || picked.kind === 'boss') {
        const mobGems = rollMobGemDrops(
          picked.id,
          playerRareBonus,
          picked.kind === 'boss'
        );
        for (const mg of mobGems) {
          const gk = `${mg.gemId}::${mg.level}`;
          const prevG = gemLootMap.get(gk);
          if (prevG) {
            prevG.qty += mg.qty;
          } else {
            gemLootMap.set(gk, {
              gemId: mg.gemId,
              gemName: ENCHANTMENT_GEM_BY_ID[mg.gemId]?.name ?? mg.gemId,
              level: mg.level,
              qty: mg.qty,
            });
          }
        }
      }
    }

    const loot = Array.from(lootMap.values());
    const gemsLooted = Array.from(gemLootMap.values());
    const fameGained =
      selectedBiome.tier === 'IV'
        ? 28
        : selectedBiome.tier === 'III'
        ? 18
        : selectedBiome.tier === 'II'
        ? 11
        : 6;
    const guildXpGained = Math.round(
      (32 + selectedBiome.requiredGuildLevel * 12) * (bossSlain ? 1.35 : 1.0)
    );
    const durabilityLost = Math.max(
      1,
      Math.round(
        (3 + selectedBiome.requiredGuildLevel * 0.25) *
          (packHazardSupplies ? 1 : selectedBiome.hazard.durabilityWearMult ?? 1.35) *
          Math.max(0.4, 1 - skillBonuses.gearDurabilityPreservationPct / 100)
      )
    );
    const summary = `Raided ${selectedBiome.name} (${cycles} encounters${
      bossSlain ? ', Boss encountered!' : ''
    }) and hauled ${loot.reduce((s, l) => s + l.qty, 0)} materials${
      gemsLooted.length > 0
        ? ` + ${gemsLooted.reduce((s, g) => s + g.qty, 0)} Rare Gem(s)`
        : ''
    } + ${goldGained}g.`;

    dispatch({
      type: 'COMPLETE_BIOME_RUN',
      biomeId: selectedBiome.id,
      victory: true,
      goldCost: totalTravelCost,
      goldReward: goldGained,
      fameReward: fameGained,
      guildXpGain: guildXpGained,
      lootMaterials: loot.map((l) => ({
        materialId: l.materialId,
        qty: l.qty,
        purity: l.purity,
      })),
      lootGems: gemsLooted.map((g) => ({
        gemId: g.gemId,
        level: g.level,
        qty: g.qty,
      })),
      durabilityLoss: durabilityLost,
    });
    setLastTravelHaul({
      biomeName: selectedBiome.name,
      goldGained,
      fameGained,
      guildXpGained,
      travelCost: totalTravelCost,
      durabilityLost,
      summary,
      loot,
      gems: gemsLooted,
    });
    setTravelFeedback(summary);
  };

  return (
    <div className="absolute inset-0 z-30 bg-[#07090D]/90 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[92dvh] rounded-xl border border-sky-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Compass className="w-5 h-5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#F3EFE6] truncate">
                Wayfarer&apos;s Biome Travel Store · 16 Realms
              </h2>
              <p className="text-[11px] text-stone-400 truncate">
                Guild Lv {guildProgress.level} ({guildProgress.rankTitle}) · Treasury{' '}
                <span className="font-mono text-amber-300">{gold}g</span> · Loadout: Atk{' '}
                {Math.round(playerAttack)} · Def {Math.round(playerDefense)} · Mining{' '}
                {Math.round(playerMining)}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-400/20 text-stone-400 hover:text-stone-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2 border-b border-slate-400/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'I', 'II', 'III', 'IV'] as const).map((tier) => (
              <button
                key={tier}
                onClick={() => setBiomeTierFilter(tier)}
                className={`px-3 min-h-[32px] rounded-md text-xs font-medium cursor-pointer ${
                  biomeTierFilter === tier
                    ? 'bg-sky-500 text-[#0B0D11] font-semibold'
                    : 'bg-[#181C24] text-stone-300 hover:text-stone-100'
                }`}
              >
                {tier === 'All' ? 'All 16 Biomes' : `Tier ${tier}`}
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              onClose();
              onNavigateNpcs();
            }}
            className="text-xs text-amber-300 hover:underline cursor-pointer"
          >
            Open Squad Expeditions Manager →
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-3 sm:p-4 grid lg:grid-cols-[290px_1fr] gap-4">
          {/* Biome Directory List */}
          <div className="space-y-2 max-h-[60vh] lg:max-h-none overflow-y-auto overscroll-contain [transform:translateZ(0)] pr-1">
            {filteredBiomes.map((b) => {
              const isSelected = b.id === selectedBiome.id;
              const locked = guildProgress.level < b.requiredGuildLevel;
              return (
                <button
                  key={b.id}
                  onClick={() => {
                    setSelectedBiomeId(b.id);
                    setTravelFeedback(null);
                  }}
                  className={`w-full text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-sky-400 bg-[#152030]'
                      : 'border-slate-400/15 bg-[#181C24] hover:border-sky-500/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <BiomeIconSvg biomeId={b.id} tier={b.tier} className="w-8 h-8" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F3EFE6] truncate">
                          {b.name}
                        </span>
                        <span
                          className={`font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                            locked
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          Lv {b.requiredGuildLevel}
                        </span>
                      </div>
                      <div className="text-[10px] text-stone-400 mt-0.5 flex items-center justify-between gap-1">
                        <span className="truncate">
                          Tier {b.tier} · {b.tierName}
                        </span>
                        <span className="text-amber-300/90 font-mono truncate">
                          {b.hazard.name}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Biome Travel Prep & Drop Tables */}
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-400/15 bg-[#181C24] p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-3 min-w-0">
                  <BiomeIconSvg
                    biomeId={selectedBiome.id}
                    tier={selectedBiome.tier}
                    className="w-11 h-11 mt-0.5"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-sky-400">
                      Tier {selectedBiome.tier} · {selectedBiome.tierName} ·{' '}
                      {selectedBiome.recommendedGearLabel}
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#F3EFE6]">
                      {selectedBiome.name}
                    </h3>
                    <p className="text-xs text-stone-300 mt-0.5">{selectedBiome.flavorNote}</p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md font-mono text-xs border ${
                    guildLocked
                      ? 'border-rose-500/45 bg-rose-500/15 text-rose-300'
                      : 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {guildLocked
                    ? `Requires Guild Lv ${selectedBiome.requiredGuildLevel}`
                    : `Unlocked (Guild Lv ${guildProgress.level})`}
                </span>
              </div>

              {/* Stat Gate Comparison & Hazard Prep */}
              <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg bg-[#0D1017] border border-slate-400/15 p-3 space-y-1.5">
                  <div className="font-mono text-[10px] uppercase text-amber-400">
                    Biome Gear Benchmarks
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                    <span
                      className={
                        playerAttack >= selectedBiome.statThresholds.attackPower
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                      }
                    >
                      Atk: {Math.round(playerAttack)}/{selectedBiome.statThresholds.attackPower}
                    </span>
                    <span
                      className={
                        playerMining >= selectedBiome.statThresholds.miningPower
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                      }
                    >
                      Mine: {Math.round(playerMining)}/{selectedBiome.statThresholds.miningPower}
                    </span>
                    <span
                      className={
                        playerDefense >= selectedBiome.statThresholds.defense
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                      }
                    >
                      Def: {Math.round(playerDefense)}/{selectedBiome.statThresholds.defense}
                    </span>
                    <span
                      className={
                        playerArmorPen >= selectedBiome.statThresholds.armorPenetration
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                      }
                    >
                      Pen: {Math.round(playerArmorPen)}/{selectedBiome.statThresholds.armorPenetration}
                    </span>
                  </div>
                  {unmetWarnings.length > 0 && (
                    <div className="text-[10px] text-amber-300">
                      Below target ({unmetWarnings.join(' · ')}) — reduced loot yield.
                    </div>
                  )}
                </div>

                <div className="rounded-lg bg-[#0D1017] border border-slate-400/15 p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase text-rose-300">
                      Hazard: {selectedBiome.hazard.name}
                    </span>
                    <button
                      onClick={() => setPackHazardSupplies((prev) => !prev)}
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                        packHazardSupplies
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                          : 'border-slate-400/25 bg-[#181C24] text-stone-300'
                      }`}
                    >
                      {packHazardSupplies
                        ? `Counter Packed (+${selectedBiome.hazard.consumableCostGold}g)`
                        : `Skip Counter (+0g)`}
                    </button>
                  </div>
                  <p className="text-[11px] text-stone-400 leading-snug">
                    {selectedBiome.hazard.description}
                  </p>
                </div>
              </div>

              {/* Guild + Tools -> Material Quality Harvest Forecast */}
              <div className="rounded-lg bg-[#0D1017] border border-emerald-500/25 p-3 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-300 font-semibold">
                    Harvest Material Quality (Guild Lv {guildProgress.level} · Tools {soloToolScore}/100)
                  </span>
                  <span className="text-[10px] font-mono text-stone-400 truncate">
                    Best Tool: {soloBestToolLabel}
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {ALL_PURITY_IDS.map((pId) => {
                    const spec = PURITY_GRADE_SPECS[pId];
                    const pct = soloPurityDist.probabilities[pId];
                    return (
                      <div
                        key={pId}
                        className={`rounded border px-2 py-1 text-center font-mono ${spec.badgeClass}`}
                      >
                        <div className="text-[9px] truncate">{spec.shortLabel}</div>
                        <div className="text-[11px] font-bold">{pct}%</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Focus + Launch Action */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  {[
                    { id: 'combined' as const, label: 'Balanced Raid', icon: Compass },
                    { id: 'hunting' as const, label: 'Hunting Focus', icon: Swords },
                    { id: 'mining' as const, label: 'Mining Focus', icon: Pickaxe },
                  ].map((f) => {
                    const FIcon = f.icon;
                    const active = travelFocus === f.id;
                    return (
                      <button
                        key={f.id}
                        onClick={() => setTravelFocus(f.id)}
                        className={`inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-md text-xs cursor-pointer ${
                          active
                            ? 'bg-amber-500 text-[#0B0D11] font-semibold'
                            : 'bg-[#0D1017] text-stone-300 hover:text-stone-100'
                        }`}
                      >
                        <FIcon className="w-3.5 h-3.5" />
                        <span>{f.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={handleLaunchBiomeTravel}
                  disabled={guildLocked || gold < totalTravelCost}
                  className="inline-flex items-center gap-2 px-4 min-h-[38px] rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-[#0B0D11] text-xs font-bold cursor-pointer"
                >
                  <Shield className="w-4 h-4" />
                  <span>Travel &amp; Raid Biome ({totalTravelCost}g)</span>
                </button>
              </div>
            </div>

            {travelFeedback && (
              <div className="rounded-lg border border-emerald-500/35 bg-[#102119] p-3 space-y-2 text-xs text-emerald-200">
                <div className="font-semibold">{travelFeedback}</div>
                {lastTravelHaul && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-amber-300">
                      +{lastTravelHaul.goldGained}g · +{lastTravelHaul.fameGained} Fame · +
                      {lastTravelHaul.guildXpGained} Guild XP · -{lastTravelHaul.durabilityLost} Dur
                    </span>
                    {lastTravelHaul.loot.map((l) => {
                      const matSpec = MATERIALS.find((m) => m.id === l.materialId);
                      const pSpec = PURITY_GRADE_SPECS[l.purity];
                      return (
                        <span
                          key={`${l.materialId}::${l.purity}`}
                          className="inline-flex items-center gap-1.5 rounded bg-[#0B0D11] px-2 py-1 border border-slate-400/20 text-[11px]"
                        >
                          {matSpec && (
                            <MaterialIconSvg
                              material={matSpec}
                              className="w-4 h-4 shrink-0"
                            />
                          )}
                          <span className="text-[#F3EFE6]">
                            {l.qty}× {l.name}
                          </span>
                          <span className={`px-1 py-0.2 rounded border text-[9px] font-mono ${pSpec.badgeClass}`}>
                            {pSpec.shortLabel}
                          </span>
                        </span>
                      );
                    })}
                    {lastTravelHaul.gems &&
                      lastTravelHaul.gems.map((g) => (
                        <span
                          key={`${g.gemId}::${g.level}`}
                          className="inline-flex items-center gap-1.5 rounded bg-[#191224] px-2 py-1 border border-fuchsia-400/45 text-[11px]"
                        >
                          <GemIconSvg gemId={g.gemId} level={g.level} className="w-4 h-4" />
                          <span className="text-fuchsia-200 font-semibold">
                            {g.qty}× {g.gemName} (Lv {GEM_LEVEL_ROMAN[g.level]})
                          </span>
                        </span>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* Mobs/Bosses & Mining Veins with Custom Procedural Icons */}
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-400/15 bg-[#181C24] p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-rose-300">
                  <Swords className="w-3.5 h-3.5" />
                  <span>Hunting Mobs &amp; Bosses</span>
                </div>
                <div className="space-y-2">
                  {selectedBiome.huntingPool.map((node) => {
                    const linkedGems = MOB_GEM_DROPS[node.id] ?? [];
                    return (
                      <div
                        key={node.id}
                        className="rounded-lg bg-[#0D1017] p-2.5 flex items-start gap-2.5"
                      >
                        <EncounterIconSvg
                          name={node.name}
                          kind={node.kind === 'boss' ? 'boss' : 'mob'}
                          tier={selectedBiome.tier}
                          rarity={node.rarity}
                          className="w-11 h-11 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-semibold text-[#F3EFE6] truncate">
                              {node.name}
                            </span>
                            <span className="font-mono text-[10px] text-amber-300 shrink-0">
                              Lv {node.level} · {node.spawnWeightPercent}%
                            </span>
                          </div>
                          <div className="text-[10px] text-stone-400 mt-1 space-y-0.5">
                            {node.drops.map((d) => (
                              <div key={d.itemId} className="flex justify-between gap-2">
                                <span className="truncate">{d.itemName}</span>
                                <span className="font-mono text-emerald-300 shrink-0">
                                  {d.dropChancePercent}% ({d.minQty}-{d.maxQty})
                                </span>
                              </div>
                            ))}
                            {linkedGems.map((lg) => {
                              const gSpec = ENCHANTMENT_GEM_BY_ID[lg.gemId];
                              if (!gSpec) return null;
                              return (
                                <div
                                  key={lg.gemId}
                                  className="flex justify-between gap-2 text-fuchsia-300"
                                  title={formatGemBonus(lg.gemId, 1)}
                                >
                                  <span className="truncate">
                                    ★ {gSpec.name} ({gSpec.statLabel})
                                  </span>
                                  <span className="font-mono shrink-0">
                                    {lg.dropChancePct}% Rare
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-400/15 bg-[#181C24] p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-sky-300">
                  <Pickaxe className="w-3.5 h-3.5" />
                  <span>Mining Veins &amp; Deposits</span>
                </div>
                <div className="space-y-2">
                  {selectedBiome.miningPool.map((node) => {
                    const isHarvest =
                      node.id.includes('wood') ||
                      node.id.includes('bark') ||
                      node.id.includes('spore') ||
                      node.id.includes('herb') ||
                      node.id.includes('timber');
                    return (
                      <div
                        key={node.id}
                        className="rounded-lg bg-[#0D1017] p-2.5 flex items-start gap-2.5"
                      >
                        <EncounterIconSvg
                          name={node.name}
                          kind={isHarvest ? 'harvest_node' : 'ore_vein'}
                          tier={selectedBiome.tier}
                          rarity={node.rarity}
                          className="w-11 h-11 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-semibold text-[#F3EFE6] truncate">
                              {node.name}
                            </span>
                            <span className="font-mono text-[10px] text-sky-300 shrink-0">
                              Hardness {node.level} · {node.spawnWeightPercent}%
                            </span>
                          </div>
                          <div className="text-[10px] text-stone-400 mt-1 space-y-0.5">
                            {node.drops.map((d) => (
                              <div key={d.itemId} className="flex justify-between gap-2">
                                <span className="truncate">{d.itemName}</span>
                                <span className="font-mono text-emerald-300 shrink-0">
                                  {d.dropChancePercent}% ({d.minQty}-{d.maxQty})
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
