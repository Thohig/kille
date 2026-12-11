import type { Card } from '../../engine/cards';
import type { PlayerSetup } from '../../engine/types';
import type { BaseView, Phase } from '../types';

export type PlayerId = string;
export type { PlayerSetup };

export interface Rules {
  /** Marker per spelare från start. */
  startingChips: number;
  /** Insats per spelare och giv. */
  ante: number;
  /** BEKRÄFTA: om ingen knackar blir given ogiltig och potten står kvar till nästa giv. */
  noKnockers: 'potStays';
  /** BEKRÄFTA: om bara en spelare knackar vinner den potten direkt, utan stickspel. */
  singleKnocker: 'winsPot';
  /** BEKRÄFTA: varje förlorande knackare betalar lika mycket som potten innehöll (högst sina marker). */
  loserPays: 'potAmount';
  /** BEKRÄFTA: förlorarnas betalning går till vinnaren eller till nästa pott. */
  loserPaymentsTo: 'winner' | 'nextPot';
}

export type Decision = 'knock' | 'pass' | 'check';
export type Stage = 'decide' | 'tricks' | 'done';

export interface PlayerState extends PlayerSetup {
  chips: number;
  out: boolean;
}

export interface TrickCard {
  player: PlayerId;
  card: Card;
}

export interface CompletedTrick {
  number: number;
  cards: TrickCard[];
  winner: PlayerId;
}

export interface DealResult {
  /** void = ingen knackade, single = en knackare, tricks = stickspel. */
  kind: 'void' | 'single' | 'tricks';
  knockers: PlayerId[];
  winner: PlayerId | null;
  /** Potten som vanns (0 vid ogiltig giv). */
  potWon: number;
  payments: { player: PlayerId; amount: number }[];
  /** Potten som står kvar till nästa giv. */
  potAfter: number;
  eliminated: PlayerId[];
}

export interface RoundState {
  number: number;
  dealer: PlayerId;
  eldest: PlayerId;
  stage: Stage;
  /** Spelare i given, från förhand till given (given sist). */
  order: PlayerId[];
  decisions: Record<PlayerId, Decision | null>;
  /** Vems tur i beslutsfasen: index i `decideQueue`. */
  decideQueue: PlayerId[];
  decideIndex: number;
  /** true när de som passade med "check" beslutar igen. */
  secondCircle: boolean;
  hands: Record<PlayerId, Card[]>;
  deck: Card[];
  knockers: PlayerId[];
  trick: TrickCard[];
  trickTurn: PlayerId | null;
  trickNumber: number;
  lastTrick: CompletedTrick | null;
  tricksWon: Record<PlayerId, number>;
  result: DealResult | null;
}

export type GameEvent =
  | { type: 'dealStarted'; round: number; dealer: PlayerId; pot: number }
  | { type: 'decision'; player: PlayerId; decision: Decision }
  | { type: 'extraCards'; players: PlayerId[] }
  | { type: 'played'; player: PlayerId; card: Card }
  | { type: 'trickWon'; player: PlayerId; trick: number }
  | { type: 'dealResolved'; result: DealResult }
  | { type: 'eliminated'; player: PlayerId }
  | { type: 'gameOver'; winner: PlayerId | null };

export interface State {
  players: PlayerState[];
  rules: Rules;
  seed: number;
  rng: number;
  phase: Phase;
  pot: number;
  round: RoundState;
  winner: PlayerId | null;
  /** Publika händelser (innehåller aldrig dolda kort). */
  log: GameEvent[];
}

export type Action =
  | { type: 'knock' | 'pass' | 'check'; player: PlayerId }
  | { type: 'play'; player: PlayerId; card: number };

export type LegalAction = { type: 'knock' | 'pass' | 'check' } | { type: 'play'; card: number };

export interface ViewPlayer {
  id: PlayerId;
  name: string;
  chips: number;
  out: boolean;
  isDealer: boolean;
  decision: Decision | null;
  cardCount: number;
  tricksWon: number;
}

export interface View extends BaseView {
  stage: Stage;
  dealer: PlayerId;
  eldest: PlayerId;
  roundNumber: number;
  pot: number;
  players: ViewPlayer[];
  hand: Card[];
  trick: TrickCard[];
  lastTrick: CompletedTrick | null;
  trickNumber: number;
  legalActions: LegalAction[];
  result: DealResult | null;
  rules: Rules;
  log: GameEvent[];
}
