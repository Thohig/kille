import { createDeck, rankOf, type Card, type CardKind } from './cards';
import { createGame } from './game';
import type { Rules } from './rules';
import type { GameState, PlayerId } from './types';

export const P4 = [
  { id: 'a', name: 'Anna' },
  { id: 'b', name: 'Bo' },
  { id: 'c', name: 'Cia' },
  { id: 'd', name: 'Dan' },
];

/**
 * Skapar ett parti med bestämd giv: given och varje spelares kort.
 * `deckTop` lägger ett visst kort överst i leken.
 */
export function rigged(opts: {
  players?: typeof P4;
  dealer: PlayerId;
  hands: Record<PlayerId, CardKind>;
  deckTop?: CardKind;
  rules?: Partial<Rules>;
  lives?: Record<PlayerId, number>;
}): GameState {
  const s = createGame(opts.players ?? P4, opts.rules, 1);
  const pool = createDeck(s.rules.deck);
  const take = (kind: CardKind): Card => {
    const i = pool.findIndex((c) => c.rank === rankOf(s.rules.deck, kind));
    if (i < 0) throw new Error(`Slut på ${kind}`);
    return pool.splice(i, 1)[0];
  };
  for (const p of s.players) {
    if (opts.lives?.[p.id] !== undefined) p.lives = opts.lives[p.id];
  }
  const hands: Record<PlayerId, Card | null> = {};
  for (const p of s.players) {
    const kind = opts.hands[p.id];
    hands[p.id] = kind ? take(kind) : null;
  }
  const top = opts.deckTop ? [take(opts.deckTop)] : [];
  const n = s.players.length;
  const dealerSeat = s.players.findIndex((p) => p.id === opts.dealer);
  const order: PlayerId[] = [];
  for (let k = 1; k <= n; k++) {
    const p = s.players[(dealerSeat + k) % n];
    if (p.lives > 0) order.push(p.id);
  }
  const knowledge: GameState['round']['knowledge'] = { '*': {} };
  for (const p of s.players) knowledge[p.id] = {};
  s.round = {
    ...s.round,
    dealer: opts.dealer,
    hands,
    deck: [...top, ...pool],
    order,
    turnIndex: 0,
    swaps: [],
    knowledge,
  };
  return s;
}
