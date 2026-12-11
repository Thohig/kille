import type { Card } from '../../engine/cards';
import type { PlayerId } from '../../engine/types';
import type { BaseView, Phase } from '../types';

export interface Rules {
  /** Antal liv vid start. 1 = ut vid första förlusten. */
  startingLives: number; // BEKRÄFTA: standard 1
  /** Om sant måste den som kan gå över (lägga lika högt eller högre) göra det. */
  mustHead: boolean; // BEKRÄFTA: standard false
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  lives: number;
}

export interface TrickPlay {
  player: PlayerId;
  card: Card;
}

export interface CompletedTrick {
  plays: TrickPlay[];
  /** Vinnaren av sticket. null i sista sticket (där lika kort räknas som lika). */
  winner: PlayerId | null;
  trickNumber: number;
}

export interface RoundResult {
  /** Korten i sista sticket (öppna). */
  finalTrick: TrickPlay[];
  /** Spelare som lade högsta kortet i sista sticket och förlorade ett liv. */
  losers: PlayerId[];
  /** Spelare som åkte ut den här given. */
  eliminated: PlayerId[];
  /** true om alla kvarvarande skulle ha åkt ut och given därför inte räknades. */
  voided: boolean;
  /** De som hade högsta kortet i sista sticket (även om given ogiltigförklarades). */
  highest: PlayerId[];
}

export interface RoundState {
  number: number;
  dealer: PlayerId;
  hands: Record<PlayerId, Card[]>;
  /** Kort som lagts åt sidan, dolda för alla och visas aldrig. */
  setAside: Card[];
  tricksTotal: number;
  /** 1-baserat nummer på sticket som pågår (eller sista om given är slut). */
  trickNumber: number;
  trick: TrickPlay[];
  leader: PlayerId;
  turn: PlayerId | null;
  tricksWon: Record<PlayerId, number>;
  lastTrick: CompletedTrick | null;
  /** Alla kort som spelats den här given (öppna). */
  played: Card[];
  result: RoundResult | null;
}

export type GameEvent =
  | { type: 'roundStarted'; round: number; dealer: PlayerId; cardsEach: number }
  | { type: 'played'; player: PlayerId; card: Card; headed: boolean }
  | { type: 'trickWon'; player: PlayerId; trickNumber: number }
  | { type: 'lifeLost'; player: PlayerId }
  | { type: 'eliminated'; player: PlayerId }
  | { type: 'roundOver'; result: RoundResult }
  | { type: 'gameOver'; winner: PlayerId | null };

export interface State {
  players: PlayerState[];
  rules: Rules;
  seed: number;
  rng: number;
  phase: Phase;
  round: RoundState;
  winner: PlayerId | null;
  log: GameEvent[];
}

export interface PlayAction {
  type: 'play';
  player: PlayerId;
  /** Kortets id. */
  card: number;
}

export type Action = PlayAction;
export type HostAction = { type: 'nextRound' };

export interface PlayerInfo {
  id: PlayerId;
  name: string;
  lives: number;
  out: boolean;
  isDealer: boolean;
  cardCount: number;
  tricksWon: number;
}

export interface View extends BaseView {
  dealer: PlayerId;
  roundNumber: number;
  players: PlayerInfo[];
  hand: Card[];
  trick: TrickPlay[];
  lastTrick: CompletedTrick | null;
  trickNumber: number;
  tricksTotal: number;
  isFinalTrick: boolean;
  /** Kort som spelats hittills den här given (öppna). */
  played: Card[];
  legalActions: Omit<Action, 'player'>[];
  result: RoundResult | null;
  rules: Rules;
  log: GameEvent[];
}
