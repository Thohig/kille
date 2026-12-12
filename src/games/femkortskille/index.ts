import type { GameDef } from '../types';
import { t } from '../../i18n';
import { chooseFemkort } from './bot';
import { applyAction, createGame, currentPlayer, legalActions, phaseOf, viewFor, withDefaults } from './engine';
import type { Action, Rules, State, View } from './types';

export const femkortskille: GameDef<State, Action, View, Rules> = {
  id: 'femkortskille',
  name: 'Femkortskille',
  description: t('Knacka och spela om potten – den som tar sista sticket vinner.'),
  minPlayers: 3,
  maxPlayers: 8,
  withDefaults,
  create: (players, rules, seed) => createGame(players, rules, seed),
  apply: applyAction,
  legal: legalActions,
  view: viewFor,
  phase: phaseOf,
  current: currentPlayer,
  bot: (view, personality, random) => chooseFemkort(view, personality, random) as Omit<Action, 'player'>,
};

export * from './types';
export * from './engine';
export { chooseFemkort, handStrength } from './bot';
