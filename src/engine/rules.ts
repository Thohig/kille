import type { CardKind } from './cards';

/**
 * Vad som händer när någon begär byte med en spelare som håller kortet.
 * Kortet visas alltid öppet för alla när en reaktion utlöses.
 *
 * - refuse:  bytet vägras, den som frågade behåller sitt kort.
 * - stop:    rundan avbryts direkt och går till visning ("Gök – stopp").
 * - skip:    "förbi" – frågaren byter i stället med nästa spelare efter.
 * - penalty: bytet vägras och frågaren förlorar ett liv direkt ("Husar – hugg").
 */
export type SwapReaction = 'refuse' | 'stop' | 'skip' | 'penalty';

export type TieRule =
  /** Alla som delar lägsta kortet förlorar ett liv. */
  | 'allLose'
  /** Vid delat lägsta kort förlorar ingen. */
  | 'noneLose';

export interface Rules {
  startingLives: number;
  swapReactions: Partial<Record<CardKind, SwapReaction>>;
  tieRule: TieRule;
  /**
   * true: utslagna spelare får fortfarande ett kort som grannen kan byta med
   * (de spelar inga turer och förlorar inga liv).
   * false: utslagna hoppas över helt.
   */
  swapWithEliminated: boolean;
}

// ─────────────────────────────────────────────────────────────────────
// BEKRÄFTA: Standardvärdena nedan är förslag och ska stämmas av mot era
// husregler innan de låses. Alla går att ändra i lobbyn.
// ─────────────────────────────────────────────────────────────────────
export const DEFAULT_RULES: Rules = {
  startingLives: 3,
  swapReactions: {
    kille: 'refuse', // BEKRÄFTA
    gok: 'stop', // BEKRÄFTA
  },
  tieRule: 'allLose', // BEKRÄFTA
  swapWithEliminated: false, // BEKRÄFTA
};

export function withDefaults(partial?: Partial<Rules>): Rules {
  return {
    ...DEFAULT_RULES,
    ...partial,
    swapReactions: { ...(partial?.swapReactions ?? DEFAULT_RULES.swapReactions) },
  };
}
