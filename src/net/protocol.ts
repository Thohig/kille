import type { Personality } from '../bots/bot';
import type { Rules } from '../engine/rules';
import type { PlayerView } from '../engine/types';

// Meddelanden mellan klient och värd. Samma format oavsett transport.

export type ClientMsg =
  | { t: 'hello'; name: string; token?: string }
  | { t: 'act'; action: 'keep' | 'swap' };

export interface SeatInfo {
  id: string;
  name: string;
  kind: 'human' | 'bot';
  personality?: Personality;
  connected: boolean;
  isHost: boolean;
}

export interface LobbyInfo {
  seats: SeatInfo[];
  rules: Rules;
  started: boolean;
}

export type HostMsg =
  | { t: 'welcome'; seat: string | null; token: string | null }
  | { t: 'lobby'; lobby: LobbyInfo }
  | { t: 'view'; view: PlayerView }
  | { t: 'error'; message: string };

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
