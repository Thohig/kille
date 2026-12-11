import { signal, useSignal } from '@preact/signals';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { personalityLabel } from '../net/host';
import { GameClient } from '../net/client';
import { GameHost } from '../net/host';
import { createLocalLink } from '../net/local';
import type { LobbyInfo } from '../net/protocol';
import { newRoomCode, openClientRoom, openHostRoom, type ClientStatus } from '../net/webrtc';
import { RulesEditor } from './RulesEditor';
import { go, showThemePicker } from './router';
import { loadRules, saveRules } from './Setup';
import { load, loadName, loadSession, save, saveName, saveSession } from './storage';
import { Table } from './Table';

const hostKey = (code: string) => `kille.rum.${code}`;
const tokenKey = (code: string) => `kille.token.${code}`;

/** "Skapa rum": namn, sedan skapas rummet och värden sparas. */
export function CreateRoom() {
  const [name, setName] = useState(loadName());
  const create = () => {
    const code = newRoomCode();
    saveName(name);
    const host = new GameHost({ storageKey: hostKey(code) });
    host.addHuman(name, true);
    host.setRules(loadRules());
    host.dispose();
    go(`rum=${code}`);
  };
  return (
    <div class="sida">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={() => go('')} aria-label="Tillbaka">←</button>
        <h2>Skapa rum</h2>
      </div>
      <NameField value={name} onInput={setName} />
      <p class="dampad">Du blir värd. Din webbläsare håller partiet, så låt fliken vara öppen medan ni spelar.</p>
      <button class="btn btn-primar btn-bred" disabled={!name.trim()} onClick={create}>Skapa rum</button>
    </div>
  );
}

export function JoinRoom() {
  const [code, setCode] = useState('');
  const parsed = (/rum=([A-Za-z0-9]+)/.exec(code)?.[1] ?? code).trim().toUpperCase();
  const valid = /^[A-Z0-9]{4,12}$/.test(parsed);
  return (
    <div class="sida">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={() => go('')} aria-label="Tillbaka">←</button>
        <h2>Gå med i rum</h2>
      </div>
      <label class="falt">
        <span>Rumskod eller länk</span>
        <input type="text" value={code} autoCapitalize="characters" autoComplete="off" placeholder="T.ex. K7PQ2M" onInput={(e) => setCode((e.target as HTMLInputElement).value)} />
      </label>
      <button class="btn btn-primar btn-bred" disabled={!valid} onClick={() => go(`rum=${parsed}`)}>Gå med</button>
    </div>
  );
}

function NameField({ value, onInput }: { value: string; onInput: (v: string) => void }) {
  return (
    <label class="falt">
      <span>Ditt namn</span>
      <input type="text" value={value} maxLength={20} autoComplete="nickname" onInput={(e) => onInput((e.target as HTMLInputElement).value)} />
    </label>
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
    return { host, client, net, tick };
  }, [code]);

  useEffect(() => () => {
    session.net.close();
    session.client.close();
    session.host.dispose();
  }, [session]);

  const { host, client } = session;
  void session.tick.value;
  const lobby = client.lobby.value;
  const view = client.view.value;
  const leave = () => go('');

  if (view && lobby?.started) {
    return (
      <Table
        view={view}
        onAct={(a) => client.act(a)}
        host={{ nextRound: () => host.nextRound(), restart: () => host.restart() }}
        bots={new Set(lobby.seats.filter((s) => s.kind === 'bot').map((s) => s.id))}
        onLeave={leave}
        onTheme={() => (showThemePicker.value = true)}
        footer={
          view.phase === 'gameOver' && (
            <button class="btn btn-diskret" onClick={() => host.backToLobby()}>Tillbaka till lobbyn</button>
          )
        }
      />
    );
  }
  if (!lobby) return <div class="sida"><p class="dampad">Öppnar rummet…</p></div>;
  return (
    <Lobby
      code={code}
      lobby={lobby}
      isHost
      onAddBot={() => host.addBot()}
      onRemove={(id) => host.removeSeat(id)}
      onRules={(r) => {
        host.setRules(r);
        saveRules(host.rules);
      }}
      onStart={host.canStart() ? () => host.start() : undefined}
      onLeave={leave}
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
  const view = client.view.value;
  const leave = () => go('');

  const banner =
    status.value === 'vard-borta' ? (
      <p class="fel" role="alert">Värden har tappat anslutningen. Partiet fortsätter när värden öppnar rummet igen.</p>
    ) : client.error.value ? (
      <p class="info" role="status">{client.error.value}</p>
    ) : null;

  if (view && lobby?.started) {
    return (
      <Table
        view={view}
        onAct={(a) => client.act(a)}
        bots={new Set(lobby.seats.filter((s) => s.kind === 'bot').map((s) => s.id))}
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
  return <Lobby code={code} lobby={lobby} isHost={false} you={client.seat.value} onLeave={leave} banner={banner} />;
}

interface LobbyProps {
  code: string;
  lobby: LobbyInfo;
  isHost: boolean;
  you?: string | null;
  onAddBot?: () => void;
  onRemove?: (id: string) => void;
  onRules?: (r: Parameters<NonNullable<Parameters<typeof RulesEditor>[0]['onChange']>>[0]) => void;
  onStart?: () => void;
  onLeave: () => void;
  banner?: preact.ComponentChildren;
}

function Lobby({ code, lobby, isHost, you, onAddBot, onRemove, onRules, onStart, onLeave, banner }: LobbyProps) {
  const link = `${location.origin}${location.pathname}#rum=${code}`;
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Kille', text: 'Spela Kille med mig!', url: link });
      else {
        await navigator.clipboard.writeText(link);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* avbrutet */
    }
  };

  return (
    <div class="sida">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={onLeave} aria-label="Lämna rummet">←</button>
        <h2>Lobby</h2>
        <button class="btn btn-ikon" onClick={() => (showThemePicker.value = true)} aria-label="Välj kortlek">⚙︎</button>
      </div>
      {banner}
      <section class="kort-ruta">
        <p class="dampad liten" style="text-align:center">Rumskod</p>
        <p class="kod">{code}</p>
        <div class="lank">
          <input type="text" readOnly value={link} aria-label="Länk till rummet" onFocus={(e) => (e.target as HTMLInputElement).select()} />
          <button class="btn btn-primar" onClick={copy}>{copied ? 'Kopierad!' : 'Dela'}</button>
        </div>
      </section>

      <section class="kort-ruta">
        <h3>Spelare ({lobby.seats.length}/10)</h3>
        <ul class="platser">
          {lobby.seats.map((s) => (
            <li class="plats" key={s.id}>
              <span class={`prick ${s.connected ? '' : 'av'}`} title={s.connected ? 'Ansluten' : 'Inte ansluten'} />
              <span class="namn">
                {s.name}
                {s.id === you && ' (du)'}
              </span>
              {s.isHost && <span class="etikett etikett-giv">Värd</span>}
              {s.kind === 'bot' && <span class="etikett etikett-bot">Bot · {personalityLabel(s.personality)}</span>}
              {isHost && !s.isHost && (
                <button class="btn btn-ikon" aria-label={`Ta bort ${s.name}`} onClick={() => onRemove?.(s.id)}>✕</button>
              )}
            </li>
          ))}
        </ul>
        {isHost && (
          <button class="btn btn-diskret" disabled={lobby.seats.length >= 10} onClick={onAddBot}>+ Fyll tom plats med bot</button>
        )}
      </section>

      <RulesEditor rules={lobby.rules} onChange={isHost ? onRules : undefined} />

      {isHost ? (
        <button class="btn btn-primar btn-bred" disabled={!onStart} onClick={onStart}>
          {lobby.seats.length < 2 ? 'Väntar på spelare…' : `Starta (${lobby.seats.length} spelare)`}
        </button>
      ) : (
        <p class="dampad" style="text-align:center">Väntar på att värden startar…</p>
      )}
    </div>
  );
}
