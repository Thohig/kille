import { t } from '../../i18n';
import type { GameDef } from '../types';
import { chooseMahjong } from './bot';
import { applyAction, createGame, currentPlayer, legalActions, PLAYERS, timeoutAction, turnLimit, viewFor, withDefaults } from './engine';
import type { Action, Rules, State, View } from './types';

export * from './types';
export { chooseMahjong } from './bot';
export { applyAction, CALL_MS, createGame, currentPlayer, DEFAULT_RULES, legalActions, MahjongError, viewFor, withDefaults } from './engine';

export const mahjong: GameDef<State, Action, View, Rules> = {
  id: 'mahjong',
  name: t('Mahjong'),
  description: t('Klassiska brickor för fyra. Bilda fyra kombinationer och ett par.'),
  minPlayers: PLAYERS,
  maxPlayers: PLAYERS,
  // Parkerat tills bordet i UI:t är klart, så att ett halvfärdigt spel aldrig syns.
  parked: true,
  withDefaults,
  create: (players, rules, seed) => createGame(players, rules, seed),
  apply: applyAction,
  legal: legalActions,
  view: viewFor,
  phase: (s) => s.phase,
  current: currentPlayer,
  bot: chooseMahjong,
  turnLimit,
  timeoutAction,
};
