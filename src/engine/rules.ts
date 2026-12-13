import type { CardKind, DeckId, SortKey } from './cards';

/**
 * Vad som händer när någon begär byte med en spelare som håller kortet.
 * Kortet visas alltid öppet för alla när en reaktion utlöses.
 *
 * - refuse:  bytet vägras, den som frågade behåller sitt kort.
 * - stop:    rundan avbryts direkt och går till visning ("Gök – stopp").
 * - skip:    "förbi" – frågaren byter i stället med nästa spelare efter.
 * - penalty: bytet vägras och frågaren förlorar ett liv direkt ("Husar – hugg").
 * - undo:    frågaren förlorar ett liv och alla byten i rundan går tillbaka ("Katt – mjau").
 */
export type SwapReaction = 'refuse' | 'stop' | 'skip' | 'penalty' | 'undo';

export type TieRule =
  /** Alla som delar lägsta kortet förlorar ett liv. */
  | 'allLose'
  /** Vid delat lägsta kort förlorar ingen. */
  | 'noneLose';

export interface Rules {
  /** Vilken kortlek som används. */
  deck: DeckId;
  startingLives: number;
  /** Reaktion vid byte per sort (i den vanliga leken per valör, t.ex. `kung`). */
  swapReactions: Partial<Record<SortKey, SwapReaction>>;
  tieRule: TieRule;
  /**
   * true: utslagna spelare får fortfarande ett kort som grannen kan byta med
   * (de spelar inga turer och förlorar inga liv).
   * false: utslagna hoppas över helt.
   */
  swapWithEliminated: boolean;
  /**
   * Narren (Gnav): om lägsta kortet är detta förlorar både den som har det
   * och den/de som har näst lägsta kortet.
   */
  foolKind: CardKind | null;
  /** Kort som måste visas direkt när de delas ut (Gnav: Narren knackar i bordet). */
  revealOnDeal: CardKind[];
  /** Kort som given drar om när han byter med leken (Gnav: Hest och Hus). */
  dealerRedraw: CardKind[];
}

// Husreglernas standardvärden (bekräftade 2026-12-11). Alla går att ändra i lobbyn.
export const DEFAULT_RULES: Rules = {
  deck: 'kille',
  startingLives: 3,
  swapReactions: {
    kille: 'refuse',
    gok: 'stop',
  },
  tieRule: 'allLose',
  swapWithEliminated: false,
  foolKind: null,
  revealOnDeal: [],
  dealerRedraw: [],
};

// Gnav enligt Wikipedia och Pagat (se README). Standardvärdena är bekräftade 2026-12-11.
// - Katten: alla byten fram till dess går tillbaka (Pagat; Wikipedia: alla får tillbaka sitt första kort – samma sak här).
// - Dragonen: frågaren förlorar ett liv och behåller sitt kort.
// - Ett liv motsvarar en pollett.
export const GNAV_RULES: Rules = {
  deck: 'gnav',
  startingLives: 3,
  swapReactions: {
    gjok: 'stop',
    dragon: 'penalty',
    katt: 'undo',
    hest: 'skip',
    hus: 'skip',
  },
  tieRule: 'allLose',
  swapWithEliminated: false,
  foolKind: 'narr',
  revealOnDeal: ['narr'],
  dealerRedraw: ['hest', 'hus'],
};

// Esskille (Chase the Ace): vanlig kortlek, ess lägst och kung högst. Kungen visas och vägrar
// bytet, som Kille i killeleken. Övrigt som i Enkortskille. Inte bekräftade av ägaren än.
export const ESS_RULES: Rules = {
  ...DEFAULT_RULES,
  deck: 'french',
  swapReactions: { kung: 'refuse' },
};

const BASE_FOR: Record<DeckId, Rules> = { kille: DEFAULT_RULES, gnav: GNAV_RULES, french: ESS_RULES };

export function withDefaults(partial?: Partial<Rules>, base: Rules = DEFAULT_RULES): Rules {
  const deckBase = partial?.deck && partial.deck !== base.deck ? BASE_FOR[partial.deck] ?? base : base;
  return {
    ...deckBase,
    ...partial,
    swapReactions: { ...(partial?.swapReactions ?? deckBase.swapReactions) },
    revealOnDeal: [...(partial?.revealOnDeal ?? deckBase.revealOnDeal)],
    dealerRedraw: [...(partial?.dealerRedraw ?? deckBase.dealerRedraw)],
  };
}
