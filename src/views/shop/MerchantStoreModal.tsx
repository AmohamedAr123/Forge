import { useMemo, useState } from 'react';
import { Crown, Gavel, Hand, Store, Wrench, X } from 'lucide-react';
import type { PurchasedGearItem } from '../../App';
import { EquipmentSvg } from '../../components/EquipmentSvg';
import { MaterialIconSvg } from '../../components/MaterialIconSvg';
import {
  PURITY_ORDER,
  useGameState,
  type VaultGearItem,
} from '../../context/GameStateContext';
import { ALL_BLUEPRINTS } from '../../data/blueprints';
import { formatGemBonus } from '../../data/enchantmentGems';
import { EQUIPMENT_SETS, MATERIALS } from '../../data/materials';
import type { EquipmentSet, QualityClassId } from '../../types/wiki';
import { getDefaultSlotMaterialsForBlueprint } from '../../utils/blueprintRegions';
import { QUALITY_CEILING_BREAKTHROUGH, QUALITY_VALUE_MULT } from '../../utils/forgeSimulator';
import { PURITY_GRADE_SPECS, type ShopMaterialPurityId } from '../../utils/materialPurity';

const STORE_CLASSES: QualityClassId[] = ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Epic'];

interface MerchantStoreModalProps {
  gold: number;
  day: number;
  ownedMaterials: Record<string, number>;
  totalOwnedMaterialCount: number;
  heldGear: VaultGearItem | null;
  storeTab: 'materials' | 'gear' | 'satchel';
  setStoreTab: (tab: 'materials' | 'gear' | 'satchel') => void;
  storeFeedback: string | null;
  setStoreFeedback: (msg: string | null) => void;
  setInspectedGearId: (id: string | null) => void;
  onBuyMaterial: (
    materialId: string,
    qty: number,
    totalCost: number,
    isRareShop?: boolean,
    purity?: ShopMaterialPurityId
  ) => boolean;
  onBuyGear: (item: Omit<PurchasedGearItem, 'boughtDay'>) => boolean;
  onSendToGrandAuction: (item: VaultGearItem) => void;
  onNavigateSandbox: () => void;
  onClose: () => void;
}

export function MerchantStoreModal({
  gold,
  day,
  ownedMaterials,
  totalOwnedMaterialCount,
  heldGear,
  storeTab,
  setStoreTab,
  storeFeedback,
  setStoreFeedback,
  setInspectedGearId,
  onBuyMaterial,
  onBuyGear,
  onSendToGrandAuction,
  onNavigateSandbox,
  onClose,
}: MerchantStoreModalProps) {
  const {
    state,
    synergies,
    skillBonuses,
    activeMarketEventSpec,
    guildTaxDiscountPct,
    dispatch,
    buyMaterial,
    sellMaterial,
    sellVaultGear,
    repairVaultGear,
    setHeldGear,
  } = useGameState();

  const [storeSearch, setStoreSearch] = useState('');
  const [selectedShopPurity, setSelectedShopPurity] = useState<ShopMaterialPurityId>('Impure');

  const vaultGear = state.gearVault;

  const storeMaterials = useMemo(() => {
    if (storeTab !== 'materials') return [];
    const q = storeSearch.trim().toLowerCase();
    const rareSet = new Set(state.activeMarketEvent.rareShopMaterialIds);
    const taxFactor = 1 - guildTaxDiscountPct / 100;
    const skillDiscountFactor = Math.max(0.65, 1 - skillBonuses.shopMaterialDiscountPct / 100);
    const purityCostMult = PURITY_GRADE_SPECS[selectedShopPurity].shopPriceMult;

    return MATERIALS.filter((m) => {
      if (q && !m.name.toLowerCase().includes(q) && !m.family.toLowerCase().includes(q)) {
        return false;
      }
      if (m.shopTier === 2 && !rareSet.has(m.id)) return false;
      return true;
    }).map((m) => {
      const eventMatMult = activeMarketEventSpec.materialMultipliers[m.id] ?? 1.0;
      const eventFamMult = activeMarketEventSpec.familyMultipliers[m.family] ?? 1.0;
      const tierMarkup = m.shopTier === 1 ? 3.4 : m.shopTier === 2 ? 3.8 : 4.5;
      const unitPrice = Math.max(
        5,
        Math.round(
          m.baseMarketCost *
            tierMarkup *
            purityCostMult *
            eventMatMult *
            eventFamMult *
            taxFactor *
            skillDiscountFactor
        )
      );
      const rareStock =
        m.shopTier === 2 ? state.activeMarketEvent.rareShopStock[m.id] ?? 0 : null;
      return { material: m, unitPrice, rareStock };
    });
  }, [
    storeTab,
    storeSearch,
    selectedShopPurity,
    state.activeMarketEvent.rareShopMaterialIds,
    state.activeMarketEvent.rareShopStock,
    activeMarketEventSpec,
    guildTaxDiscountPct,
    skillBonuses.shopMaterialDiscountPct,
  ]);

  const storeGearStock = useMemo<Omit<PurchasedGearItem, 'boughtDay'>[]>(() => {
    if (storeTab !== 'gear') return [];
    const seed = day * 13;
    const picks = [
      ALL_BLUEPRINTS[(seed + 3) % ALL_BLUEPRINTS.length],
      ALL_BLUEPRINTS[(seed + 67) % ALL_BLUEPRINTS.length],
      ALL_BLUEPRINTS[(seed + 135) % ALL_BLUEPRINTS.length],
      ALL_BLUEPRINTS[(seed + 245) % ALL_BLUEPRINTS.length],
      ALL_BLUEPRINTS[(seed + 412) % ALL_BLUEPRINTS.length],
      ALL_BLUEPRINTS[(seed + 580) % ALL_BLUEPRINTS.length],
      ALL_BLUEPRINTS[(seed + 710) % ALL_BLUEPRINTS.length],
      ALL_BLUEPRINTS[(seed + 890) % ALL_BLUEPRINTS.length],
    ];
    return picks.map((bp, i) => {
      const qIdx = Math.min(STORE_CLASSES.length - 1, (day + i) % STORE_CLASSES.length);
      const qClass = STORE_CLASSES[qIdx];
      const valueMult = QUALITY_VALUE_MULT[qClass] ?? 1.0;
      const breakthrough = QUALITY_CEILING_BREAKTHROUGH[qClass] ?? 1.0;
      const baseVal = Math.round((55 + bp.difficulty * 8) * valueMult * 1.12);
      const weightKg = Number((bp.baseVolume * (0.95 + (i % 3) * 0.12)).toFixed(2));
      const power = Math.round(((bp.basePowerMin + bp.basePowerMax) / 2) * breakthrough);
      const defaultMats = getDefaultSlotMaterialsForBlueprint(bp, day + i);
      const defaultColors = defaultMats.map(
        (id) => MATERIALS.find((m) => m.id === id)?.colorHex ?? '#94A3B8'
      );
      return {
        id: `store_gear_${day}_${bp.id}_${i}`,
        blueprintId: bp.id,
        name: `${qClass} ${bp.name}`,
        typeId: bp.typeId,
        silhouette: bp.silhouette,
        tier: bp.tier,
        qualityClass: qClass,
        weightKg,
        attackOrDef: power,
        price: baseVal,
        slotMaterialIds: defaultMats,
        slotColors: defaultColors,
      };
    });
  }, [storeTab, day]);

  const activeSetMatches = useMemo(() => {
    if (storeTab !== 'satchel') return [];
    return EQUIPMENT_SETS.map((eqSet) => {
      const matchedItems: VaultGearItem[] = [];
      for (const reqType of eqSet.includedTypes) {
        const found = vaultGear.find(
          (g) => g.typeId === reqType && !matchedItems.some((m) => m.id === g.id)
        );
        if (found) matchedItems.push(found);
      }
      const isComplete = matchedItems.length >= eqSet.pieceCount;
      const bonusMultiplier = isComplete ? 1.95 : matchedItems.length >= 2 ? 1.45 : 1;
      const baseSum = matchedItems.reduce((acc, g) => acc + g.estimatedValue, 0);
      const bundleGold = Math.round(
        baseSum * bonusMultiplier * (1 + synergies.shopTrafficPct / 100)
      );
      return { eqSet, matchedItems, isComplete, bonusMultiplier, bundleGold };
    }).filter((entry) => entry.matchedItems.length >= 2);
  }, [storeTab, vaultGear, synergies.shopTrafficPct]);

  const handleSellSetBundle = (
    eqSet: EquipmentSet,
    matchedItems: VaultGearItem[],
    bundleGold: number
  ) => {
    const fameGain = matchedItems.length >= eqSet.pieceCount ? 45 : 22;
    matchedItems.forEach((item, idx) => {
      const share = idx === 0 ? bundleGold : 0;
      const shareFame = idx === 0 ? fameGain : 0;
      sellVaultGear(item.id, share, shareFame, idx === 0);
    });
    setStoreFeedback(
      `Sold ${matchedItems.length}-piece ${eqSet.name} Set Pedestal bundle for ${bundleGold}g (+${fameGain} Fame)!`
    );
  };

  return (
    <div className="absolute inset-0 z-30 bg-[#07090D]/88 flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-4xl max-h-[92dvh] rounded-xl border border-amber-500/35 bg-[#12151C] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-4 py-3 border-b border-slate-400/15 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Store className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#F3EFE6] truncate">
                Alder&apos;s Guild Armory &amp; Material Exchange
              </h2>
              <p className="text-[11px] text-stone-400 truncate">
                Purchase ores, woods, monster cores, and ready-forged equipment · Your Gold:{' '}
                <span className="font-mono text-amber-300 font-semibold">{gold}g</span>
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

        <div className="px-4 py-2.5 border-b border-slate-400/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            {[
              { id: 'materials' as const, label: 'Buy Materials' },
              { id: 'gear' as const, label: 'Buy Forged Gear' },
              { id: 'satchel' as const, label: `Storage & Vault (${vaultGear.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setStoreTab(tab.id);
                  setStoreFeedback(null);
                }}
                className={`px-3 min-h-[36px] rounded-md text-xs font-medium cursor-pointer ${
                  storeTab === tab.id
                    ? 'bg-amber-500 text-[#0B0D11] font-semibold'
                    : 'bg-[#181C24] text-stone-300 hover:text-stone-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {storeTab === 'materials' && (
            <input
              type="text"
              value={storeSearch}
              onChange={(e) => setStoreSearch(e.target.value)}
              placeholder="Filter ores, woods, gems..."
              className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#0B0D11] border border-slate-400/20 text-xs text-[#F3EFE6] focus:outline-none focus:border-amber-500 w-full sm:w-56"
            />
          )}
        </div>

        {storeFeedback && (
          <div className="mx-4 mt-3 rounded-lg border border-amber-500/35 bg-[#1B160D] px-3 py-2 text-xs text-amber-200 shrink-0">
            {storeFeedback}
          </div>
        )}

        <div className="flex-1 overflow-y-auto overscroll-contain [transform:translateZ(0)] p-3 sm:p-4">
          {storeTab === 'materials' && (
            <div className="space-y-3">
              <div className="rounded-lg border border-amber-500/25 bg-[#181C24] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-amber-300">
                    Market Event: {activeMarketEventSpec.name} ({state.activeMarketEvent.daysRemaining}d left)
                  </span>
                  <span className="text-stone-300 ml-2">{activeMarketEventSpec.effect}</span>
                </div>
                <span className="font-mono text-[11px] text-emerald-300">
                  Guild Tax Discount: -{guildTaxDiscountPct}%
                </span>
              </div>

              {/* Shop 2-Grade Quality Limit Banner + Selector */}
              <div className="rounded-lg border border-sky-500/25 bg-[#0D1017] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <div className="space-y-0.5">
                  <div className="font-semibold text-sky-300">
                    Town Shop Stock Quality Limit: Grade 1 &amp; Grade 2 Only
                  </div>
                  <p className="text-[11px] text-stone-400">
                    Shops only sell <strong className="text-stone-200">Q1 Cracked</strong> or{' '}
                    <strong className="text-amber-200">Q2 Impure</strong> grades. Gather in Biomes or send
                    geared Guild Expeditions to obtain <strong className="text-emerald-300">Q3 Standard → Q6 Primordial</strong> yourself.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {(['Cracked', 'Impure'] as ShopMaterialPurityId[]).map((qId) => {
                    const active = selectedShopPurity === qId;
                    const spec = PURITY_GRADE_SPECS[qId];
                    return (
                      <button
                        key={qId}
                        onClick={() => setSelectedShopPurity(qId)}
                        className={`px-3 min-h-[34px] rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                          active
                            ? 'border-amber-400 bg-amber-500 text-[#0B0D11]'
                            : 'border-slate-400/20 bg-[#181C24] text-stone-300 hover:border-amber-500/40'
                        }`}
                      >
                        {spec.shortLabel} ({Math.round(spec.shopPriceMult * 100)}%)
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {storeMaterials.map(({ material, unitPrice, rareStock }) => {
                  const owned = ownedMaterials[material.id] ?? 0;
                  const isBlocked = !material.shopAvailable || material.shopTier === 3;
                  const outOfRareStock = rareStock !== null && rareStock <= 0;
                  const chosenSpec = PURITY_GRADE_SPECS[selectedShopPurity];
                  return (
                    <div
                      key={material.id}
                      className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <MaterialIconSvg material={material} className="w-12 h-12" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-semibold text-[#F3EFE6] truncate">
                              {material.name}
                            </span>
                            {!isBlocked && (
                              <span className={`px-1.5 py-0.5 rounded border text-[9px] font-mono shrink-0 ${chosenSpec.badgeClass}`}>
                                {chosenSpec.shortLabel}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-stone-400">
                            {material.shopTier === 1
                              ? 'Tier 1 · Shop Stock (Q1/Q2)'
                              : material.shopTier === 2
                              ? `Tier 2 · Rare Stock: ${rareStock ?? 0}`
                              : material.isAlloy
                              ? 'Crucible Smelt Only'
                              : 'Expedition / Biome Gather Only'}
                          </div>
                          <div className="text-[11px] font-mono text-amber-300 mt-0.5">
                            {isBlocked ? 'Not Sold Here' : `${unitPrice}g / unit`} · Owned: {owned}
                          </div>
                        </div>
                      </div>

                      {isBlocked ? (
                        <div className="text-[11px] text-rose-300/90 bg-[#0B0D11] rounded px-2.5 py-1.5 text-center border border-rose-500/20">
                          {material.isAlloy
                            ? 'Smelt in Workshop Crucible'
                            : 'Earn via Self-Gather / Guild Expeditions'}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              const ok = buyMaterial(
                                material.id,
                                1,
                                unitPrice,
                                material.shopTier === 2,
                                selectedShopPurity
                              );
                              setStoreFeedback(
                                ok
                                  ? `Bought 1× ${material.name} [${chosenSpec.shortLabel}] for ${unitPrice}g.`
                                  : `Not enough gold (need ${unitPrice}g).`
                              );
                            }}
                            disabled={gold < unitPrice || outOfRareStock}
                            className="flex-1 min-h-[36px] rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0B0D11] text-xs font-semibold cursor-pointer"
                          >
                            {outOfRareStock ? 'Sold Out' : `Buy ×1 (${unitPrice}g)`}
                          </button>
                          {material.shopTier === 1 && (
                            <button
                              onClick={() => {
                                const bundle = unitPrice * 5;
                                const ok = onBuyMaterial(
                                  material.id,
                                  5,
                                  bundle,
                                  false,
                                  selectedShopPurity
                                );
                                setStoreFeedback(
                                  ok
                                    ? `Bought 5× ${material.name} [${chosenSpec.shortLabel}] for ${bundle}g.`
                                    : `Not enough gold (need ${bundle}g).`
                                );
                              }}
                              disabled={gold < unitPrice * 5}
                              className="px-3 min-h-[36px] rounded-md border border-amber-500/40 bg-[#12151C] hover:border-amber-400 disabled:opacity-40 text-amber-300 text-xs font-semibold cursor-pointer"
                            >
                              ×5 ({unitPrice * 5}g)
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {storeTab === 'gear' && (
            <div className="grid sm:grid-cols-2 gap-3">
              {storeGearStock.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-400/15 bg-[#181C24] p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <EquipmentSvg
                      typeId={item.typeId}
                      blueprintId={item.blueprintId}
                      name={item.name}
                      silhouette={item.silhouette}
                      tier={item.tier}
                      slotColors={item.slotColors}
                      slotMaterialIds={item.slotMaterialIds}
                      qualityClass={item.qualityClass}
                      className="w-14 h-14"
                    />
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-[#F3EFE6] truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-stone-400">
                        {item.qualityClass} · {item.weightKg} kg · Power {item.attackOrDef}
                      </div>
                      <div className="text-xs font-mono text-amber-300 mt-0.5 tabular-nums">
                        {item.price}g
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      const ok = onBuyGear(item);
                      setStoreFeedback(
                        ok
                          ? `Purchased ${item.name} for ${item.price}g! Added to your Satchel.`
                          : `Not enough gold (need ${item.price}g).`
                      );
                    }}
                    disabled={gold < item.price}
                    className="px-3.5 min-h-[38px] rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#0B0D11] text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Buy Gear
                  </button>
                </div>
              ))}
            </div>
          )}

          {storeTab === 'satchel' && (
            <div className="space-y-5">
              {heldGear && (
                <div className="rounded-xl border border-emerald-500/40 bg-[#102119] p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <EquipmentSvg
                      typeId={heldGear.typeId}
                      blueprintId={heldGear.blueprintId}
                      name={heldGear.name}
                      silhouette={heldGear.silhouette}
                      tier={heldGear.tier}
                      slotColors={heldGear.slotColors}
                      slotMaterialIds={heldGear.slotMaterialIds}
                      qualityClass={heldGear.qualityClass}
                      socketedGems={heldGear.socketedGems}
                      className="w-10 h-10 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                        Currently Holding in Hand
                      </div>
                      <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                        {heldGear.name} ({heldGear.qualityClass})
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setHeldGear(null);
                      setStoreFeedback(`Stored ${heldGear.name} away into your Gear Vault.`);
                    }}
                    className="px-3 min-h-[34px] rounded-md bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Store Held Item in Vault
                  </button>
                </div>
              )}

              {/* Set Pedestal Bundles */}
              {activeSetMatches.length > 0 && (
                <div className="rounded-xl border border-amber-500/40 bg-[#1B160D] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Crown className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-mono uppercase tracking-wider text-amber-300">
                        Set Pedestal Bundle Bonuses Ready
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-stone-300">
                      +{synergies.shopTrafficPct}% 3D Shop Display Traffic
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {activeSetMatches.map(({ eqSet, matchedItems, isComplete, bundleGold }) => (
                      <div
                        key={eqSet.id}
                        className="rounded-lg border border-amber-500/25 bg-[#12151C] p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                            {eqSet.name} ({matchedItems.length}/{eqSet.pieceCount})
                          </div>
                          <div className="text-[11px] text-stone-400 truncate">
                            {isComplete ? 'Full Set Bonus (+95%)' : 'Partial Set (+45%)'} ·{' '}
                            {eqSet.preferredGuild}
                          </div>
                        </div>
                        <button
                          onClick={() => handleSellSetBundle(eqSet, matchedItems, bundleGold)}
                          className="px-3 min-h-[34px] rounded-md bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-semibold cursor-pointer shrink-0"
                        >
                          Sell Bundle ({bundleGold}g)
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Finished Gear Vault */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-amber-400">
                    Finished Gear Vault ({vaultGear.length})
                  </h3>
                  <span className="text-[11px] text-stone-400">
                    Hold in Hand · Shelf Stocking · Epic+ Grand Auctions
                  </span>
                </div>
                {vaultGear.length === 0 ? (
                  <div className="rounded-lg border border-slate-400/15 bg-[#0D1017] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-400">
                    <span>
                      Your Gear Vault is empty. Forge weapons or armor on the Forge Bench to stock your shop!
                    </span>
                    <button
                      onClick={onNavigateSandbox}
                      className="px-3 min-h-[34px] rounded-md bg-amber-500 text-[#0B0D11] font-semibold cursor-pointer"
                    >
                      Open Forge Bench
                    </button>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {vaultGear.map((g) => {
                      const marketMult = activeMarketEventSpec.sellTypeMultipliers[g.typeId] ?? 1.0;
                      const guildBonus = 1 + guildTaxDiscountPct / 200;
                      const auctionSkillMult = 1 + skillBonuses.auctionValuePct / 100;
                      const auctionEst = Math.round(
                        g.estimatedValue *
                          (g.qualityClass === 'Mysterious'
                            ? 4.0
                            : g.qualityClass === 'Legendary'
                            ? 2.85
                            : g.qualityClass === 'Unique'
                            ? 2.1
                            : 1.55) *
                          (1 + synergies.shopTrafficPct / 150) *
                          marketMult *
                          guildBonus *
                          auctionSkillMult
                      );
                      const isHeld = state.heldGearId === g.id;

                      return (
                        <div
                          key={g.id}
                          className="rounded-lg border border-slate-400/15 hover:border-amber-500/40 bg-[#181C24] p-3 space-y-2.5 transition-colors"
                        >
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => setInspectedGearId(g.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setInspectedGearId(g.id);
                              }
                            }}
                            className="flex items-start gap-3 cursor-pointer text-left"
                          >
                            <EquipmentSvg
                              typeId={g.typeId}
                              blueprintId={g.blueprintId}
                              name={g.name}
                              silhouette={g.silhouette}
                              tier={g.tier}
                              slotColors={g.slotColors}
                              slotMaterialIds={g.slotMaterialIds}
                              qualityClass={g.qualityClass}
                              socketedGems={g.socketedGems}
                              className="w-12 h-12 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <div className="text-xs font-semibold text-[#F3EFE6] truncate hover:text-amber-200">
                                  {g.name}
                                </div>
                                <span className="px-1.5 py-0.5 rounded bg-[#0B0D11] border border-amber-500/30 font-mono text-[10px] text-amber-300 shrink-0">
                                  {g.qualityClass}
                                </span>
                              </div>
                              <div className="text-[11px] text-stone-400 mt-0.5 tabular-nums">
                                {g.primaryStatLabel} {g.power} · {g.weightKg} kg · Dur{' '}
                                <span
                                  className={
                                    g.durability < g.maxDurability * 0.4
                                      ? 'text-rose-300'
                                      : 'text-stone-200'
                                  }
                                >
                                  {g.durability}/{g.maxDurability}
                                </span>
                              </div>
                              <div className="text-[10px] text-sky-300 truncate mt-0.5">
                                {(g.typeId === 'rings' ||
                                  g.typeId === 'bracelets' ||
                                  g.typeId === 'necklaces') &&
                                g.socketedGems?.some(Boolean)
                                  ? g.socketedGems
                                      .filter((s): s is NonNullable<typeof s> => Boolean(s))
                                      .map((s) => formatGemBonus(s.gemId, s.level))
                                      .join(' · ')
                                  : `${
                                      g.rpgStats.elementalDamage
                                        ? `+${g.rpgStats.elementalDamage.amount} ${g.rpgStats.elementalDamage.type} · `
                                        : ''
                                    }${
                                      g.rpgStats.attackSpeed
                                        ? `Spd ${g.rpgStats.attackSpeed}/s · Crit ${g.rpgStats.critChance}%`
                                        : g.rpgStats.miningPower
                                        ? `Mine ${g.rpgStats.miningPower} · Yield +${g.rpgStats.gatherYieldPct}%`
                                        : g.rpgStats.craftingSpeedPct
                                        ? `Craft +${g.rpgStats.craftingSpeedPct}% · Qual +${g.rpgStats.qualityBonusPct}%`
                                        : g.emergedTraits.slice(0, 2).join(' · ')
                                    }`}
                              </div>
                              {g.assignedToWorkerId && (
                                <div className="text-[10px] font-mono text-emerald-300 mt-0.5">
                                  Equipped on Crew Member
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-400/10">
                            <button
                              onClick={() => setInspectedGearId(g.id)}
                              className="px-2.5 min-h-[32px] rounded border border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Inspect
                            </button>
                            <button
                              disabled={Boolean(g.assignedToWorkerId)}
                              onClick={() => {
                                if (isHeld) {
                                  setHeldGear(null);
                                  setStoreFeedback(`Stored ${g.name} away into your Gear Vault.`);
                                } else {
                                  setHeldGear(g.id);
                                  onClose();
                                }
                              }}
                              className={`inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded text-[11px] font-semibold cursor-pointer border disabled:opacity-40 whitespace-nowrap ${
                                isHeld
                                  ? 'border-emerald-400 bg-emerald-500 text-[#0B0D11]'
                                  : 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                              }`}
                            >
                              <Hand className="w-3 h-3" />
                              <span>{isHeld ? 'Put Away' : 'Hold in Hand'}</span>
                            </button>

                            <button
                              onClick={() =>
                                dispatch({ type: 'TOGGLE_SHELF_STOCK', gearId: g.id })
                              }
                              disabled={Boolean(g.assignedToWorkerId)}
                              className={`px-2.5 min-h-[32px] rounded text-[11px] font-medium cursor-pointer border disabled:opacity-40 ${
                                g.stockedOnShelf
                                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                                  : 'border-slate-400/20 bg-[#12151C] text-stone-300 hover:border-amber-500/40'
                              }`}
                            >
                              {g.stockedOnShelf ? 'On Display Shelf' : 'Stock Shelf'}
                            </button>

                            {g.durability < g.maxDurability && (
                              <button
                                onClick={() => {
                                  const ok = repairVaultGear(g.id);
                                  setStoreFeedback(
                                    ok
                                      ? `Repaired ${g.name} to full durability.`
                                      : 'Not enough gold to repair.'
                                  );
                                }}
                                className="inline-flex items-center gap-1 px-2 min-h-[32px] rounded border border-sky-500/40 bg-sky-500/10 text-sky-200 text-[11px] cursor-pointer"
                              >
                                <Wrench className="w-3 h-3" /> Repair
                              </button>
                            )}

                            {g.auctionEligible && (
                              <button
                                disabled={Boolean(g.assignedToWorkerId)}
                                onClick={() => onSendToGrandAuction(g)}
                                className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded border border-purple-400/50 bg-purple-500/15 hover:bg-purple-500/25 disabled:opacity-40 text-purple-200 text-[11px] font-semibold cursor-pointer"
                              >
                                <Gavel className="w-3 h-3" />
                                <span>Auction (~{auctionEst}g)</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-amber-400">
                    Owned Material Storage ({totalOwnedMaterialCount} units in Silo)
                  </h3>
                  <span className="text-[11px] text-stone-400">
                    Showing only materials you currently own
                  </span>
                </div>
                {totalOwnedMaterialCount === 0 ? (
                  <div className="rounded-lg border border-slate-400/15 bg-[#0D1017] p-4 text-xs text-stone-400">
                    Your Material Silo is empty. Run Miner/Hunter expeditions, fight in Biomes, or buy fallback supplies from Alder&apos;s Guild Armory.
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-3 gap-2.5">
                    {MATERIALS.filter((m) => (ownedMaterials[m.id] ?? 0) > 0).map((m) => {
                      const eventMult =
                        (activeMarketEventSpec.materialMultipliers[m.id] ?? 1.0) *
                        (activeMarketEventSpec.familyMultipliers[m.family] ?? 1.0);
                      const sellUnitPrice = Math.max(2, Math.round(m.baseMarketCost * 1.15 * eventMult));
                      const buckets = state.materialPurities[m.id];
                      return (
                        <div
                          key={m.id}
                          className="rounded-lg border border-slate-400/15 bg-[#181C24] p-2.5 flex flex-col justify-between gap-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <MaterialIconSvg material={m} className="w-9 h-9 shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#F3EFE6] truncate">
                                  {m.name}
                                </div>
                                <div className="text-xs font-mono text-amber-300">
                                  Owned: {ownedMaterials[m.id]}
                                </div>
                              </div>
                            </div>
                            <button
                              onClick={() => {
                                const ok = sellMaterial(m.id, 1, sellUnitPrice);
                                if (ok) {
                                  setStoreFeedback(`Sold 1× ${m.name} for ${sellUnitPrice}g.`);
                                }
                              }}
                              className="px-2 py-1 rounded bg-[#12151C] border border-amber-500/35 hover:border-amber-400 text-[10px] font-mono text-amber-300 shrink-0 cursor-pointer"
                            >
                              Sell 1 ({sellUnitPrice}g)
                            </button>
                          </div>
                          {buckets && (
                            <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-400/10">
                              {PURITY_ORDER.filter((p) => (buckets[p] ?? 0) > 0).map((p) => (
                                <span
                                  key={p}
                                  className="px-1.5 py-0.5 rounded bg-[#0D1017] text-[10px] font-mono text-stone-300"
                                >
                                  {buckets[p]}× {p}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
