import type { Personality } from '../../bots/bot';
import type { Card, Suit } from '../../engine/cards';
import { cardPoints, isQueenOfSpades, suit, trickWinner } from './engine';
import type { PassAction, PlayAction, View } from './types';

type Choice = Omit<PlayAction, 'player'> | Omit<PassAction, 'player'>;

const count = (cards: Card[], s: Suit) => cards.filter((c) => suit(c) === s).length;
const high = (cards: Card[]) => [...cards].sort((a, b) => b.rank - a.rank)[0];
const low = (cards: Card[]) => [...cards].sort((a, b) => a.rank - b.rank)[0];

/** Hur gärna boten blir av med kortet vid bytet (högre = hellre). */
function passDanger(c: Card, hand: Card[]): number {
  const s = suit(c);
  const spades = count(hand, 'sp');
  if (isQueenOfSpades(c)) return spades >= 5 ? 20 : 100; // många spader skyddar damen
  if (s === 'sp' && c.rank >= 13) return hand.some(isQueenOfSpades) || spades >= 5 ? 15 : 80;
  let d = c.rank * 3;
  if (s === 'hj') d += 8;
  // Korta färger: att bli renons gör det lätt att kasta poäng senare.
  if (s !== 'sp' && count(hand, s) <= 3) d += 12;
  return d;
}

function choosePass(view: View, personality: Personality, random: () => number): Choice {
  const hand = view.hand;
  let ranked = [...hand].sort((a, b) => passDanger(b, hand) - passDanger(a, hand));
  if (personality === 'slumpartad' && random() < 0.5) ranked = [...hand].sort(() => random() - 0.5);
  const cards = ranked.slice(0, 3).map((c) => c.id).sort((a, b) => a - b);
  return { type: 'pass', cards };
}

/** Kan spader dam fortfarande komma? (Den har inte spelats och ligger inte i handen.) */
function queenOut(view: View): boolean {
  return ![...view.played, ...view.trick.map((p) => p.card), ...view.hand].some(isQueenOfSpades);
}

function choosePlay(view: View, personality: Personality, random: () => number): Choice {
  const ids = new Set(view.legalActions.filter((a) => a.type === 'play').map((a) => (a as { card: number }).card));
  const legal = view.hand.filter((c) => ids.has(c.id));
  const pick = (c: Card): Choice => ({ type: 'play', card: c.id });
  if (legal.length === 1) return pick(legal[0]);
  if (personality === 'slumpartad' && random() < 0.3) return pick(legal[Math.floor(random() * legal.length)]);

  const trick = view.trick;
  const qOut = queenOut(view);

  // Spela ut: lägsta kortet i den färg där boten har minst att förlora.
  if (trick.length === 0) {
    const safe = legal.filter((c) => !(suit(c) === 'sp' && c.rank >= 12 && qOut) && !isQueenOfSpades(c));
    const pool = safe.length ? safe : legal;
    // Försiktig/beräknande: spader lågt för att jaga ut damen när man själv inte har den.
    const lowSpade = pool.filter((c) => suit(c) === 'sp' && c.rank < 12);
    if (personality !== 'slumpartad' && qOut && lowSpade.length) return pick(low(lowSpade));
    const nonHeart = pool.filter((c) => suit(c) !== 'hj');
    return pick(low(nonHeart.length ? nonHeart : pool));
  }

  const led = suit(trick[0].card);
  const following = legal.every((c) => suit(c) === led);
  const winning = trick.find((p) => p.player === trickWinner(trick))!.card;
  const last = trick.length === view.players.length - 1;
  const pointsNow = trick.reduce((n, p) => n + cardPoints(p.card), 0);

  if (following) {
    const under = legal.filter((c) => c.rank < winning.rank);
    // Sist och inga poäng i sticket: ta det med högsta kortet (aldrig damen).
    if (last && pointsNow === 0) {
      const noQ = legal.filter((c) => !isQueenOfSpades(c));
      return pick(high(noQ.length ? noQ : legal));
    }
    // Ducka: högsta kortet som ändå går under.
    if (under.length) return pick(high(under));
    // Tvungen att ta sticket: lägg det högsta, men inte damen om det går att undvika.
    const noQ = legal.filter((c) => !isQueenOfSpades(c));
    return pick(high(noQ.length ? noQ : legal));
  }

  // Renons: kasta det farligaste.
  const queen = legal.find(isQueenOfSpades);
  if (queen) return pick(queen);
  const bigSpade = legal.filter((c) => suit(c) === 'sp' && c.rank >= 13 && qOut);
  if (bigSpade.length) return pick(high(bigSpade));
  const hearts = legal.filter((c) => suit(c) === 'hj');
  if (hearts.length) return pick(high(hearts));
  return pick(high(legal));
}

export function chooseHjarter(view: View, personality: Personality, random: () => number = Math.random): Choice {
  if (view.stage === 'pass' && view.legalActions.some((a) => a.type === 'pass')) return choosePass(view, personality, random);
  return choosePlay(view, personality, random);
}
