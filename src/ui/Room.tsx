import { signal, useSignal } from '@preact/signals';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { BaseView } from '../games';
import { GameClient } from '../net/client';
import { GameHost } from '../net/host';
import { createLocalLink } from '../net/local';
import { newRoomCode, openClientRoom, openHostRoom, type ClientStatus } from '../net/webrtc';
import { checkTable, createTable } from '../net/ws';
import type { Extras } from './Extras';
import { GameTable } from './GameTable';
import { commandControls } from './hostControls';
import { Lobby, NameField, savingControls } from './Lobby';
import { go, showThemePicker } from './router';
import { BORD_URL, checkServer, openTableKey, serverState, tableTokenKey } from './server';
import { loadGameChoice, loadRules } from './Setup';
import { load, loadName, loadSession, save, saveName, saveSession } from './storage';

const hostKey = (code: string) => `kille.rum.${code}`;
const tokenKey = (code: string) => `kille.token.${code}`;

/** "Skapa rum": namn och var partiet ska köras, sedan skapas rummet eller bordet. */
export function CreateRoom() {
  const [name, setName] = useState(loadName());
  const [where, setWhere] = useState<'server' | 'flik' | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => void checkServer(), []);
  const server = serverState.value;
  // "På servern" är förvalt när servern svarar och har plats.
  const choice = where ?? (server === 'ja' ? 'server' : 'flik');
  // Vid öppna bord ger tjänsten ett slumpat namn, så då behövs inget.
  const isOpen = choice === 'server' && open;

  const createInTab = () => {
    const code = newRoomCode();
    const host = new GameHost({ storageKey: hostKey(code), manualClock: true });
    const game = loadGameChoice();
    host.setGame(game);
    host.addHuman(name, true);
    host.setRules(loadRules(game));
    host.setSettings({ turnSeconds: 30, takeover: true });
    host.dispose();
    go(`rum=${code}`);
  };
  const createOnServer = async () => {
    setBusy(true);
    setError(null);
    try {
      const game = loadGameChoice();
      const { code, token } = await createTable(BORD_URL!, { name: name.trim(), game, rules: loadRules(game), settings: { turnSeconds: 30, takeover: true }, open: isOpen });
      if (isOpen) saveSession(openTableKey(code), '1');
      saveSession(tableTokenKey(code), token);
      save(tableTokenKey(code), token);
      go(`bord=${code}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Bordet gick inte att skapa.');
      setBusy(false);
    }
  };
  const create = () => {
    if (name.trim()) saveName(name);
    if (choice === 'server') void createOnServer();
    else createInTab();
  };

  return (
    <div class="sida">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={() => go('')} aria-label="Tillbaka">←</button>
        <h2>Skapa rum</h2>
      </div>
      {!isOpen && <NameField value={name} onInput={setName} />}
      {BORD_URL && (
        <fieldset class="kort-ruta val">
          <legend>Var ska partiet köras?</legend>
          <label class="kryss">
            <input type="radio" name="var" checked={choice === 'server'} disabled={server !== 'ja'} onChange={() => setWhere('server')} />
            <span>
              <strong>På servern</strong>
              <br />
              <span class="dampad liten">
                {server === 'ja'
                  ? 'Partiet fortsätter även om du stänger fliken.'
                  : server === 'full'
                    ? 'Servern är full just nu.'
                    : server === 'nej'
                      ? 'Servern svarar inte just nu.'
                      : 'Frågar servern…'}
              </span>
            </span>
          </label>
          <label class="kryss">
            <input type="radio" name="var" checked={choice === 'flik'} onChange={() => setWhere('flik')} />
            <span>
              <strong>I din flik</strong>
              <br />
              <span class="dampad liten">Direkt mellan webbläsarna. Låt fliken vara öppen medan ni spelar.</span>
            </span>
          </label>
        </fieldset>
      )}
      {BORD_URL && choice === 'server' && (
        <fieldset class="kort-ruta val">
          <legend>Vem får vara med?</legend>
          <label class="kryss">
            <input type="radio" name="vem" checked={!open} onChange={() => setOpen(false)} />
            <span>
              <strong>Privat</strong>
              <br />
              <span class="dampad liten">Bara de som får länken eller koden.</span>
            </span>
          </label>
          <label class="kryss">
            <input type="radio" name="vem" checked={open} onChange={() => setOpen(true)} />
            <span>
              <strong>Öppet</strong>
              <br />
              <span class="dampad liten">Bordet syns på startsidan, så att vem som helst kan sätta sig. Alla får ett slumpat namn.</span>
            </span>
          </label>
        </fieldset>
      )}
      {!BORD_URL && <p class="dampad">Du blir värd. Din webbläsare håller partiet, så låt fliken vara öppen medan ni spelar.</p>}
      {error && <p class="fel" role="alert">{error}</p>}
      <button class="btn btn-primar btn-bred" disabled={(!isOpen && !name.trim()) || busy} onClick={create}>
        {busy ? 'Skapar…' : isOpen ? 'Skapa öppet bord' : choice === 'server' ? 'Skapa bord' : 'Skapa rum'}
      </button>
    </div>
  );
}

/** "Gå med": kod eller länk. En ensam kod provas först som bord, sedan som rum. */
export function JoinRoom() {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const bord = /bord=([A-Za-z0-9]+)/.exec(code)?.[1];
  const rum = /rum=([A-Za-z0-9]+)/.exec(code)?.[1];
  const parsed = (bord ?? rum ?? code).trim().toUpperCase();
  const valid = /^[A-Z0-9]{4,12}$/.test(parsed);
  const join = async () => {
    if (bord || !BORD_URL) return go(`${bord ? 'bord' : 'rum'}=${parsed}`);
    if (rum) return go(`rum=${parsed}`);
    setBusy(true);
    const found = await checkTable(BORD_URL, parsed, { timeoutMs: 4000 });
    go(`${found === 'finns' ? 'bord' : 'rum'}=${parsed}`);
  };
  return (
    <div class="sida">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={() => go('')} aria-label="Tillbaka">←</button>
        <h2>Gå med</h2>
      </div>
      <label class="falt">
        <span>Kod eller länk</span>
        <input type="text" value={code} autoCapitalize="characters" autoComplete="off" placeholder="T.ex. K7PQ2M" onInput={(e) => setCode((e.target as HTMLInputElement).value)} />
      </label>
      <button class="btn btn-primar btn-bred" disabled={!valid || busy} onClick={() => void join()}>{busy ? 'Letar…' : 'Gå med'}</button>
    </div>
  );
}

/** Väljer roll: värd om den här webbläsaren skapade rummet och ingen annan flik redan är värd. */
export function RoomScreen({ code }: { code: string }) {
  const role = useSignal<'host' | 'client' | null>(null);
  const [name, setName] = useState(loadName());
  const [named, setNamed] = useState(!!loadName());

  useEffect(() => {
    let release: (() => void) | undefined;
    let cancelled = false;
    if (!load(hostKey(code))) {
      role.value = 'client';
      return;
    }
    if (!('locks' in navigator)) {
      role.value = 'host';
      return;
    }
    // En flik i taget får vara värd; andra flikar i samma webbläsare blir klienter.
    navigator.locks.request(`kille-vard-${code}`, { ifAvailable: true }, (lock) => {
      if (cancelled) return;
      if (!lock) {
        role.value = 'client';
        return;
      }
      role.value = 'host';
      return new Promise<void>((resolve) => (release = resolve));
    });
    return () => {
      cancelled = true;
      release?.();
    };
  }, [code]);

  if (role.value === 'client' && !named) {
    return (
      <div class="sida">
        <div class="topprad">
          <button class="btn btn-ikon" onClick={() => go('')} aria-label="Tillbaka">←</button>
          <h2>Rum {code}</h2>
        </div>
        <NameField value={name} onInput={setName} />
        <button class="btn btn-primar btn-bred" disabled={!name.trim()} onClick={() => (saveName(name), setNamed(true))}>Gå med</button>
      </div>
    );
  }
  if (role.value === 'host') return <HostRoomView code={code} />;
  if (role.value === 'client') return <ClientRoomView code={code} name={name.trim()} />;
  return <div class="sida"><p class="dampad">Öppnar rummet…</p></div>;
}

function HostRoomView({ code }: { code: string }) {
  const session = useMemo(() => {
    const host = GameHost.restore({ storageKey: hostKey(code) })!;
    const own = host.seats.find((s) => s.isHost)!;
    const { host: h, client: c } = createLocalLink();
    const client = new GameClient(c);
    host.attach(h, own.id);
    const tick = signal(0);
    host.onChange(() => tick.value++);
    const net = openHostRoom(code);
    net.onLink((link) => host.attach(link));
    // Värdens knappar går som kommandon genom värdens egen förbindelse, som på servern.
    const controls = commandControls(client);
    return { host, client, net, tick, controls };
  }, [code]);

  useEffect(() => () => {
    session.net.close();
    session.client.close();
    session.host.dispose();
  }, [session]);

  const { client, controls } = session;
  void session.tick.value;
  const lobby = client.lobby.value;
  const view = client.view.value as BaseView | null;
  const leave = () => go('');
  const extras: Extras = { clock: client.clock.value, seats: lobby?.seats ?? null, lastAuto: client.lastAuto.value, onTakeBack: () => client.takeBack() };

  if (view && lobby?.started) {
    return (
      <GameTable
        game={lobby.game}
        view={view}
        onAct={(a) => client.act(a)}
        host={controls}
        extras={extras}
        onLeave={leave}
        onTheme={() => (showThemePicker.value = true)}
        footer={
          view.phase === 'gameOver' && (
            <button class="btn btn-diskret" onClick={() => controls.backToLobby()}>Tillbaka till lobbyn</button>
          )
        }
      />
    );
  }
  if (!lobby) return <div class="sida"><p class="dampad">Öppnar rummet…</p></div>;
  const banner = client.error.value ? <p class="info" role="status">{client.error.value}</p> : null;
  return (
    <Lobby
      code={code}
      lobby={lobby}
      you={client.seat.value}
      controls={savingControls(controls, lobby)}
      onLeave={leave}
      banner={banner}
    />
  );
}

function ClientRoomView({ code, name }: { code: string; name: string }) {
  const status = useSignal<ClientStatus>('soker');
  const session = useMemo(() => {
    const net = openClientRoom(code);
    const client = new GameClient(net.link, (token) => {
      saveSession(tokenKey(code), token);
      save(tokenKey(code), token);
    });
    return { net, client };
  }, [code]);

  useEffect(() => {
    const off = session.net.onStatus((s) => {
      status.value = s;
      if (s === 'ansluten') {
        const token = loadSession(tokenKey(code)) ?? load(tokenKey(code)) ?? undefined;
        session.client.hello(name, token);
      }
    });
    return () => {
      off();
      session.client.close();
      session.net.close();
    };
  }, [session]);

  const { client } = session;
  const lobby = client.lobby.value;
  const view = client.view.value as BaseView | null;
  const leave = () => go('');
  const extras: Extras = { clock: client.clock.value, seats: lobby?.seats ?? null, lastAuto: client.lastAuto.value, onTakeBack: () => client.takeBack() };

  const banner =
    status.value === 'vard-borta' ? (
      <p class="fel" role="alert">Värden har tappat anslutningen. Partiet fortsätter när värden öppnar rummet igen.</p>
    ) : client.error.value ? (
      <p class="info" role="status">{client.error.value}</p>
    ) : null;

  if (view && lobby?.started) {
    return (
      <GameTable
        game={lobby.game}
        view={view}
        onAct={(a) => client.act(a)}
        extras={extras}
        onLeave={leave}
        onTheme={() => (showThemePicker.value = true)}
        footer={banner}
      />
    );
  }

  if (!lobby) {
    return (
      <div class="sida">
        <div class="topprad">
          <button class="btn btn-ikon" onClick={leave} aria-label="Tillbaka">←</button>
          <h2>Rum {code}</h2>
        </div>
        {banner}
        <p class="status" aria-live="polite">{status.value === 'soker' ? 'Letar efter värden…' : 'Ansluter…'}</p>
        <p class="dampad">Värden måste ha rummet öppet. Det kan ta upp till en halv minut att hitta varandra.</p>
      </div>
    );
  }
  return <Lobby code={code} lobby={lobby} you={client.seat.value} onLeave={leave} banner={banner} />;
}
