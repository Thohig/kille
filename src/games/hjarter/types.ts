import type { Card, Suit } from '../../engine/cards';
import type { PlayerId } from '../../engine/types';
import type { BaseView, Phase } from '../types';

export interface Rules {
  /** Partiet slutar när någon når så här många poäng. */
  endScore: number; // standard 100
  /** Om man ger tre kort före varje giv (vänster, höger, mitt emot, ingen). */
  passing: boolean; // standard true
}

export type PassDirection = 'left' | 'right' | 'across' | 'none';

export interface PlayerState {
  id: PlayerId;
  name: string;
  /** Totalpoäng i partiet (lägst vinner). */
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
  /** Poängen i sticket (hjärter 1, spader dam 13). */
  points: number;
}

export interface RoundResult {
  /** Poäng varje spelare tog den här given (innan "ta hem allt"). */
  taken: Record<PlayerId, number>;
  /** Poäng som lades till totalen den här given. */
  added: Record<PlayerId, number>;
  /** Den som tog alla 26 poäng, annars null. */
  moonShooter: PlayerId | null;
  scores: Record<PlayerId, number>;
}

export interface RoundState {
  number: number;
  dealer: PlayerId;
  passDirection: PassDirection;
  /** 'pass' medan korten ges, sedan 'play'. */
  stage: 'pass' | 'play';
  hands: Record<PlayerId, Card[]>;
  /** Korten varje spelare har valt att ge (dolda för andra). */
  passing: Record<PlayerId, Card[] | null>;
  /** Korten varje spelare fick (syns bara för mottagaren). */
  received: Record<PlayerId, Card[]>;
  trickNumber: number;
  trick: TrickPlay[];
  leader: PlayerId;
  turn: PlayerId | null;
  tricksWon: Record<PlayerId, number>;
  points: Record<PlayerId, number>;
  heartsBroken: boolean;
  lastTrick: CompletedTrick | null;
  played: Card[];
  /** Färger varje spelare visat sig sakna (inte bekänt). Allmänt känt. */
  voids?: Record<PlayerId, Suit[]>;
  result: RoundResult | null;
}

export type GameEvent =
  | { type: 'roundStarted'; round: number; dealer: PlayerId; passDirection: PassDirection }
  | { type: 'cardsPassed'; passDirection: PassDirection }
  | { type: 'played'; player: PlayerId; card: Card }
  | { type: 'heartsBroken'; player: PlayerId }
  | { type: 'trickWon'; player: PlayerId; trickNumber: number; points: number }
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
}
export interface PassAction {
  type: 'pass';
  player: PlayerId;
  /** Tre kort-id, i stigande ordning. */
  cards: number[];
}

export type Action = PlayAction | PassAction;
export type HostAction = { type: 'nextRound' };

export interface PlayerInfo {
  id: PlayerId;
  name: string;
  score: number;
  /** Poäng tagna hittills den här given. */
  roundPoints: number;
  isDealer: boolean;
  cardCount: number;
  tricksWon: number;
  /** Har gett sina tre kort (bara under 'pass'). */
  hasPassed: boolean;
  out: false;
}

export interface View extends BaseView {
  dealer: PlayerId;
  roundNumber: number;
  stage: 'pass' | 'play';
  passDirection: PassDirection;
  /** Vem du ger dina kort till (null om ingen byter den här given). */
  passTo: PlayerId | null;
  /** Kort du har valt att ge (bara dina egna). */
  yourPass: Card[] | null;
  /** Kort du fick vid bytet den här given. */
  received: Card[];
  players: PlayerInfo[];
  hand: Card[];
  trick: TrickPlay[];
  lastTrick: CompletedTrick | null;
  trickNumber: number;
  tricksTotal: number;
  heartsBroken: boolean;
  /** Färgen som spelats ut i sticket som pågår. */
  ledSuit: Suit | null;
  played: Card[];
  /** Färger varje spelare visat sig sakna den här given (alla ser när någon inte bekänner). */
  voids: Record<PlayerId, Suit[]>;
  /**
   * Under 'pass' innehåller den { type: 'pass', cards: [] } som tecken på att du
   * ska välja tre kort; vilka tre som helst ur handen är tillåtna.
   */
  legalActions: (Omit<PlayAction, 'player'> | Omit<PassAction, 'player'>)[];
  result: RoundResult | null;
  rules: Rules;
  log: GameEvent[];
}
