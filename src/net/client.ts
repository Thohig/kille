import { signal } from '@preact/signals';
import type { ActionMsg, ClientLink, ClockInfo, HostCommand, LobbyInfo } from './protocol';

export interface AutoNote {
  seat: string;
  reason: 'timeout' | 'ai' | 'disconnected';
  seq: number;
  at: number;
}

/** Klientens bild av partiet: det den fått från värden, inget mer. */
export class GameClient<V = unknown> {
  readonly view = signal<V | null>(null);
  readonly seq = signal(0);
  readonly lobby = signal<LobbyInfo | null>(null);
  readonly seat = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly welcomed = signal(false);
  readonly clock = signal<(ClockInfo & { receivedAt: number }) | null>(null);
  readonly lastAuto = signal<AutoNote | null>(null);
  /** Bordet på servern stängs vid closesAt (lokal tid), eftersom det har funnits i maxAgeHours timmar. */
  readonly closing = signal<{ closesAt: number; maxAgeHours: number } | null>(null);
  private unsub: () => void;

  constructor(
    private link: ClientLink,
    private onToken?: (token: string) => void,
  ) {
    this.unsub = link.onMessage((msg) => {
      switch (msg.t) {
        case 'welcome':
          this.welcomed.value = true;
          this.seat.value = msg.seat;
          if (msg.token) this.onToken?.(msg.token);
          if (!msg.seat) this.view.value = null;
          break;
        case 'lobby':
          this.lobby.value = msg.lobby;
          if (!msg.lobby.started) this.view.value = null;
          break;
        case 'view':
          this.view.value = msg.view as V;
          this.seq.value = msg.seq;
          this.error.value = null;
          break;
        case 'clock':
          // Räkna om till lokal tid: klockorna på olika enheter behöver inte stämma.
          this.clock.value = { ...msg.clock, receivedAt: Date.now() };
          break;
        case 'auto':
          this.lastAuto.value = { seat: msg.seat, reason: msg.reason, seq: msg.seq, at: Date.now() };
          break;
        case 'error':
          this.error.value = msg.message;
          break;
        case 'closing':
          this.closing.value = { closesAt: Date.now() + msg.msLeft, maxAgeHours: msg.maxAgeHours };
          break;
      }
    });
  }

  hello(name: string, token?: string): void {
    this.link.send({ t: 'hello', name, token });
  }

  act(action: ActionMsg | string): void {
    this.link.send({ t: 'act', action: typeof action === 'string' ? { type: action } : action });
  }

  takeBack(): void {
    this.link.send({ t: 'takeBack' });
  }

  /** Lämna platsen för gott (bord på servern). */
  leave(): void {
    this.link.send({ t: 'leave' });
  }

  /** Ta en bots plats (åskådare vid öppna bord, när partiet är slut). */
  takeSeat(): void {
    this.link.send({ t: 'takeSeat' });
  }

  /** Värdkommando. Värden avvisar det om platsen inte får ge det. */
  command(cmd: HostCommand): void {
    this.link.send({ t: 'cmd', cmd });
  }

  close(): void {
    this.unsub();
    this.link.close();
  }
}
