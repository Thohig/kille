import { signal } from '@preact/signals';
import type { PlayerView } from '../engine/types';
import type { ClientLink, LobbyInfo } from './protocol';

/** Klientens bild av partiet: det den fått från värden, inget mer. */
export class GameClient {
  readonly view = signal<PlayerView | null>(null);
  readonly lobby = signal<LobbyInfo | null>(null);
  readonly seat = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly welcomed = signal(false);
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
          this.view.value = msg.view;
          this.error.value = null;
          break;
        case 'error':
          this.error.value = msg.message;
          break;
      }
    });
  }

  hello(name: string, token?: string): void {
    this.link.send({ t: 'hello', name, token });
  }

  act(action: 'keep' | 'swap'): void {
    this.link.send({ t: 'act', action });
  }

  close(): void {
    this.unsub();
    this.link.close();
  }
}
