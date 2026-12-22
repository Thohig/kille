// Alla bord i bordstjänsten: skapa, slå upp, gemensam klocka och städning.
import { canCreateGame, GAMES, getGame, type GameId } from '../src/games';
import { newRoomCode } from '../src/net/code';
import { GameHost, type HostOptions } from '../src/net/host';
import type { CreateRequest, ListedGame, ListedLobby, Listing } from '../src/net/ws';
import type { FileStorage } from './fileStorage';
import { randomName, randomPlace } from './names';

export interface TablesConfig {
  /** Högst så här många bord samtidigt. */
  maxTables: number;
  /** Bord utan anslutna spelare stängs efter så här lång tid. */
  emptyMs: number;
  /** Alla bord stängs när de är så här gamla. */
  maxAgeMs: number;
  /**
   * Bord där ingen människa gjort något (drag, kommando, röst, ny plats) på så här länge stängs,
   * även om någon är ansluten. Utan värde: ingen sådan gräns.
   */
  idleMs?: number;
  /** Vid öppna bord: högst så här många platser per IP. Se GameHost seatsPerOwner. */
  seatsPerIp?: number;
  /** Hur länge botar "tänker" (ms). */
  botDelay?: number;
  now?: () => number;
  /** Lagring per bord. Utan den försvinner borden vid omstart. */
  storage?: FileStorage;
  /**
   * Utvecklingsmiljö: nya bord får ha parkerade spel (just nu inga). Sätts med
   * KILLE_PARKERADE=tillat, som `npm run bord` gör. Annars vägras de; sparade bord läses in ändå.
   */
  allowParked?: boolean;
}

export const PARKED_GAME = 'Spelet är parkerat.';

export interface Table {
  code: string;
  host: GameHost;
  createdAt: number;
  /** Senast det fanns en ansluten spelare (inte bot, inte åskådare). */
  lastHumanAt: number;
}

export type CloseReason = 'tom' | 'stilla' | 'gammal' | 'avslut';

export const TOO_MANY_TABLES = 'Du har redan många bord igång. Vänta en stund och försök igen.';

/** Privata bord: 31^8 ≈ 850 miljarder koder, så att gissning inte lönar sig ens med många adresser. */
export const PRIVATE_CODE_LENGTH = 8;

export const LIST_LOBBY_MAX = 20;
export const LIST_GAMES_MAX = 10;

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

  /**
   * Skapar ett bord med den som frågar som värd. `owner` (IP-adressen) räknas för platsgränsen
   * vid öppna bord. Kastar med en svensk text vid fel.
   */
  /** `freeing`: så många bord stängs när det här har skapats, och räknas därför inte mot maxTables. */
  create(req: CreateRequest, owner?: string, freeing = 0): { code: string; token: string } {
    if (this.tables.size - freeing >= this.config.maxTables) throw new Error('Servern är full just nu. Skapa ett rum i fliken i stället.');
    const open = req.open === true;
    // Vid öppna bord ger tjänsten ett namn, så där behövs inget.
    if (!open && (typeof req.name !== 'string' || !req.name.trim())) throw new Error('Skriv ditt namn.');
    if (!GAMES.some((g) => g.id === req.game)) throw new Error('Okänt spel.');
    if (!canCreateGame(req.game, !!this.config.allowParked)) throw new Error(PARKED_GAME);

    // Öppna bord står i listan; privata skyddas bara av koden och får en längre.
    const length = open ? 6 : PRIVATE_CODE_LENGTH;
    let code = newRoomCode(length);
    while (this.tables.has(code) || this.config.storage?.getItem(code)) code = newRoomCode(length);
    const host = new GameHost({ ...this.hostOptions(code), open, tableName: this.newTableName() });
    host.setGame(req.game);
    const seat = host.addHuman(typeof req.name === 'string' ? req.name : '', true, owner);
    // Samma kontroller som för värdkommandon över nätverket.
    const errors = [
      req.rules === undefined ? null : host.command(seat.id, { type: 'setRules', rules: req.rules }),
      host.command(seat.id, { type: 'setSettings', settings: req.settings ?? { turnSeconds: 30, takeover: true } }),
    ].filter(Boolean);
    if (errors.length) {
      host.dispose();
      host.clearSaved();
      throw new Error(errors[0]!);
    }
    this.tables.set(code, { code, host, createdAt: host.createdAt, lastHumanAt: this.now() });
    return { code, token: seat.token! };
  }

  /**
   * Snabbspel: en plats vid det snabbbord för spelet som väntat längst och har en ledig plats,
   * eller vid ett nytt. Snabbbord har standardregler, 30 s per drag och AI som tar över.
   * canCreate frågas bara när ett nytt bord behövs; svarar den false kastas TOO_MANY_TABLES, och
   * svarar den en text kastas den. Bord där `owner` redan har så många platser som tillåts hoppas över.
   * `freeing`: som i create, så många bord stängs om ett nytt skapas.
   */
  quickPlay(game: GameId, canCreate: () => boolean | string = () => true, owner?: string, freeing = 0): { code: string; token: string; created: boolean } {
    if (!GAMES.some((g) => g.id === game)) throw new Error('Okänt spel.');
    if (!canCreateGame(game, !!this.config.allowParked)) throw new Error(PARKED_GAME);
    let table = [...this.tables.values()]
      .filter((t) => {
        const h = t.host;
        return (
          h.quick &&
          h.state === null &&
          h.game === game &&
          h.seats.length < h.maxSeats &&
          h.seats.some((s) => s.kind === 'human' && !s.left) &&
          h.hasRoomFor(owner)
        );
      })
      .sort((a, b) => a.createdAt - b.createdAt)[0];
    const created = !table;
    if (!table) {
      if (this.tables.size - freeing >= this.config.maxTables) throw new Error('Servern är full just nu. Försök igen om en stund.');
      const ok = canCreate();
      if (ok !== true) throw new Error(typeof ok === 'string' ? ok : TOO_MANY_TABLES);
      let code = newRoomCode();
      while (this.tables.has(code) || this.config.storage?.getItem(code)) code = newRoomCode();
      const host = new GameHost({ ...this.hostOptions(code), quick: true, tableName: this.newTableName() });
      host.setGame(game);
      host.setSettings({ turnSeconds: 30, takeover: true });
      table = { code, host, createdAt: host.createdAt, lastHumanAt: this.now() };
      this.tables.set(code, table);
    }
    const seat = table.host.addHuman('', false, owner);
    table.lastHumanAt = this.now();
    return { code: table.code, token: seat.token!, created };
  }

  /**
   * Läser in sparade bord efter en omstart. Trasiga och för gamla bord tas bort.
   * Ingen räknas som ansluten, så tomma bord stängs som vanligt efter emptyMs.
   */
  restoreAll(): number {
    const storage = this.config.storage;
    if (!storage) return 0;
    const now = this.now();
    let restored = 0;
    for (const code of storage.keys()) {
      if (this.tables.has(code)) continue;
      const host = this.tables.size < this.config.maxTables ? GameHost.restore({ ...this.hostOptions(code), storageKey: code }) : null;
      if (!host || now - host.createdAt >= this.config.maxAgeMs) {
        host?.dispose();
        storage.removeItem(code);
        continue;
      }
      // Bord som sparades före namnen får ett nu.
      host.tableName ??= this.newTableName();
      this.tables.set(code, { code, host, createdAt: host.createdAt, lastHumanAt: now });
      restored++;
    }
    return restored;
  }

  /** En ort som inget annat bord heter just nu. */
  private newTableName(): string {
    const taken = new Set<string>();
    for (const t of this.tables.values()) if (t.host.tableName) taken.add(t.host.tableName);
    return randomPlace(taken);
  }

  private hostOptions(code: string): HostOptions {
    return {
      manualClock: true,
      hostTransfer: true,
      anyoneAdvances: true,
      botDelay: this.config.botDelay,
      now: this.now,
      storageKey: code,
      nameFor: (taken) => randomName(taken),
      dropAbsent: true,
      seatsPerOwner: this.config.seatsPerIp,
      allowGame: (id) => canCreateGame(id, !!this.config.allowParked),
      // Aldrig Nodes eget localStorage: fil per bord, eller ingen lagring alls.
      storage: this.config.storage,
    };
  }

  /**
   * Öppna bord för listan på startsidan. I lobbyn: bara bord med lediga platser och minst en
   * ansluten människa, äldst först. Pågående: nyast först. Inga namn, bara spel och antal.
   */
  listing(): Listing {
    const named = (h: GameHost) => (h.tableName ? { name: h.tableName } : {});
    const lobby: (ListedLobby & { at: number })[] = [];
    const pagar: (ListedGame & { at: number })[] = [];
    const antal: Partial<Record<GameId, number>> = {};
    for (const t of this.tables.values()) {
      const h = t.host;
      const started = h.state !== null;
      if (started) antal[h.game] = (antal[h.game] ?? 0) + 1;
      if (!h.open) continue;
      const humans = h.seats.filter((s) => s.kind === 'human' && !s.left);
      if (started) {
        pagar.push({ code: t.code, ...named(h), game: h.game, players: h.seats.length, humans: humans.length, at: t.createdAt });
        continue;
      }
      const connected = h.lobby().seats.some((s) => s.kind === 'human' && s.connected);
      if (!connected || h.seats.length >= h.maxSeats) continue;
      lobby.push({
        code: t.code,
        ...named(h),
        game: h.game,
        players: h.seats.length,
        max: h.maxSeats,
        turnSeconds: h.settings.turnSeconds,
        quick: h.quick,
        customRules: JSON.stringify(h.rules) !== JSON.stringify(getGame(h.game).withDefaults()),
        at: t.createdAt,
      });
    }
    const strip = <T extends { at: number }>({ at: _at, ...rest }: T) => rest;
    return {
      lobby: lobby.sort((a, b) => a.at - b.at).slice(0, LIST_LOBBY_MAX).map(strip),
      pagar: pagar.sort((a, b) => b.at - a.at).slice(0, LIST_GAMES_MAX).map(strip),
      antal,
    };
  }

  /** Den gemensamma klockan: timer, AI och flytt av värdskap på alla bord. */
  tick(): void {
    for (const t of this.tables.values()) t.host.tick();
  }

  /** Sitter någon ansluten människa vid bordet? Botar och åskådare räknas inte. */
  hasPlayers(t: Table): boolean {
    return t.host.lobby().seats.some((s) => s.kind === 'human' && s.connected);
  }

  /** Hur länge bordet får finnas kvar innan det stängs för att det är gammalt. */
  msLeft(t: Table): number {
    return t.createdAt + this.config.maxAgeMs - this.now();
  }

  /** Stänger tomma, stilla och gamla bord. */
  sweep(): void {
    const now = this.now();
    const idleMs = this.config.idleMs;
    for (const t of [...this.tables.values()]) {
      if (this.hasPlayers(t)) t.lastHumanAt = now;
      if (now - t.createdAt >= this.config.maxAgeMs) this.close(t, 'gammal');
      else if (now - t.lastHumanAt >= this.config.emptyMs) this.close(t, 'tom');
      else if (idleMs && now - t.host.lastActiveAt >= idleMs) this.close(t, 'stilla');
    }
  }

  /** Stänger ett bord. Vid avslut sparas det och kan återställas; annars tas filen bort. */
  close(t: Table, reason: CloseReason): void {
    if (!this.tables.delete(t.code)) return;
    for (const cb of this.closed) cb(t, reason);
    // dispose stänger länkarna, och GameHost sparar då en sista gång. Ta bort filen efteråt.
    t.host.dispose();
    if (reason !== 'avslut') t.host.clearSaved();
  }

  /** Stänger alla bord inför avslut och skriver allt som väntar till disk. */
  dispose(): void {
    for (const t of [...this.tables.values()]) this.close(t, 'avslut');
    this.config.storage?.flush();
  }
}
