// Bord på servern (#bord=KOD). Partiet körs i bordstjänsten; den här fliken är
// bara en klient, även för värden. Värdens knappar skickas som kommandon.
import { useSignal } from '@preact/signals';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { BaseView } from '../games';
import { pick, t, translateMessage } from '../i18n';
import { GameClient } from '../net/client';
import { openTable, type TableStatus } from '../net/ws';
import type { Extras } from './Extras';
import { GameTable } from './GameTable';
import { commandControls } from './hostControls';
import { Lobby, NameField, savingControls } from './Lobby';
import { go, showThemePicker } from './router';
import { BORD_URL, openTableKey, tableTokenKey } from './server';
import { tableTitle } from './texts';
import { load, loadName, loadSession, remove, save, saveName, saveSession } from './storage';

export function TableScreen({ code }: { code: string }) {
  const [name, setName] = useState(loadName());
  // Vid öppna bord ger tjänsten namnet, och med en token har man redan en plats.
  const [named, setNamed] = useState(() => !!loadName() || !!loadSession(openTableKey(code)) || !!loadSession(tableTokenKey(code)));
  if (!BORD_URL) {
    return (
      <Page code={code}>
        <p class="info">{t('Bord på servern finns inte i den här versionen av Kille. Be den som bjöd in dig att skapa ett rum i stället.')}</p>
      </Page>
    );
  }
  if (!named) {
    return (
      <Page code={code}>
        <NameField value={name} onInput={setName} />
        <button class="btn btn-primar btn-bred" disabled={!name.trim()} onClick={() => (saveName(name), setNamed(true))}>{t('Gå med')}</button>
      </Page>
    );
  }
  return <TableView code={code} name={name.trim() || pick('Spelare', 'Player')} url={BORD_URL} />;
}

function Page({ code, children }: { code: string; children: preact.ComponentChildren }) {
  return (
    <div class="sida">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={() => go('')} aria-label={t('Tillbaka')}>←</button>
        <h2>{t('Bord {code}', { code })}</h2>
      </div>
      {children}
    </div>
  );
}

const STATUS_TEXT: Partial<Record<TableStatus, string>> = {
  tappad: t('Anslutningen bröts. Försöker igen…'),
  'server-borta': t('Servern svarar inte. Försöker igen…'),
};

function TableView({ code, name, url }: { code: string; name: string; url: string }) {
  const status = useSignal<TableStatus>('ansluter');
  const [newHost, setNewHost] = useState(false);
  const session = useMemo(() => {
    const conn = openTable(url, code);
    const client = new GameClient(conn.link, (token) => {
      saveSession(tableTokenKey(code), token);
      save(tableTokenKey(code), token);
    });
    return { conn, client, controls: commandControls(client) };
  }, [code, url]);

  useEffect(() => {
    const off = session.conn.onStatus((s) => {
      status.value = s;
      if (s === 'ansluten') {
        // sessionStorage först, så att två flikar i samma webbläsare blir två spelare.
        const token = loadSession(tableTokenKey(code)) ?? load(tableTokenKey(code)) ?? undefined;
        session.client.hello(name, token);
      }
    });
    return () => {
      off();
      session.client.close();
    };
  }, [session]);

  const { client, controls } = session;
  const lobby = client.lobby.value;
  const view = client.view.value as BaseView | null;
  const you = client.seat.value;
  const isHost = !!lobby?.seats.some((s) => s.id === you && s.isHost);

  // "Du är värd nu" när värdskapet flyttar hit (inte för den som skapade bordet).
  const wasHost = useRef<boolean | null>(null);
  const hasLobby = !!lobby;
  useEffect(() => {
    if (!hasLobby || !you) return;
    if (wasHost.current === false && isHost) setNewHost(true);
    wasHost.current = isHost;
  }, [isHost, hasLobby, you]);
  // Egen effekt för att dölja beskedet: lobbyn ändras vid varje drag, och det får inte stoppa timern.
  useEffect(() => {
    if (!newHost) return;
    const t = setTimeout(() => setNewHost(false), 8000);
    return () => clearTimeout(t);
  }, [newHost]);

  // Varningen innan bordet stängs för att det är gammalt. Räknas ned en gång i minuten.
  const closing = client.closing.value;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!closing) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, [closing]);
  const minutesLeft = closing ? Math.max(1, Math.ceil((closing.closesAt - now) / 60_000)) : null;

  const leave = () => go('');
  const leaveTable = () => {
    const playing = lobby?.started;
    // Vid öppna bord kan man titta på och ta en ledig plats när partiet är slut (se takeSeat).
    const text = !playing
      ? t('Lämna bordet?')
      : lobby?.open
        ? t('Lämna bordet? AI:n spelar resten av partiet åt dig. Du kan titta på och ta en ledig plats igen när partiet är slut.')
        : t('Lämna bordet? AI:n spelar resten av partiet åt dig, och du kan inte komma tillbaka till platsen.');
    if (!confirm(text)) return;
    client.leave();
    remove(tableTokenKey(code));
    try {
      sessionStorage.removeItem(tableTokenKey(code));
    } catch {
      /* ignoreras */
    }
    go('');
  };

  if (status.value === 'saknas') {
    return (
      <Page code={code}>
        {client.error.value && <p class="info">{translateMessage(client.error.value)}</p>}
        <p class="fel" role="alert">{t('Bordet finns inte längre. Det kan ha stängts eller aldrig funnits.')}</p>
        <button class="btn btn-primar btn-bred" onClick={() => go('ga-med')}>{t('Gå med i ett annat')}</button>
      </Page>
    );
  }

  const refusal = status.value === 'nekad' ? session.conn.refusal() : null;
  const statusText = refusal ? `${translateMessage(refusal)} ${t('Försöker igen…')}` : STATUS_TEXT[status.value];
  const banner = statusText ? (
    <p class="fel" role="alert">{statusText}</p>
  ) : closing && minutesLeft !== null ? (
    <p class="fel" role="alert">
      {t('Bordet stängs om {time}, eftersom det har funnits i {hours} timmar.', { time: minutesLeft === 1 ? t('en minut') : pick(`${minutesLeft} minuter`, `${minutesLeft} minutes`), hours: closing.maxAgeHours })}
    </p>
  ) : newHost ? (
    <p class="info" role="status">{t('Du är värd nu.')} {lobby?.started ? t('Du kan ta partiet tillbaka till lobbyn när det är slut.') : t('Du styr lobbyn och startar partiet.')}</p>
  ) : client.error.value ? (
    <p class="info" role="status">{translateMessage(client.error.value)}</p>
  ) : lobby?.started && client.welcomed.value && !you ? (
    <p class="dampad liten">{t('Du tittar på partiet.')}</p>
  ) : null;

  const extras: Extras = { clock: client.clock.value, seats: lobby?.seats ?? null, lastAuto: client.lastAuto.value, onTakeBack: () => client.takeBack() };

  // Vid öppna bord kan en åskådare ta en bots plats när partiet är slut.
  const canTakeSeat = !you && !!lobby?.open && view?.phase === 'gameOver' && lobby.seats.some((s) => s.kind === 'bot' || s.left);

  if (view && lobby?.started) {
    return (
      <GameTable
        game={lobby.game}
        view={view}
        onAct={you ? (a) => client.act(a) : undefined}
        // På servern får alla spelare gå vidare till nästa runda och spela igen.
        host={you ? controls : null}
        extras={extras}
        onLeave={leave}
        onTheme={() => (showThemePicker.value = true)}
        footer={
          <>
            {lobby.tableName && <p class="dampad liten">{tableTitle(lobby.tableName, code)}</p>}
            {banner}
            {view.phase === 'gameOver' && isHost && (
              <button class="btn btn-diskret" onClick={() => controls.backToLobby()}>{t('Tillbaka till lobbyn')}</button>
            )}
            {canTakeSeat && (
              <button class="btn btn-primar" onClick={() => client.takeSeat()}>{t('Ta en bots plats i nästa parti')}</button>
            )}
            {you && (
              <button class="btn btn-diskret" onClick={leaveTable}>{t('Lämna bordet')}</button>
            )}
          </>
        }
      />
    );
  }

  if (!lobby) {
    return (
      <Page code={code}>
        {banner}
        <p class="status" aria-live="polite">{t('Ansluter till bordet…')}</p>
      </Page>
    );
  }
  return (
    <Lobby
      code={code}
      kind="bord"
      lobby={lobby}
      you={you}
      controls={savingControls(controls, lobby)}
      onLeave={leave}
      onLeaveTable={leaveTable}
      onTakeSeat={() => client.takeSeat()}
      banner={banner}
    />
  );
}
