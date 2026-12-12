import type { Personality } from '../../bots/bot';
import type { Card, Suit } from '../../engine/cards';
import { cardPenalty, isEight, suit } from './engine';
import type { DrawAction, PassAction, PlayAction, View } from './types';

type Choice = Omit<PlayAction, 'player'> | Omit<DrawAction, 'player'> | Omit<PassAction, 'player'>;

/** Färgen boten har flest kort i (åttor räknas inte). */
function bestSuit(hand: Card[], without: number): Suit {
  const count = new Map<Suit, number>();
  for (const c of hand) if (c.id !== without && !isEight(c)) count.set(suit(c), (count.get(suit(c)) ?? 0) + 1);
  let best: Suit = 'hj';
  let n = -1;
  for (const [s, k] of count) if (k > n) [best, n] = [s, k];
  return best;
}

/**
 * Lägger helst ett vanligt kort: det som ger mest straffpoäng och lämnar flest kort i samma
 * färg. Åttan sparas tills inget annat går, eller tills handen nästan är slut. Drar bara när
 * inget kort passar.
 */
export function chooseVandatta(view: View, personality: Personality, random: () => number = Math.random): Choice {
  const plays = view.legalActions.filter((a): a is Omit<PlayAction, 'player'> => a.type === 'play');
  const fallback: Choice = view.legalActions.some((a) => a.type === 'draw') ? { type: 'draw' } : { type: 'pass' };
  if (plays.length === 0) return fallback;
  const hand = view.hand;
  const byId = new Map(hand.map((c) => [c.id, c]));
  const plain = [...new Set(plays.map((a) => a.card))].map((id) => byId.get(id)!).filter((c) => c && !isEight(c));
  const eights = [...new Set(plays.map((a) => a.card))].map((id) => byId.get(id)!).filter((c) => c && isEight(c));

  if (personality === 'slumpartad' && random() < 0.3) {
    const a = plays[Math.floor(random() * plays.length)];
    return a.suit ? { type: 'play', card: a.card, suit: bestSuit(hand, a.card) } : { type: 'play', card: a.card };
  }

  // Någon har bara ett kort kvar: den beräknande byter färg med en åtta för att stoppa hen.
  const danger = view.players.some((p) => p.id !== view.you && p.cardCount === 1);
  const useEight = eights.length > 0 && (plain.length === 0 || hand.length <= 2 || (personality === 'berakande' && danger && plain.every((c) => suit(c) === view.suit)));
  if (useEight) {
    const e = eights[0];
    return { type: 'play', card: e.id, suit: bestSuit(hand, e.id) };
  }
  const inSuit = (s: Suit) => hand.filter((c) => suit(c) === s && !isEight(c)).length;
  const score = (c: Card) => cardPenalty(c) + inSuit(suit(c)) * (personality === 'forsiktig' ? 1 : 3);
  const best = [...plain].sort((a, b) => score(b) - score(a))[0];
  return { type: 'play', card: best.id };
}
