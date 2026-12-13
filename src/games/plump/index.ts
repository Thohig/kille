import type { GameDef } from '../types';
import { t } from '../../i18n';
import { choosePlump } from './bot';
import { applyAction, createGame, currentPlayer, legalActions, MAX_PLAYERS, MIN_PLAYERS, viewFor, withDefaults } from './engine';
import type { Action, Rules, State, View } from './types';

export * from './types';
export { choosePlump, estimateTricks } from './bot';
export {
  applyAction,
  createGame,
  currentPlayer,
  DEFAULT_RULES,
  forbiddenBid,
  legalActions,
  legalBids,
  playableCards,
  PlumpError,
  roundSizes,
  scoreFor,
  sortHand,
  trickWinner,
  viewFor,
  withDefaults,
} from './engine';

export const plump: GameDef<State, Action, View, Rules> = {
  id: 'plump',
  name: 'Plump',
  description: t('Stickspel med vanlig kortlek – bjud på hur många stick du tar och få precis så många.'),
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  parked: true,
  withDefaults,
  create: (players, rules, seed) => createGame(players, rules, seed),
  apply: applyAction,
  legal: legalActions,
  view: viewFor,
  phase: (s) => s.phase,
  current: currentPlayer,
  bot: choosePlump,
};
