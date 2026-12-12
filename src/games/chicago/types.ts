import type { Card, Suit } from '../../engine/cards';
import type { PlayerId } from '../../engine/types';
import type { BaseView, Phase } from '../types';

export interface Rules {
  /** Partiet slutar när någon når så många poäng. */
  targetScore: number; // standard 52
  /** Får man ropa Chicago före stickspelet? */
  chicago: boolean; // standard true
  /** Den som har 46 poäng eller mer får inte byta kort. */
  lockAt46: boolean; // standard true
}

/** Pokerhänder från lägst till högst. */
export type HandCategory = 'high' | 'pair' | 'twoPair' | 'trips' | 'straight' | 'flush' | 'fullHouse' | 'quads' | 'straightFlush' | 'royal';

export interface PlayerState {
  id: PlayerId;
  name: string;
  score: number;
}

export interface TrickPlay {
  player: PlayerId;
  card: Card;
}

export interface CompletedTrick {
  plays: TrickPlay[];
  winner: PlayerId;
  trickNumber: number;
}

/** Poäng som delades ut under given. */
export type Scoring =
  /** Pokerpoäng efter ett byte (1 eller 2) eller efter stickspelet (3). Ingen får poäng vid lika. */
  | { kind: 'poker'; after: 1 | 2 | 3; player: PlayerId | null; hand: HandCategory; points: number }
  | { kind: 'lastTrick'; player: PlayerId; points: number }
  | { kind: 'chicago'; player: PlayerId; points: number };

export interface RoundResult {
  scorings: Scoring[];
  scores: Record<PlayerId, number>;
  /** Korten var och en spelade, som visas efter stickspelet. Tomt om partiet tog slut tidigare. */
  hands: Record<PlayerId, Card[]>;
}

export interface RoundState {
  number: number;
  dealer: PlayerId;
  stage: 'exchange' | 'chicago' | 'play';
  /** Vilket byte som pågår (1–3). */
  exchange: 1 | 2 | 3;
  hands: Record<PlayerId, Card[]>;
  stock: Card[];
  discards: Card[];
  /** Hur många kort var och en bytte i pågående byte, null innan hen har bytt. */
  exchanged: Record<PlayerId, number | null>;
  turn: PlayerId | null;
  chicagoBy: PlayerId | null;
  /** Handen var och en hade när stickspelet började. */
  playHands: Record<PlayerId, Card[]>;
  trickNumber: number;
  trick: TrickPlay[];
  leader: PlayerId;
  tricksWon: Record<PlayerId, number>;
  lastTrick: CompletedTrick | null;
  scorings: Scoring[];
  result: RoundResult | null;
}

export type GameEvent =
  | { type: 'roundStarted'; round: number; dealer: PlayerId }
  | { type: 'exchanged'; player: PlayerId; count: number }
  | { type: 'locked'; player: PlayerId }
  | { type: 'scored'; scoring: Scoring }
  | { type: 'chicago'; player: PlayerId }
  | { type: 'played'; player: PlayerId; card: Card }
  | { type: 'trickWon'; player: PlayerId; trickNumber: number }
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

export interface ExchangeAction {
  type: 'exchange';
  player: PlayerId;
  /** Id för korten som läggs bort, i stigande ordning. Tom = behåll alla. */
  cards: number[];
}
export interface ChicagoAction {
  type: 'chicago';
  player: PlayerId;
}
export interface NoChicagoAction {
  type: 'noChicago';
  player: PlayerId;
}
export interface PlayAction {
  type: 'play';
  player: PlayerId;
  card: number;
}

export type Action = ExchangeAction | ChicagoAction | NoChicagoAction | PlayAction;
export type HostAction = { type: 'nextRound' };

export interface PlayerInfo {
  id: PlayerId;
  name: string;
  score: number;
  cardCount: number;
  isDealer: boolean;
  tricksWon: number;
  exchanged: number | null;
  /** Får inte byta (46 poäng eller mer). */
  locked: boolean;
}

/** I vyn: byte anges som ett enda drag med hur många kort man högst får lägga bort. */
export type ViewAction =
  | { type: 'exchange'; max: number }
  | Omit<ChicagoAction, 'player'>
  | Omit<NoChicagoAction, 'player'>
  | Omit<PlayAction, 'player'>;

export interface View extends BaseView {
  dealer: PlayerId;
  roundNumber: number;
  stage: 'exchange' | 'chicago' | 'play';
  exchange: 1 | 2 | 3;
  players: PlayerInfo[];
  hand: Card[];
  /** Din pokerhand just nu. */
  handCategory: HandCategory | null;
  chicagoBy: PlayerId | null;
  trick: TrickPlay[];
  lastTrick: CompletedTrick | null;
  trickNumber: number;
  ledSuit: Suit | null;
  scorings: Scoring[];
  legalActions: ViewAction[];
  result: RoundResult | null;
  rules: Rules;
  log: GameEvent[];
}
