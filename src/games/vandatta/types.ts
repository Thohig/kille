import type { Card, Suit } from '../../engine/cards';
import type { PlayerId } from '../../engine/types';
import type { BaseView, Phase } from '../types';

export interface Rules {
  /** Kort per spelare (färre om leken inte räcker). */
  handSize: number; // standard 7
  /** Hur många kort man får dra på sin tur innan man måste passa. */
  maxDraws: number; // standard 3
  /** Partiet slutar när någon har så många straffpoäng. */
  endScore: number; // standard 100
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  /** Straffpoäng: lägst vinner. */
  score: number;
}

export interface RoundResult {
  /** Den som blev av med alla kort, eller null om given låste sig. */
  finisher: PlayerId | null;
  /** Straffpoäng den här given. */
  added: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
  /** Korten som var kvar på hand. */
  hands: Record<PlayerId, Card[]>;
}

export interface RoundState {
  number: number;
  dealer: PlayerId;
  hands: Record<PlayerId, Card[]>;
  stock: Card[];
  /** Kasthögen, översta kortet sist. */
  discard: Card[];
  /** Färgen som gäller: det översta kortets, eller den som valdes till en åtta. */
  suit: Suit;
  turn: PlayerId | null;
  /** Kort som den som har turen har dragit. */
  drawn: number;
  /** Pass i rad utan att någon har spelat eller dragit. */
  passes: number;
  result: RoundResult | null;
}

export type GameEvent =
  | { type: 'roundStarted'; round: number; dealer: PlayerId; top: Card }
  | { type: 'played'; player: PlayerId; card: Card; suit: Suit | null }
  | { type: 'drew'; player: PlayerId }
  | { type: 'passed'; player: PlayerId }
  | { type: 'reshuffled' }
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
  card: number;
  /** Bara för en åtta: färgen som ska gälla. */
  suit?: Suit;
}
export interface DrawAction {
  type: 'draw';
  player: PlayerId;
}
export interface PassAction {
  type: 'pass';
  player: PlayerId;
}

export type Action = PlayAction | DrawAction | PassAction;
export type HostAction = { type: 'nextRound' };

export interface PlayerInfo {
  id: PlayerId;
  name: string;
  score: number;
  cardCount: number;
  isDealer: boolean;
}

export interface View extends BaseView {
  dealer: PlayerId;
  roundNumber: number;
  players: PlayerInfo[];
  hand: Card[];
  top: Card;
  suit: Suit;
  stockCount: number;
  drawn: number;
  legalActions: (Omit<PlayAction, 'player'> | Omit<DrawAction, 'player'> | Omit<PassAction, 'player'>)[];
  result: RoundResult | null;
  rules: Rules;
  log: GameEvent[];
}
