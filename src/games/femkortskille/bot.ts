import type { Personality } from '../../bots/bot';
import type { Card } from '../../engine/cards';
import { TRICKS } from './engine';
import type { LegalAction, View } from './types';

const KILLE = 20;

/**
 * Handstyrka 0–1. Det sista sticket avgör, så det bästa kortet väger tyngst;
 * det näst bästa hjälper att ta förhand inför slutet.
 */
export function handStrength(hand: readonly Card[]): number {
  if (hand.length === 0) return 0;
  const ranks = hand.map((c) => c.rank).sort((a, b) => b - a);
  const best = ranks[0] / KILLE;
  const second = (ranks[1] ?? 0) / KILLE;
  const bonus = ranks[0] === KILLE ? 0.1 : 0;
  return Math.min(1, 0.8 * best + 0.2 * second + bonus);
}

function pickDecision(view: View, personality: Personality, random: () => number): LegalAction {
  const types = view.legalActions.map((a) => a.type);
  const can = (t: LegalAction['type']) => types.includes(t);

  // Om alla andra redan har passat vinner en knack potten direkt.
  const others = view.players.filter((p) => p.id !== view.you && p.cardCount > 0);
  if (can('knock') && others.every((p) => p.decision === 'pass')) return { type: 'knock' };

  let strength = handStrength(view.hand);
  let threshold: number;
  switch (personality) {
    case 'berakande':
      threshold = 0.78;
      break;
    case 'forsiktig':
      threshold = 0.86;
      break;
    case 'slumpartad':
      threshold = 0.74;
      strength += (random() - 0.5) * 0.25;
      break;
  }
  // Fler motståndare = svårare att ta sista sticket.
  const opponents = others.filter((p) => p.decision !== 'pass').length;
  threshold += Math.max(0, opponents - 2) * 0.01;

  if (strength >= threshold && can('knock')) return { type: 'knock' };
  if (can('check') && strength >= threshold - 0.25) return { type: 'check' };
  return { type: 'pass' };
}

function pickCard(view: View, personality: Personality, random: () => number): LegalAction {
  const legal = view.legalActions.filter((a): a is { type: 'play'; card: number } => a.type === 'play');
  const cards = legal
    .map((a) => view.hand.find((c) => c.id === a.card)!)
    .sort((a, b) => a.rank - b.rank || a.id - b.id); // lägst först
  const lowest = cards[0];
  const highest = cards[cards.length - 1];

  if (personality === 'slumpartad' && random() < 0.1) {
    return { type: 'play', card: cards[Math.floor(random() * cards.length)].id };
  }
  const last = view.trickNumber >= TRICKS;
  if (last) return { type: 'play', card: highest.id };

  if (view.trick.length === 0) {
    // Inför näst sista sticket: led högt med näst bästa kortet för att ta förhand.
    const handHigh = view.hand.slice().sort((a, b) => b.rank - a.rank);
    if (view.trickNumber === TRICKS - 1 && handHigh.length >= 2) {
      return { type: 'play', card: handHigh[1].id };
    }
    return { type: 'play', card: lowest.id };
  }

  // Följer: de tillåtna korten är antingen alla som går över (då tas det
  // billigaste och det bästa sparas) eller hela handen (då kastas det lägsta).
  return { type: 'play', card: lowest.id };
}

export function chooseFemkort(
  view: View,
  personality: Personality,
  random: () => number = Math.random,
): LegalAction {
  if (view.legalActions.length === 0) throw new Error('Inga tillåtna drag.');
  const choice =
    view.stage === 'tricks' ? pickCard(view, personality, random) : pickDecision(view, personality, random);
  // Säkerhetsnät: returnera alltid ett tillåtet drag.
  const ok = view.legalActions.some(
    (a) => a.type === choice.type && (a.type !== 'play' || (choice.type === 'play' && a.card === choice.card)),
  );
  return ok ? choice : view.legalActions[0];
}
