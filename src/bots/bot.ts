import { createDeck, sortKey, type Card } from '../engine/cards';
import type { PlayerView } from '../engine/types';
import { t } from '../i18n';

export type Personality = 'forsiktig' | 'slumpartad' | 'berakande';

export const PERSONALITIES: Record<Personality, { label: string; description: string }> = {
  forsiktig: { label: t('försiktig'), description: t('Byter bara när det tydligt lönar sig.') },
  slumpartad: { label: t('slumpartad'), description: t('Litar på magkänslan, ibland lite för mycket.') },
  berakande: { label: t('beräknande'), description: t('Räknar på sannolikheter och byter när oddsen talar för det.') },
};

export const PERSONALITY_KEYS = Object.keys(PERSONALITIES) as Personality[];

/** Kort som boten inte vet var de finns: hela leken minus eget och kända kort. */
export function unseenCards(view: PlayerView): Card[] {
  const seen = new Set<number>();
  if (view.yourCard) seen.add(view.yourCard.id);
  for (const c of Object.values(view.known)) seen.add(c.id);
  for (const c of Object.values(view.publicKnown)) seen.add(c.id);
  return createDeck(view.rules.deck).filter((c) => !seen.has(c.id));
}

/**
 * Sannolikheten att ett kort med rang `rank` inte är strikt lägst
 * när `opponents` motspelare har okända kort ur `pool`.
 */
function survival(rank: number, pool: Card[], opponents: number): number {
  if (pool.length === 0 || opponents === 0) return 1;
  const higher = pool.filter((c) => c.rank > rank).length / pool.length;
  return 1 - higher ** opponents;
}

/**
 * Förväntad förbättring av chansen att klara rundan om spelaren byter.
 * Positivt = byte lönar sig. Tar hänsyn till kända kort och husreglernas reaktioner.
 */
export function swapScore(view: PlayerView): number {
  const mine = view.yourCard;
  const target = view.swapTarget;
  if (!mine || !target) return -Infinity;

  const pool = unseenCards(view);
  const opponents = view.players.filter((p) => p.hasCard && !p.eliminated && p.id !== view.you).length;
  const base = survival(mine.rank, pool, opponents);

  const valueOf = (card: Card, viaDeck: boolean): number => {
    const reaction = viaDeck ? undefined : view.rules.swapReactions[sortKey(card)];
    switch (reaction) {
      case undefined:
        return survival(card.rank, pool, opponents) - base;
      case 'penalty':
      case 'undo':
        return -1; // ett säkert förlorat liv
      default:
        return 0; // vägrat, stopp eller förbi: kortet blir kvar
    }
  };

  if (target !== 'deck' && view.known[target]) return valueOf(view.known[target], false);
  if (pool.length === 0) return 0;
  if (target === 'deck') {
    const drawable = pool.filter((c) => !view.rules.dealerRedraw.includes(c.kind));
    if (drawable.length === 0) return 0;
    return drawable.reduce((sum, c) => sum + valueOf(c, true), 0) / drawable.length;
  }
  return pool.reduce((sum, c) => sum + valueOf(c, target === 'deck'), 0) / pool.length;
}

export function chooseAction(
  view: PlayerView,
  personality: Personality,
  random: () => number = Math.random,
): 'keep' | 'swap' {
  if (!view.legalActions.includes('swap')) return 'keep';
  const score = swapScore(view);
  switch (personality) {
    case 'berakande':
      return score > 0 ? 'swap' : 'keep';
    case 'forsiktig':
      return score > 0.1 ? 'swap' : 'keep';
    case 'slumpartad': {
      if (random() < 0.25) return random() < 0.5 ? 'swap' : 'keep';
      const p = 1 / (1 + Math.exp(-8 * score));
      return random() < p ? 'swap' : 'keep';
    }
  }
}
