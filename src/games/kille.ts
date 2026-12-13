import { chooseAction } from '../bots/bot';
import { applyAction, createGame, currentPlayer, legalActions, viewFor } from '../engine/game';
import { DEFAULT_RULES, ESS_RULES, withDefaults, type Rules } from '../engine/rules';
import type { GameState, PlayerAction, PlayerView } from '../engine/types';
import { t } from '../i18n';
import type { GameDef } from './types';

type KilleDef = GameDef<GameState, PlayerAction, PlayerView, Rules>;

function def(base: Rules, meta: Pick<KilleDef, 'id' | 'name' | 'description'>): KilleDef {
  return {
    ...meta,
    minPlayers: 2,
    maxPlayers: 10,
    withDefaults: (partial) => withDefaults({ ...partial, deck: base.deck }, base),
    create: (players, rules, seed) => createGame(players, { ...rules, deck: base.deck }, seed),
    apply: applyAction,
    legal: legalActions,
    view: viewFor,
    phase: (s) => s.phase,
    current: currentPlayer,
    bot: (view, personality, random) => ({ type: chooseAction(view, personality, random) }),
  };
}

export const enkortskille = def(DEFAULT_RULES, {
  id: 'enkortskille',
  name: 'Enkortskille',
  description: t('Ett kort var. Behåll eller byt – lägst kort förlorar ett liv.'),
});

/** Esskille (Chase the Ace): Enkortskille med vanlig kortlek, ess lägst och kung högst. */
export const esskille = def(ESS_RULES, {
  id: 'esskille',
  name: t('Esskille'),
  description: t('Enkortskille med vanlig kortlek. Ess är lägst, och kungen vägrar byte.'),
});
