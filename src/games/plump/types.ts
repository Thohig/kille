import type { Card, Suit } from '../../engine/cards';
import type { PlayerId } from '../../engine/types';
import type { BaseView, Phase } from '../types';

export interface Rules {
  /** Kort per spelare i första given (högst så många som räcker åt alla). */
  startCards: number; // standard 10
  /** 'ner': från startCards ner till 1. 'nerUpp': ner till 1 och upp igen. */
  order: 'ner' | 'nerUpp'; // standard 'ner'
  /** Får budet inte gå jämnt ut? Då får den som bjuder sist inte göra summan lika med antalet stick. */
  noEvenBids: boolean; // standard true
  /** Vänds ett kort efter utdelningen som bestämmer trumf? */
  trump: boolean; // standard false
}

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

export interface RoundResult {
  bids: Record<PlayerId, number>;
  tricks: Record<PlayerId, number>;
  /** Poäng den här given: 10 + bud för den som fick precis sitt bud (5 för noll), annars 0. */
  added: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
}

export interface RoundState {
  number: number;
  /** Kort per spelare den här given. */
  cards: number;
  dealer: PlayerId;
  stage: 'bid' | 'play';
  hands: Record<PlayerId, Card[]>;
  bids: Record<PlayerId, number | null>;
  /** Det vända kortet och dess färg, om man spelar med trumf och det fanns kort kvar. */
  trumpCard: Card | null;
  trump: Suit | null;
  trickNumber: number;
  trick: TrickPlay[];
  leader: PlayerId;
  turn: PlayerId | null;
  tricksWon: Record<PlayerId, number>;
  lastTrick: CompletedTrick | null;
  played: Card[];
  result: RoundResult | null;
}

export type GameEvent =
  | { type: 'roundStarted'; round: number; dealer: PlayerId; cards: number; trump: Suit | null }
  | { type: 'bid'; player: PlayerId; bid: number }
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

export interface BidAction {
  type: 'bid';
  player: PlayerId;
  bid: number;
}
export interface PlayAction {
  type: 'play';
  player: PlayerId;
  card: number;
}

export type Action = BidAction | PlayAction;
export type HostAction = { type: 'nextRound' };

export interface PlayerInfo {
  id: PlayerId;
  name: string;
  score: number;
  /** Budet den här given, null innan spelaren har bjudit. */
  bid: number | null;
  isDealer: boolean;
  cardCount: number;
  tricksWon: number;
  out: false;
}

export interface View extends BaseView {
  dealer: PlayerId;
  roundNumber: number;
  roundsTotal: number;
  stage: 'bid' | 'play';
  players: PlayerInfo[];
  hand: Card[];
  trumpCard: Card | null;
  trump: Suit | null;
  trick: TrickPlay[];
  lastTrick: CompletedTrick | null;
  trickNumber: number;
  tricksTotal: number;
  ledSuit: Suit | null;
  played: Card[];
  /** Budet du inte får lägga (för att det inte ska gå jämnt ut), annars null. */
  forbiddenBid: number | null;
  legalActions: (Omit<BidAction, 'player'> | Omit<PlayAction, 'player'>)[];
  result: RoundResult | null;
  rules: Rules;
  log: GameEvent[];
}
