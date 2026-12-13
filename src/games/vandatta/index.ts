import type { GameDef } from '../types';
import { t } from '../../i18n';
import { chooseVandatta } from './bot';
import { applyAction, createGame, currentPlayer, legalActions, MAX_PLAYERS, MIN_PLAYERS, viewFor, withDefaults } from './engine';
import type { Action, Rules, State, View } from './types';

export * from './types';
export { chooseVandatta } from './bot';
export {
  applyAction,
  canDrawAny,
  cardPenalty,
  createGame,
  currentPlayer,
  DEFAULT_RULES,
  fits,
  handPenalty,
  handSizeFor,
  isEight,
  legalActions,
  sortHand,
  suit,
  topCard,
  VandattaError,
  viewFor,
  withDefaults,
} from './engine';

export const vandatta: GameDef<State, Action, View, Rules> = {
  id: 'vandatta',
  name: t('Vändåtta'),
  description: t('Lägg samma färg eller valör – åttan byter färg. Bli först av med korten.'),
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
  bot: chooseVandatta,
};
