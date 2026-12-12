import type { GameDef } from '../types';
import { t } from '../../i18n';
import { chooseKryp } from './bot';
import { applyAction, createGame, currentPlayer, legalActions, viewFor, withDefaults } from './engine';
import type { Action, Rules, State, View } from './types';

export * from './types';
export { chooseKryp } from './bot';
export {
  applyAction,
  createGame,
  currentPlayer,
  DEFAULT_RULES,
  KrypkilleError,
  legalActions,
  trickWinner,
  viewFor,
  withDefaults,
} from './engine';

export const krypkille: GameDef<State, Action, View, Rules> = {
  id: 'krypkille',
  name: 'Krypkille',
  description: t('Stick för stick – den som har högst kort i sista sticket åker ut.'),
  minPlayers: 3,
  maxPlayers: 7,
  withDefaults,
  create: (players, rules, seed) => createGame(players, rules, seed),
  apply: applyAction,
  legal: legalActions,
  view: viewFor,
  phase: (s) => s.phase,
  current: currentPlayer,
  bot: chooseKryp,
};
