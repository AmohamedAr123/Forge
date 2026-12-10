import type { GameAction, GameState } from './gameStateTypes';
import { handleCraftAction } from './reducers/craftReducer';
import { handleEconomyAction } from './reducers/economyReducer';
import { handleExpeditionAction } from './reducers/expeditionReducer';
import { handleShopAction } from './reducers/shopReducer';

export function gameReducer(state: GameState, action: GameAction): GameState {
  return (
    handleEconomyAction(state, action) ??
    handleCraftAction(state, action) ??
    handleExpeditionAction(state, action) ??
    handleShopAction(state, action) ??
    state
  );
}
