import type { Personality } from '../bots/bot';
import type { GameId } from '../games/types';

// Meddelanden mellan klient och värd. Samma format oavsett transport och spel.

/** Ett drag utan spelare – värden fyller i vem som gjorde det. */
export interface ActionMsg {
  type: string;
  [key: string]: unknown;
}

/**
 * Kommandon som bara värden får ge (utom nextRound och restart när värden
 * tillåter alla spelare att gå vidare). Värden kontrollerar varje fält.
 */
export type HostCommand =
  | { type: 'setGame'; game: GameId }
  | { type: 'addBot'; personality?: Personality }
  | { type: 'removeSeat'; seat: string }
  | { type: 'setRules'; rules: Record<string, unknown> }
  | { type: 'setSettings'; settings: Partial<HostSettings> }
  | { type: 'start' }
  | { type: 'restart' }
  | { type: 'backToLobby' }
  | { type: 'nextRound' }
  /** Snabbbord: alla människor röstar om att börja och om antalet botar. */
  | { type: 'vote'; ready?: boolean; bots?: number };

export type ClientMsg =
  /**
   * `resume`: klienten har haft platsen med samma token medan sidan varit öppen. Då är det en
   * återanslutning, också om den gamla förbindelsen ännu inte märkts som bruten. Utan resume blir
   * samma token från en annan (eller kopierad) flik en ny spelare medan platsen är ansluten.
   */
  | { t: 'hello'; name: string; token?: string; resume?: boolean }
  | { t: 'act'; action: ActionMsg }
  /** Ta tillbaka kontrollen från AI:n. */
  | { t: 'takeBack' }
  | { t: 'cmd'; cmd: HostCommand }
  /** Lämna platsen för gott: i lobbyn tas den bort, under partiet spelar AI:n resten. */
  | { t: 'leave' }
  /** En åskådare vid ett öppet bord tar en bots plats när partiet är slut. */
  | { t: 'takeSeat' };

export interface SeatInfo {
  id: string;
  name: string;
  kind: 'human' | 'bot';
  personality?: Personality;
  connected: boolean;
  isHost: boolean;
  /** AI spelar åt en frånvarande människa. */
  ai: boolean;
  /** Människan har lämnat partiet; AI:n spelar resten. */
  left: boolean;
  /** Snabbbord: människan har röstat för att börja. */
  ready?: boolean;
  /** Snabbbord: hur många botar människan vill ha (null = fyll alla tomma platser). */
  wantBots?: number | null;
}

/** Rösterna vid ett snabbbord i lobbyn. */
export interface QuickVote {
  /** Anslutna människor som röstat för att börja. */
  ready: number;
  /** Anslutna människor (de som röstar). */
  voters: number;
  /** Så många redo-röster startar partiet: över hälften. */
  needed: number;
  /** Så många botar partiet får om det startar nu. */
  bots: number;
  minBots: number;
  maxBots: number;
}

export interface HostSettings {
  /** Sekunder per drag, 0 = ingen timer. */
  turnSeconds: number;
  /** AI tar över vid inaktivitet eller tappad anslutning. */
  takeover: boolean;
}

export interface LobbyInfo {
  game: GameId;
  seats: SeatInfo[];
  rules: unknown;
  settings: HostSettings;
  started: boolean;
  /** Öppet bord på servern: syns i listan för alla. */
  open?: boolean;
  /** Snabbbord: fasta regler och ingen värd som ändrar dem. */
  quick?: boolean;
  /** Bordets namn på servern, en ort som "Gränna". Visas som "Bordet i Gränna". */
  tableName?: string;
  /** Högst så här många platser (spelets maxPlayers vid öppna bord, annars 10). */
  maxSeats?: number;
  /** Snabbbord i lobbyn: partiet startar senast om så här många ms. */
  startsInMs?: number | null;
  /** Snabbbord i lobbyn: rösterna. */
  vote?: QuickVote | null;
}

export interface ClockInfo {
  /** Vems drag som tidsätts, och hur mycket tid som är kvar. */
  turn: { seat: string; msLeft: number; totalMs: number; reason: 'timer' | 'disconnected' } | null;
  /** Nästa runda startar automatiskt om så här många ms. */
  nextRoundMs: number | null;
}

export type HostMsg =
  | { t: 'welcome'; seat: string | null; token: string | null }
  | { t: 'lobby'; lobby: LobbyInfo }
  | { t: 'view'; view: unknown; seq: number }
  | { t: 'clock'; clock: ClockInfo }
  | { t: 'auto'; seat: string; reason: 'timeout' | 'ai' | 'disconnected'; seq: number }
  | { t: 'error'; message: string }
  /** Bordet på servern stängs om msLeft ms, eftersom det har funnits i maxAgeHours timmar. */
  | { t: 'closing'; msLeft: number; maxAgeHours: number };

export type Unsubscribe = () => void;

/** Värdens ände av en förbindelse till en klient. */
export interface HostLink {
  send(msg: HostMsg): void;
  onMessage(cb: (msg: ClientMsg) => void): Unsubscribe;
  onClose(cb: () => void): Unsubscribe;
  close(): void;
}

/** Klientens ände av förbindelsen till värden. */
export interface ClientLink {
  send(msg: ClientMsg): void;
  onMessage(cb: (msg: HostMsg) => void): Unsubscribe;
  close(): void;
}
