// Alla bord i bordstjänsten: skapa, slå upp, gemensam klocka och städning.
import { GAMES } from '../src/games';
import { newRoomCode } from '../src/net/code';
import { GameHost } from '../src/net/host';
import type { CreateRequest } from '../src/net/ws';

export interface TablesConfig {
  /** Högst så här många bord samtidigt. */
  maxTables: number;
  /** Bord utan anslutna spelare stängs efter så här lång tid. */
  emptyMs: number;
  /** Alla bord stängs när de är så här gamla. */
  maxAgeMs: number;
  /** Hur länge botar "tänker" (ms). */
  botDelay?: number;
  now?: () => number;
}

export interface Table {
  code: string;
  host: GameHost;
  createdAt: number;
  /** Senast det fanns en ansluten spelare (inte bot, inte åskådare). */
  lastHumanAt: number;
}

export type CloseReason = 'tom' | 'gammal' | 'avslut';

export class Tables {
  private tables = new Map<string, Table>();
  private now: () => number;
  private closed: ((t: Table, reason: CloseReason) => void)[] = [];

  constructor(private config: TablesConfig) {
    this.now = config.now ?? Date.now;
  }

  get size(): number {
    return this.tables.size;
  }

  get(code: string): Table | undefined {
    return this.tables.get(code.toUpperCase());
  }

  all(): Table[] {
    return [...this.tables.values()];
  }

  onClose(cb: (t: Table, reason: CloseReason) => void): void {
    this.closed.push(cb);
  }

  /** Skapar ett bord med den som frågar som värd. Kastar med en svensk text vid fel. */
  create(req: CreateRequest): { code: string; token: string } {
    if (this.tables.size >= this.config.maxTables) throw new Error('Servern är full just nu. Skapa ett rum i fliken i stället.');
    if (typeof req.name !== 'string' || !req.name.trim()) throw new Error('Skriv ditt namn.');
    if (!GAMES.some((g) => g.id === req.game)) throw new Error('Okänt spel.');

    let code = newRoomCode();
    while (this.tables.has(code)) code = newRoomCode();
    const host = new GameHost({
      manualClock: true,
      hostTransfer: true,
      anyoneAdvances: true,
      botDelay: this.config.botDelay,
      now: this.now,
      // Aldrig Nodes egen localStorage. Fillagring kommer i steg 5.
      storage: undefined,
    });
    host.setGame(req.game);
    const seat = host.addHuman(req.name, true);
    // Samma kontroller som för värdkommandon över nätverket.
    const errors = [
      req.rules === undefined ? null : host.command(seat.id, { type: 'setRules', rules: req.rules }),
      host.command(seat.id, { type: 'setSettings', settings: req.settings ?? { turnSeconds: 30, takeover: true } }),
    ].filter(Boolean);
    if (errors.length) {
      host.dispose();
      throw new Error(errors[0]!);
    }
    const now = this.now();
    this.tables.set(code, { code, host, createdAt: now, lastHumanAt: now });
    return { code, token: seat.token! };
  }

  /** Den gemensamma klockan: timer, AI och flytt av värdskap på alla bord. */
  tick(): void {
    for (const t of this.tables.values()) t.host.tick();
  }

  /** Stänger tomma och gamla bord. */
  sweep(): void {
    const now = this.now();
    for (const t of [...this.tables.values()]) {
      if (t.host.lobby().seats.some((s) => s.kind === 'human' && s.connected)) t.lastHumanAt = now;
      if (now - t.createdAt >= this.config.maxAgeMs) this.close(t, 'gammal');
      else if (now - t.lastHumanAt >= this.config.emptyMs) this.close(t, 'tom');
    }
  }

  close(t: Table, reason: CloseReason): void {
    if (!this.tables.delete(t.code)) return;
    for (const cb of this.closed) cb(t, reason);
    t.host.dispose();
  }

  dispose(): void {
    for (const t of [...this.tables.values()]) this.close(t, 'avslut');
  }
}
