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
 * Motspelarnas kort: de kända som ligger kvar till visningen, och hur många som är okända.
 * Bara den som redan har spelat behåller säkert sitt kort. Den som spelar efter boten kan byta
 * bort det, så ett känt kort där räknas som okänt. Narren (Gnav) skyddar ingen, eftersom också den
 * med näst lägsta kortet förlorar, så den räknas inte alls.
 */
function opponentCards(view: PlayerView): { fixed: Card[]; unknown: number } {
  const n = view.players.length;
  const dealer = view.players.findIndex((p) => p.isDealer);
  const turn = (i: number) => (i - dealer - 1 + n) % n;
  const mine = turn(view.players.findIndex((p) => p.id === view.you));
  const fixed: Card[] = [];
  let unknown = 0;
  view.players.forEach((p, i) => {
    if (!p.hasCard || p.eliminated || p.id === view.you) return;
    const card = view.known[p.id] ?? view.publicKnown[p.id];
    if (!card || turn(i) > mine) unknown++;
    else if (card.kind !== view.rules.foolKind) fixed.push(card);
  });
  return { fixed, unknown };
}

/**
 * Sannolikheten att ett kort med rang `rank` klarar rundan när motspelarna har korten `fixed` och
 * `unknown` okända kort ur `pool`. Ett känt lägre kort gör det säkert.
 */
function survival(rank: number, pool: Card[], { fixed, unknown }: { fixed: Card[]; unknown: number }, tieIsSafe: boolean): number {
  if (fixed.some((c) => c.rank < rank || (tieIsSafe && c.rank === rank))) return 1;
  if (fixed.length > 0 && unknown === 0) return 0;
  if (pool.length === 0 || unknown === 0) return 1;
  const higher = pool.filter((c) => c.rank > rank).length / pool.length;
  return 1 - higher ** unknown;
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
  const opponents = opponentCards(view);
  const tieIsSafe = view.rules.tieRule === 'noneLose';
  const base = survival(mine.rank, pool, opponents, tieIsSafe);

  const valueOf = (card: Card, viaDeck: boolean): number => {
    const reaction = viaDeck ? undefined : view.rules.swapReactions[sortKey(card)];
    switch (reaction) {
      case undefined:
        return survival(card.rank, pool, opponents, tieIsSafe) - base;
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
