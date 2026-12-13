import type { PlayerId } from '../../engine/types';
import type { BaseView, Phase } from '../types';

/**
 * En sorts bricka. Färgerna är bambu (`b1`–`b9`), cirklar (`c1`–`c9`) och tecken (`t1`–`t9`).
 * Vindarna är `w1`–`w4` (öst, syd, väst, nord) och drakarna `d1`–`d3` (röd, grön, vit).
 * Blommor och årstider (husregel) är `f1`–`f4` och `f5`–`f8`; blomma och årstid n hör till vind n.
 */
export type TileKind = string;

/** En fysisk bricka. Id:t är unikt i muren (0–135, eller 0–143 med blommor). */
export interface Tile {
  id: number;
  kind: TileKind;
}

export type MeldType = 'chow' | 'pung' | 'kong';

/** En kombination: synlig (anropad), eller en dold kong som ändå läggs fram. */
export interface Meld {
  type: MeldType;
  tiles: Tile[];
  /** Dold kong (fyra lika på egen hand). Övriga kombinationer är anropade eller tillagda. */
  concealed: boolean;
  /** Den som slängde brickan som anropades, eller null för en dold kong. */
  from: PlayerId | null;
}

export interface Rules {
  /** Blommor och årstider är med (144 brickor). */
  flowers: boolean; // standard false
  /** Minsta antal faan för att få vinna. */
  minFaan: number; // standard 0
  /** Antal varv; ett varv är fyra givar där given flyttar varje gång. */
  rounds: number; // standard 1 (östvarvet)
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  score: number;
  /** Dolda brickor. */
  hand: Tile[];
  melds: Meld[];
  /** Slänghögen, äldst först. En bricka som anropas flyttas till kombinationen. */
  discards: Tile[];
  /** Blommor och årstider som lagts fram. */
  flowers: Tile[];
}

export type CallType = 'win' | 'pung' | 'kong' | 'chow';

export type CallAnswer = { type: 'pass' } | { type: 'win' } | { type: 'pung' } | { type: 'kong' } | { type: 'chow'; start: TileKind };

/** Anropsfasen efter ett kast. */
export interface CallWindow {
  discarder: PlayerId;
  tile: Tile;
  /** De som kan anropa, i ordning efter den som slängde. */
  asked: PlayerId[];
  answers: Record<PlayerId, CallAnswer>;
}

export interface FaanItem {
  key: FaanKey;
  faan: number;
}

export type FaanKey =
  | 'selfDrawn'
  | 'concealed'
  | 'dragon'
  | 'seatWind'
  | 'roundWind'
  | 'allPungs'
  | 'halfFlush'
  | 'fullFlush'
  | 'flower';

export interface HandResult {
  /** Vinnaren, eller null när muren tog slut. */
  winner: PlayerId | null;
  /** Den som slängde vinstbrickan (null vid själv-dragen vinst och oavgjort). */
  from: PlayerId | null;
  selfDrawn: boolean;
  faan: FaanItem[];
  /** 1 + summan av faan. */
  value: number;
  /** Poäng den här given (positivt för vinnaren, negativt för dem som betalar). */
  payments: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
  /** Vinnarens hela hand: dolda brickor (med vinstbrickan) och kombinationer. */
  winningHand: { hand: Tile[]; melds: Meld[] } | null;
}

export type GameEvent =
  | { type: 'handStarted'; hand: number; dealer: PlayerId }
  | { type: 'discarded'; player: PlayerId; tile: Tile }
  | { type: 'called'; player: PlayerId; call: MeldType; tiles: Tile[]; from: PlayerId }
  | { type: 'kong'; player: PlayerId; tiles: Tile[]; concealed: boolean; added: boolean }
  | { type: 'flower'; player: PlayerId; tile: Tile }
  | { type: 'won'; player: PlayerId; from: PlayerId | null; selfDrawn: boolean; value: number }
  | { type: 'drawGame' }
  | { type: 'gameOver'; winner: PlayerId | null };

export type Step = 'discard' | 'calls';

export interface State {
  players: PlayerState[];
  rules: Rules;
  seed: number;
  rng: number;
  phase: Phase;
  /** Given, från 0. Varvets vind är floor(hand / 4) + 1. */
  hand: number;
  /** Platsen som gav i första given. */
  firstDealer: number;
  /** Muren. Brickor dras från början; ersättningsbrickor (efter kong och blomma) från slutet. */
  wall: Tile[];
  /** Den som har turen (slänger, eller väntar på anrop efter sitt kast). */
  turn: PlayerId;
  step: Step;
  /** Den senast dragna brickan hos den som har turen (null efter ett anrop). */
  drawn: Tile | null;
  lastDiscard: { player: PlayerId; tile: Tile } | null;
  calls: CallWindow | null;
  /** Räknas upp vid varje kast. Nyckel för anropsfasens timer. */
  discardCount: number;
  result: HandResult | null;
  winner: PlayerId | null;
  log: GameEvent[];
}

export type Action =
  | { type: 'discard'; player: PlayerId; kind: TileKind }
  | { type: 'win'; player: PlayerId }
  | { type: 'kong'; player: PlayerId; kind: TileKind }
  | { type: 'pung'; player: PlayerId }
  | { type: 'chow'; player: PlayerId; start: TileKind }
  | { type: 'pass'; player: PlayerId };

export type HostAction = { type: 'nextRound' };

/** Ett drag utan spelare (det värden fyller i), per sorts drag. */
export type Choice = Action extends infer A ? (A extends Action ? Omit<A, 'player'> : never) : never;

export interface PlayerSummary {
  id: PlayerId;
  name: string;
  score: number;
  /** 1–4: öst, syd, väst, nord. */
  seatWind: number;
  isDealer: boolean;
  /** Antal dolda brickor. */
  handCount: number;
  melds: Meld[];
  discards: Tile[];
  flowers: Tile[];
}

export interface View extends BaseView {
  players: PlayerSummary[];
  /**
   * Dina dolda brickor, sorterade. Tom för åskådare. Under din tur finns den dragna brickan med
   * och visas i `drawn`.
   */
  hand: Tile[];
  drawn: Tile | null;
  /** Vems tur det är (den som slänger eller vars kast väntar på anrop). */
  turn: PlayerId;
  step: Step;
  wallCount: number;
  /** Totalt antal brickor i muren när given började (136 eller 144). */
  wallTotal: number;
  /** 1–4: öst, syd, väst, nord. */
  roundWind: number;
  /** Given, från 1. */
  handNumber: number;
  totalHands: number;
  dealer: PlayerId;
  lastDiscard: { player: PlayerId; tile: Tile } | null;
  /** Anropsfasen: brickan och om du får svara. Vem mer som kan anropa syns inte. */
  calls: { discarder: PlayerId; tile: Tile; youAreAsked: boolean; youAnswered: boolean } | null;
  legalActions: Choice[];
  result: HandResult | null;
  rules: Rules;
  log: GameEvent[];
}

export type { Phase };
