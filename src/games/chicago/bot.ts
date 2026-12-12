import type { Personality } from '../../bots/bot';
import type { Card } from '../../engine/cards';
import { CATEGORY_ORDER, evaluate, suit, trickWinner } from './engine';
import type { ChicagoAction, ExchangeAction, NoChicagoAction, PlayAction, View } from './types';

type Choice = Omit<ExchangeAction, 'player'> | Omit<ChicagoAction, 'player'> | Omit<NoChicagoAction, 'player'> | Omit<PlayAction, 'player'>;

const byRank = (cards: Card[]) => [...cards].sort((a, b) => b.rank - a.rank);
const rankOf = (cat: string) => CATEGORY_ORDER.indexOf(cat as never);

/** Korten boten behåller: det som redan ger poäng, annars ett färg- eller stegdrag, annars det högsta kortet. */
export function cardsToKeep(hand: Card[], exchange: 1 | 2 | 3): Card[] {
  const value = evaluate(hand);
  if (rankOf(value.category) >= rankOf('straight')) return hand;
  const counts = new Map<number, Card[]>();
  for (const c of hand) counts.set(c.rank, [...(counts.get(c.rank) ?? []), c]);
  const grouped = [...counts.values()].filter((g) => g.length >= 2).flat();
  if (grouped.length) {
    // Med bara ett par i sista bytet: behåll också ett ess, det tar ofta sista sticket.
    const ace = hand.find((c) => c.rank === 14 && !grouped.includes(c));
    return exchange === 3 && grouped.length === 2 && ace ? [...grouped, ace] : grouped;
  }
  // Fyra i samma färg.
  for (const s of ['kl', 'ru', 'sp', 'hj']) {
    const same = hand.filter((c) => suit(c) === s);
    if (same.length === 4 && exchange < 3) return same;
  }
  // Fyra i följd.
  const sorted = byRank(hand);
  for (const skip of sorted) {
    const four = sorted.filter((c) => c !== skip);
    if (four[0].rank - four[3].rank === 3 && exchange < 3) return four;
  }
  return sorted.slice(0, 1);
}

function chooseExchange(view: View, personality: Personality, random: () => number): Choice {
  const max = (view.legalActions.find((a) => a.type === 'exchange') as { max: number } | undefined)?.max ?? 0;
  let keep = cardsToKeep(view.hand, view.exchange);
  if (personality === 'slumpartad' && random() < 0.3) keep = byRank(view.hand).slice(0, 1 + Math.floor(random() * 3));
  // Försiktig: byter aldrig bort ett ess eller en kung i sista bytet.
  if (personality === 'forsiktig' && view.exchange === 3) keep = [...new Set([...keep, ...view.hand.filter((c) => c.rank >= 13)])];
  let away = view.hand.filter((c) => !keep.includes(c));
  // Räcker inte korten: lägg bort de lägsta så många det går.
  if (away.length > max) away = [...away].sort((a, b) => a.rank - b.rank).slice(0, max);
  return { type: 'exchange', cards: away.map((c) => c.id).sort((a, b) => a - b) };
}

/** Ropar bara Chicago med en hand som nästan säkert tar alla stick. */
function wantsChicago(hand: Card[], personality: Personality): boolean {
  if (personality === 'forsiktig') return false;
  const aces = hand.filter((c) => c.rank === 14).length;
  if (aces >= 3 && hand.every((c) => c.rank >= 13)) return true;
  // Fem i samma färg från ess och nedåt utan luckor.
  const sorted = byRank(hand);
  return hand.every((c) => suit(c) === suit(hand[0])) && sorted[0].rank === 14 && sorted[4].rank >= 10;
}

function choosePlay(view: View, personality: Personality, random: () => number): Choice {
  const ids = new Set(view.legalActions.filter((a) => a.type === 'play').map((a) => (a as { card: number }).card));
  const legal = view.hand.filter((c) => ids.has(c.id));
  const pick = (c: Card): Choice => ({ type: 'play', card: c.id });
  if (legal.length === 1) return pick(legal[0]);
  if (personality === 'slumpartad' && random() < 0.25) return pick(legal[Math.floor(random() * legal.length)]);
  const high = byRank(legal);
  const low = [...high].reverse();
  const wins = (c: Card) => trickWinner([...view.trick, { player: view.you, card: c }]) === view.you;
  // Ropade jag Chicago, eller ropade någon annan: försök ta varje stick.
  if (view.chicagoBy) {
    const winners = high.filter(wins);
    if (view.trick.length === 0) return pick(high[0]);
    return pick(winners.length ? (view.chicagoBy === view.you ? winners[0] : winners[winners.length - 1]) : low[0]);
  }
  // Annars gäller sista sticket: spara det högsta kortet till dess och bli av med låga kort.
  if (view.trick.length === 0) return pick(low[0]);
  const follow = legal.filter((c) => view.ledSuit && suit(c) === view.ledSuit);
  return pick(follow.length ? [...follow].sort((a, b) => a.rank - b.rank)[0] : low[0]);
}

export function chooseChicago(view: View, personality: Personality, random: () => number = Math.random): Choice {
  if (view.stage === 'exchange') return chooseExchange(view, personality, random);
  if (view.stage === 'chicago') return { type: wantsChicago(view.hand, personality) ? 'chicago' : 'noChicago' };
  return choosePlay(view, personality, random);
}
