import type { Personality } from '../../bots/bot';
import type { Card, Suit } from '../../engine/cards';
import { suit, trickWinner } from './engine';
import type { BidAction, PlayAction, View } from './types';

type Choice = Omit<PlayAction, 'player'> | Omit<BidAction, 'player'>;

const high = (cards: Card[]) => [...cards].sort((a, b) => b.rank - a.rank)[0];
const low = (cards: Card[]) => [...cards].sort((a, b) => a.rank - b.rank)[0];

/** Ungefär hur många stick handen tar. */
export function estimateTricks(hand: Card[], players: number, trump: Suit | null): number {
  const bySuit = new Map<Suit, number>();
  for (const c of hand) bySuit.set(suit(c), (bySuit.get(suit(c)) ?? 0) + 1);
  // Med många spelare och få kort blir även höga kort osäkra.
  const crowd = players >= 5 ? 0.85 : 1;
  let n = 0;
  for (const c of hand) {
    const len = bySuit.get(suit(c))!;
    const isTrump = trump !== null && suit(c) === trump;
    if (c.rank === 14) n += isTrump ? 1 : 0.85;
    else if (c.rank === 13) n += isTrump ? 0.8 : len >= 2 ? 0.55 : 0.3;
    else if (c.rank === 12) n += isTrump ? 0.55 : len >= 3 ? 0.3 : 0.1;
    else if (isTrump) n += c.rank >= 9 ? 0.4 : 0.25;
  }
  // Renons med trumf på handen ger stick i den färgen.
  if (trump) {
    const trumps = bySuit.get(trump) ?? 0;
    const voids = (['kl', 'ru', 'sp', 'hj'] as Suit[]).filter((s) => s !== trump && !bySuit.has(s)).length;
    n += Math.min(voids, Math.max(0, trumps - 1)) * 0.5;
  }
  return n * crowd;
}

function chooseBid(view: View, personality: Personality, random: () => number): Choice {
  const bids = view.legalActions.filter((a) => a.type === 'bid').map((a) => (a as { bid: number }).bid);
  let want = estimateTricks(view.hand, view.players.length, view.trump);
  if (personality === 'slumpartad') want += (random() - 0.5) * 1.5;
  if (personality === 'forsiktig') want -= 0.2;
  const target = Math.max(0, Math.round(want));
  // Närmast det önskade budet; vid lika avstånd det lägre.
  const bid = [...bids].sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b)[0];
  return { type: 'bid', bid };
}

function choosePlay(view: View, personality: Personality, random: () => number): Choice {
  const ids = new Set(view.legalActions.filter((a) => a.type === 'play').map((a) => (a as { card: number }).card));
  const legal = view.hand.filter((c) => ids.has(c.id));
  const pick = (c: Card): Choice => ({ type: 'play', card: c.id });
  if (legal.length === 1) return pick(legal[0]);
  if (personality === 'slumpartad' && random() < 0.25) return pick(legal[Math.floor(random() * legal.length)]);

  const me = view.players.find((p) => p.id === view.you)!;
  const need = (me.bid ?? 0) - me.tricksWon;
  const trick = view.trick;
  const trump = view.trump;
  const wins = (c: Card) => trickWinner([...trick, { player: view.you, card: c }], trump) === view.you;
  // Kort som sällan tar stick sparas helst till sist när man vill få stick.
  const strength = (c: Card) => c.rank + (trump && suit(c) === trump ? 20 : 0);

  if (trick.length === 0) {
    if (need > 0) return pick([...legal].sort((a, b) => strength(b) - strength(a))[0]);
    return pick([...legal].sort((a, b) => strength(a) - strength(b))[0]);
  }

  const winners = legal.filter(wins);
  const losers = legal.filter((c) => !wins(c));
  const last = trick.length === view.players.length - 1;
  if (need > 0) {
    if (winners.length) {
      // Sist i sticket räcker det lägsta som vinner. Annars det högsta för att hålla.
      const sorted = [...winners].sort((a, b) => strength(a) - strength(b));
      return pick(last ? sorted[0] : sorted[sorted.length - 1]);
    }
    return pick([...legal].sort((a, b) => strength(a) - strength(b))[0]);
  }
  // Vill inte ha fler stick: lägg det högsta som ändå förlorar, annars det högsta.
  if (losers.length) return pick([...losers].sort((a, b) => strength(b) - strength(a))[0]);
  return pick(high(legal) ?? low(legal));
}

export function choosePlump(view: View, personality: Personality, random: () => number = Math.random): Choice {
  if (view.stage === 'bid') return chooseBid(view, personality, random);
  return choosePlay(view, personality, random);
}
