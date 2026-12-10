import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';
import { aggregateSkillBonuses, getSkillSpentSp } from '../data/skillsTree';
import { DYNAMIC_MARKET_EVENTS } from '../data/systemsAndLore';
import { buildGameContextActions } from './gameContextActions';
import {
  computeHearthFuelCost,
  computeResearchEffortPerDay,
  computeWorkshopSynergies,
  createDefaultGameState,
} from './gameHydration';
import { gameReducer } from './gameReducer';
import {
  type GameAction,
  type GameStateContextValue,
  NON_CRITICAL_SAVE_ACTIONS,
} from './gameStateTypes';
import { useWorldPersistence } from './useWorldPersistence';

export * from './gameStateTypes';
export {
  emptyPurityBuckets,
  synthesizeRpgStatsForItem,
  checkBlueprintResearchPrereqs,
  computeHearthFuelCost,
  computeScaledBlueprintResearchCost,
  computeWorkshopSynergies,
  evaluateExpeditionForecast,
  formatShopClock,
  generateCustomerCommission,
  evaluateCommissionItemMatch,
  createDefaultGameState,
  hydrateGameState,
  migrateLegacySaveIfEmpty,
} from './gameHydration';

const GameStateContext = createContext<GameStateContextValue | null>(null);

export function GameStateProvider({ children }: { children: ReactNode }) {
  const [state, rawDispatch] = useReducer(gameReducer, undefined, createDefaultGameState);
  const immediateSaveRef = useRef(false);

  const dispatch = useCallback((action: GameAction) => {
    if (!NON_CRITICAL_SAVE_ACTIONS.has(action.type)) {
      immediateSaveRef.current = true;
    }
    rawDispatch(action);
  }, []);

  const persistence = useWorldPersistence(state, rawDispatch, immediateSaveRef);
  const { activeWorldId } = persistence;

  // Persistent real-time workshop clock (only ticks while inside an active world)
  useEffect(() => {
    if (!activeWorldId || state.timeSpeed === 0) return;
    const timer = window.setInterval(() => {
      dispatch({ type: 'TICK_TIME', deltaMinutes: state.timeSpeed });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeWorldId, state.timeSpeed, dispatch]);

  // Real-time furnace crafting & smelting job countdown
  const hasActiveCraftJobs = Boolean(
    state.activeForgeJob || state.activeSmeltJob || state.completedSmeltNotice
  );
  useEffect(() => {
    if (!activeWorldId || !hasActiveCraftJobs) return;
    const timer = window.setInterval(() => {
      dispatch({ type: 'TICK_CRAFT_JOBS', deltaSeconds: Math.max(1, state.timeSpeed) });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeWorldId, hasActiveCraftJobs, state.timeSpeed, dispatch]);

  const synergies = useMemo(
    () =>
      computeWorkshopSynergies(
        state.workshopStations,
        state.shopFurniture,
        state.shopExpansionLevel,
        state.gearVault
      ),
    [state.workshopStations, state.shopFurniture, state.shopExpansionLevel, state.gearVault]
  );

  const skillBonuses = useMemo(
    () => aggregateSkillBonuses(state.playerSkillRanks),
    [state.playerSkillRanks]
  );

  const skillTreeSpentSp = useMemo(
    () => getSkillSpentSp(state.playerSkillRanks),
    [state.playerSkillRanks]
  );

  const maxResearchQueueSlots = 1 + skillBonuses.researchQueueBonus;

  const activeMarketEventSpec = useMemo(
    () =>
      DYNAMIC_MARKET_EVENTS.find((e) => e.id === state.activeMarketEvent.eventId) ??
      DYNAMIC_MARKET_EVENTS[0],
    [state.activeMarketEvent.eventId]
  );

  const dailyResearchEffortPerDay = useMemo(
    () => computeResearchEffortPerDay(state, synergies),
    [state, synergies]
  );

  const dailyWageTotal = useMemo(() => {
    const raw = state.workers.reduce((sum, w) => sum + w.dailyWage, 0);
    return Math.round(raw * Math.max(0.5, 1 - skillBonuses.wageSavingsPct / 100));
  }, [state.workers, skillBonuses.wageSavingsPct]);

  const dailyHearthUpkeep = useMemo(() => computeHearthFuelCost(state), [state]);

  const guildTaxDiscountPct = useMemo(() => {
    const cartel = state.guildStandings['gilded_cartel'] ?? 0;
    const garrison = state.guildStandings['crown_garrison'] ?? 0;
    return Math.min(25, Math.floor((cartel + garrison) / 10));
  }, [state.guildStandings]);

  const value = useMemo<GameStateContextValue>(
    () => ({
      state,
      synergies,
      skillBonuses,
      skillTreeSpentSp,
      maxResearchQueueSlots,
      activeMarketEventSpec,
      dailyResearchEffortPerDay,
      dailyWageTotal,
      dailyHearthUpkeep,
      guildTaxDiscountPct,
      dispatch,
      ...buildGameContextActions({
        state,
        synergies,
        skillBonuses,
        maxResearchQueueSlots,
        dailyResearchEffortPerDay,
        dispatch,
      }),
      ...persistence,
    }),
    [
      state,
      synergies,
      skillBonuses,
      skillTreeSpentSp,
      maxResearchQueueSlots,
      activeMarketEventSpec,
      dailyResearchEffortPerDay,
      dailyWageTotal,
      dailyHearthUpkeep,
      guildTaxDiscountPct,
      dispatch,
      persistence,
    ]
  );

  return <GameStateContext.Provider value={value}>{children}</GameStateContext.Provider>;
}

export function useGameState(): GameStateContextValue {
  const ctx = useContext(GameStateContext);
  if (!ctx) {
    throw new Error('useGameState must be used inside GameStateProvider');
  }
  return ctx;
}
