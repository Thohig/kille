import type { Personality } from '../../bots/bot';
import { createDeck, type Card } from '../../engine/cards';
import type { Action, View } from './types';

type Choice = Omit<Action, 'player'>;

/** Kort som boten inte har sett: hela leken minus egen hand och spelade kort. */
export function unseenCards(view: View): Card[] {
  const seen = new Set<number>();
  for (const c of view.hand) seen.add(c.id);
  for (const c of view.played) seen.add(c.id);
  for (const p of view.trick) seen.add(p.card.id);
  return createDeck('kille').filter((c) => !seen.has(c.id));
}

/**
 * Ungefärlig risk att ett kort med rang `rank` blir högst (eller delat högst)
 * i sista sticket när `opponents` motspelare var för sig behåller ett okänt kort ur `pool`.
 */
export function finalRisk(rank: number, pool: Card[], opponents: number): number {
  if (opponents === 0) return 0;
  if (pool.length === 0) return 1;
  const notHigher = pool.filter((c) => c.rank <= rank).length / pool.length;
  return notHigher ** opponents;
}

function cardOf(view: View, id: number): Card {
  return view.hand.find((c) => c.id === id)!;
}

/** Spela högsta tillåtna kortet: gör sig av med styrka, spara låga kort till slutet. */
function highestLegal(view: View): Choice {
  let best = view.legalActions[0];
  for (const a of view.legalActions) {
    if (cardOf(view, a.card).rank > cardOf(view, best.card).rank) best = a;
  }
  return { type: 'play', card: best.card };
}

/**
 * Beräknande: väljer det drag som minimerar risken att kortet som blir kvar
 * till sista sticket (lägsta kortet i handen) är högst, utifrån vilka kort
 * som redan spelats. Vid lika risk spelas det högsta kortet.
 */
function calculated(view: View): Choice {
  const pool = unseenCards(view);
  const opponents = view.players.filter((p) => !p.out && p.id !== view.you).length;
  let best: { action: Choice; risk: number; rank: number } | null = null;
  for (const a of view.legalActions) {
    const card = cardOf(view, a.card);
    const rest = view.hand.filter((c) => c.id !== card.id);
    const keep = rest.length > 0 ? Math.min(...rest.map((c) => c.rank)) : card.rank;
    const risk = finalRisk(keep, pool, opponents);
    if (
      !best ||
      risk < best.risk - 1e-9 ||
      (Math.abs(risk - best.risk) <= 1e-9 && card.rank > best.rank)
    ) {
      best = { action: { type: 'play', card: a.card }, risk, rank: card.rank };
    }
  }
  return best!.action;
}

export function chooseKryp(
  view: View,
  personality: Personality,
  random: () => number = Math.random,
): Choice {
  if (view.legalActions.length === 0) throw new Error('Inga tillåtna drag.');
  if (view.legalActions.length === 1) return { ...view.legalActions[0] };
  switch (personality) {
    case 'forsiktig':
      return highestLegal(view);
    case 'berakande':
      return calculated(view);
    case 'slumpartad': {
      if (random() < 0.3) {
        const a = view.legalActions[Math.floor(random() * view.legalActions.length)];
        return { type: 'play', card: a.card };
      }
      return highestLegal(view);
    }
  }
}
