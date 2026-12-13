import type { GameDef } from '../types';
import { t } from '../../i18n';
import { chooseHjarter } from './bot';
import { applyAction, createGame, currentPlayer, legalActions, viewFor, withDefaults } from './engine';
import type { Action, Rules, State, View } from './types';

export * from './types';
export { chooseHjarter } from './bot';
export {
  applyAction,
  cardPoints,
  createGame,
  currentPlayer,
  DEFAULT_RULES,
  HjarterError,
  legalActions,
  passTarget,
  playableCards,
  sortHand,
  trickWinner,
  viewFor,
  withDefaults,
} from './engine';

export const hjarter: GameDef<State, Action, View, Rules> = {
  id: 'hjarter',
  name: t('Hjärter'),
  description: t('Stickspel med vanlig kortlek – undvik hjärter och spader dam.'),
  minPlayers: 4,
  maxPlayers: 4,
  parked: true,
  withDefaults,
  create: (players, rules, seed) => createGame(players, rules, seed),
  apply: applyAction,
  legal: legalActions,
  view: viewFor,
  phase: (s) => s.phase,
  current: currentPlayer,
  bot: chooseHjarter,
};
