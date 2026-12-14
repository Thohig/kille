import { createFrenchDeck, type Card, type Suit } from '../../engine/cards';
import type { PlayerId } from '../../engine/types';
import { cardPoints, isTwoOfClubs, MOON, suit, trickWinner } from './engine';
import type { TrickPlay, View } from './types';

// Monte Carlo för Hjärter (idé från yyjhao/html5-hearts, egen kod): slumpa fram de dolda
// händerna så att de stämmer med det boten vet, spela ut resten av given för varje kort
// boten kan lägga, och välj kortet som i snitt ger lägst poäng. Under utspelningen spelar
// alla med den vanliga bottens regler (policy).

export type Policy = (view: View) => number;

/** Hur många utspelningar ett drag får kosta, totalt över alla kort. */
const BUDGET = 240;
const MIN_SAMPLES = 12;
/**
 * Längsta tänketid per drag; därefter räcker de utspelningar som hunnits (minst fyra givar).
 * Testerna stänger av gränsen, så att resultatet inte beror på hur upptagen datorn är.
 */
export const LIMITS = { maxMs: 80 };

interface Sim {
  order: PlayerId[];
  hands: Map<PlayerId, Card[]>;
  trick: TrickPlay[];
  played: Card[];
  voids: Map<PlayerId, Set<Suit>>;
  points: Map<PlayerId, number>;
  heartsBroken: boolean;
  trickNumber: number;
  turn: PlayerId;
}

function legal(sim: Sim, player: PlayerId): Card[] {
  const hand = sim.hands.get(player)!;
  if (sim.trick.length === 0) {
    if (sim.trickNumber === 1) {
      const two = hand.filter(isTwoOfClubs);
      if (two.length) return two;
    }
    if (sim.heartsBroken) return hand;
    const nonHearts = hand.filter((c) => suit(c) !== 'hj');
    return nonHearts.length ? nonHearts : hand;
  }
  const led = suit(sim.trick[0].card);
  const follow = hand.filter((c) => suit(c) === led);
  if (follow.length) return follow;
  if (sim.trickNumber === 1) {
    const safe = hand.filter((c) => cardPoints(c) === 0);
    if (safe.length) return safe;
  }
  return hand;
}

function play(sim: Sim, player: PlayerId, card: Card): void {
  const hand = sim.hands.get(player)!;
  hand.splice(hand.findIndex((c) => c.id === card.id), 1);
  if (sim.trick.length > 0 && suit(card) !== suit(sim.trick[0].card)) sim.voids.get(player)!.add(suit(sim.trick[0].card));
  if (suit(card) === 'hj') sim.heartsBroken = true;
  sim.trick.push({ player, card });
  sim.played.push(card);
  if (sim.trick.length < sim.order.length) {
    sim.turn = sim.order[(sim.order.indexOf(player) + 1) % sim.order.length];
    return;
  }
  const winner = trickWinner(sim.trick);
  sim.points.set(winner, sim.points.get(winner)! + sim.trick.reduce((n, p) => n + cardPoints(p.card), 0));
  sim.trick = [];
  sim.trickNumber++;
  sim.turn = winner;
}

/** En vy av den påhittade given, så att den vanliga boten kan välja kort åt varje spelare. */
function viewOf(sim: Sim, player: PlayerId, base: View): View {
  const ok = legal(sim, player);
  return {
    ...base,
    you: player,
    stage: 'play',
    hand: sim.hands.get(player)!,
    trick: sim.trick,
    played: sim.played,
    trickNumber: sim.trickNumber,
    heartsBroken: sim.heartsBroken,
    ledSuit: sim.trick.length ? suit(sim.trick[0].card) : null,
    voids: Object.fromEntries([...sim.voids].map(([id, s]) => [id, [...s]])),
    players: base.players.map((p) => ({ ...p, roundPoints: sim.points.get(p.id)!, cardCount: sim.hands.get(p.id)!.length })),
    legalActions: ok.map((c) => ({ type: 'play' as const, card: c.id })),
  };
}

/** Spela klart given; returnerar poängen varje spelare får läggas till (med "ta hem allt"). */
function rollout(sim: Sim, base: View, policy: Policy): Map<PlayerId, number> {
  while (sim.hands.get(sim.turn)!.length > 0) {
    const player = sim.turn;
    const ok = legal(sim, player);
    let card = ok[0];
    if (ok.length > 1) {
      const id = policy(viewOf(sim, player, base));
      card = ok.find((c) => c.id === id) ?? ok[0];
    }
    play(sim, player, card);
  }
  const shooter = [...sim.points].find(([, p]) => p === MOON)?.[0];
  if (!shooter) return sim.points;
  return new Map(sim.order.map((id) => [id, id === shooter ? 0 : MOON]));
}

/**
 * Fördelar korten som boten inte ser på motspelarna: rätt antal var, ingen får en färg
 * den visat sig sakna, och korten boten gav bort ligger hos mottagaren tills de spelas.
 * Returnerar null om det inte gick (då görs ett nytt försök).
 */
function deal(view: View, random: () => number): Map<PlayerId, Card[]> | null {
  const seen = new Set<number>([...view.hand, ...view.played, ...view.trick.map((p) => p.card)].map((c) => c.id));
  const hands = new Map<PlayerId, Card[]>();
  const room = new Map<PlayerId, number>();
  for (const p of view.players) {
    if (p.id === view.you) continue;
    hands.set(p.id, []);
    room.set(p.id, p.cardCount);
  }
  if (view.passTo && view.yourPass) {
    for (const c of view.yourPass) {
      if (seen.has(c.id)) continue;
      hands.get(view.passTo)!.push(c);
      room.set(view.passTo, room.get(view.passTo)! - 1);
      seen.add(c.id);
    }
  }
  const unseen = createFrenchDeck().filter((c) => !seen.has(c.id));
  // De mest begränsade korten (färger som många saknar) först.
  const voidOf = (id: PlayerId) => new Set(view.voids?.[id] ?? []);
  const voids = new Map([...hands.keys()].map((id) => [id, voidOf(id)]));
  for (let i = unseen.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [unseen[i], unseen[j]] = [unseen[j], unseen[i]];
  }
  const takers = (c: Card) => [...hands.keys()].filter((id) => room.get(id)! > 0 && !voids.get(id)!.has(suit(c)));
  const freedom = new Map(unseen.map((c) => [c.id, takers(c).length]));
  unseen.sort((a, b) => freedom.get(a.id)! - freedom.get(b.id)!);
  for (const c of unseen) {
    const ok = takers(c);
    if (!ok.length) return null;
    const id = ok[Math.floor(random() * ok.length)];
    hands.get(id)!.push(c);
    room.set(id, room.get(id)! - 1);
  }
  return hands;
}

function simFrom(view: View, others: Map<PlayerId, Card[]>): Sim {
  const order = view.players.map((p) => p.id);
  const hands = new Map<PlayerId, Card[]>(order.map((id) => [id, id === view.you ? [...view.hand] : [...others.get(id)!]]));
  return {
    order,
    hands,
    trick: view.trick.map((p) => ({ ...p })),
    played: [...view.played],
    voids: new Map(order.map((id) => [id, new Set(view.voids?.[id] ?? [])])),
    points: new Map(view.players.map((p) => [p.id, p.roundPoints])),
    heartsBroken: view.heartsBroken,
    trickNumber: view.trickNumber,
    turn: view.you,
  };
}

/**
 * Väljer kort med Monte Carlo. `policy` är den vanliga boten, som används både som
 * utspelningsregel och för att bryta lika. Returnerar kortets id.
 */
export function chooseMonteCarlo(view: View, policy: Policy, random: () => number): number {
  const ids = new Set(view.legalActions.filter((a) => a.type === 'play').map((a) => (a as { card: number }).card));
  const candidates = view.hand.filter((c) => ids.has(c.id));
  const fallback = policy(view);
  if (candidates.length <= 1) return candidates[0]?.id ?? fallback;

  const samples = Math.max(MIN_SAMPLES, Math.floor(BUDGET / candidates.length));
  const total = new Map<number, number>(candidates.map((c) => [c.id, 0]));
  let done = 0;
  const start = Date.now();
  for (let i = 0; i < samples; i++) {
    if (done >= 4 && Date.now() - start > LIMITS.maxMs) break;
    let others: Map<PlayerId, Card[]> | null = null;
    for (let tries = 0; tries < 20 && !others; tries++) others = deal(view, random);
    if (!others) continue;
    // Samma påhittade giv för alla kort, så att skillnaden beror på kortet och inte på slumpen.
    for (const c of candidates) {
      const sim = simFrom(view, others);
      play(sim, view.you, sim.hands.get(view.you)!.find((h) => h.id === c.id)!);
      const result = rollout(sim, view, policy);
      total.set(c.id, total.get(c.id)! + result.get(view.you)!);
    }
    done++;
  }
  if (!done) return fallback;
  // Lägst snittpoäng vinner; den vanliga botens val vinner om det är lika (inom en halv poäng).
  let best = fallback;
  let bestScore = (total.get(fallback) ?? Infinity) / done;
  for (const [id, sum] of total) {
    const score = sum / done;
    if (score < bestScore - 0.5) {
      best = id;
      bestScore = score;
    }
  }
  return best;
}
