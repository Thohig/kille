import type { Card } from './cards';
import type { Rules, SwapReaction } from './rules';

export type PlayerId = string;

/** Nyckel för "allmänt känt" i kunskapstabellen. */
export const PUBLIC = '*';

export interface PlayerSetup {
  id: PlayerId;
  name: string;
}

export interface PlayerState extends PlayerSetup {
  lives: number;
}

export interface RoundResult {
  /** Alla kort som visades. */
  cards: Record<PlayerId, Card>;
  /** Spelare som förlorade ett liv i visningen. */
  losers: PlayerId[];
  /** Spelare som åkte ut i den här rundan (även via straff). */
  eliminated: PlayerId[];
  /** true om alla skulle ha åkt ut och rundan därför inte räknades. */
  voided: boolean;
}

export interface RoundState {
  number: number;
  dealer: PlayerId;
  /** Spelare som har ett kort den här rundan (null = inget kort). */
  hands: Record<PlayerId, Card | null>;
  deck: Card[];
  discard: Card[];
  /** Turordning: från vänster om given, given sist. */
  order: PlayerId[];
  turnIndex: number;
  /** Spelare som åkt ut under rundan innan visningen (via straff). */
  eliminatedDuringRound: PlayerId[];
  /** Byten mellan spelare i rundan, i ordning (för Kattens "byt tillbaka"). */
  swaps: [PlayerId, PlayerId][];
  /**
   * Vad varje spelare (och PUBLIC) vet om andras nuvarande kort.
   * knowledge[betraktare][ägare] = kort.
   */
  knowledge: Record<string, Record<PlayerId, Card>>;
  result: RoundResult | null;
}

export type Phase = 'playing' | 'roundOver' | 'gameOver';

export type GameEvent =
  | { type: 'roundStarted'; round: number; dealer: PlayerId }
  | { type: 'kept'; player: PlayerId }
  | { type: 'swapped'; player: PlayerId; target: PlayerId }
  | { type: 'swappedWithDeck'; player: PlayerId }
  | { type: 'dealerRedrew'; player: PlayerId; card: Card }
  | { type: 'revealedOnDeal'; player: PlayerId; card: Card }
  | { type: 'swapsUndone'; count: number }
  | { type: 'reaction'; player: PlayerId; target: PlayerId; reaction: SwapReaction; card: Card }
  | { type: 'lifeLost'; player: PlayerId; reason: 'showdown' | 'penalty' }
  | { type: 'eliminated'; player: PlayerId }
  | { type: 'showdown'; result: RoundResult }
  | { type: 'gameOver'; winner: PlayerId | null };

export interface GameState {
  players: PlayerState[];
  rules: Rules;
  seed: number;
  rng: number;
  phase: Phase;
  round: RoundState;
  winner: PlayerId | null;
  /** Publika händelser (innehåller aldrig dolda kort). */
  log: GameEvent[];
}

export type PlayerAction =
  | { type: 'keep'; player: PlayerId }
  | { type: 'swap'; player: PlayerId };

/** Styrs av värden, inte av en spelare. */
export type SystemAction = { type: 'nextRound' };

export type Action = PlayerAction | SystemAction;

export interface PlayerSummary {
  id: PlayerId;
  name: string;
  lives: number;
  eliminated: boolean;
  isDealer: boolean;
  hasCard: boolean;
}

export interface PlayerView {
  you: PlayerId;
  phase: Phase;
  roundNumber: number;
  dealer: PlayerId;
  currentPlayer: PlayerId | null;
  players: PlayerSummary[];
  yourCard: Card | null;
  /** Andras kort du känner till (via byten eller öppna reaktioner). */
  known: Record<PlayerId, Card>;
  /** Kort som alla känner till. */
  publicKnown: Record<PlayerId, Card>;
  /** Vem du byter med om du väljer byte: en spelare, 'deck' eller null. */
  swapTarget: PlayerId | 'deck' | null;
  legalActions: PlayerAction['type'][];
  deckCount: number;
  /** Resultatet av senaste visningen, när rundan är över. */
  result: RoundResult | null;
  winner: PlayerId | null;
  rules: Rules;
  log: GameEvent[];
}
