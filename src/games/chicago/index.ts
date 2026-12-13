import type { GameDef } from '../types';
import { t } from '../../i18n';
import { chooseChicago } from './bot';
import { applyAction, createGame, currentPlayer, legalActions, MAX_PLAYERS, MIN_PLAYERS, viewFor, withDefaults } from './engine';
import type { Action, Rules, State, View } from './types';

export * from './types';
export { chooseChicago, cardsToKeep } from './bot';
export {
  applyAction,
  available,
  bestHand,
  CATEGORY_ORDER,
  ChicagoError,
  compareHands,
  createGame,
  currentPlayer,
  DEFAULT_RULES,
  evaluate,
  HAND_POINTS,
  isLocked,
  legalActions,
  maxExchange,
  playableCards,
  sortHand,
  trickWinner,
  viewFor,
  withDefaults,
} from './engine';

export const chicago: GameDef<State, Action, View, Rules> = {
  id: 'chicago',
  name: 'Chicago',
  description: t('Poker och stick – byt kort för poänghänder och ta sista sticket. Först till 52.'),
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
  bot: chooseChicago,
};
