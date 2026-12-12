import { useEffect, useState } from 'preact/hooks';
import { getGame, type GameId } from '../games';
import { personalityLabel } from '../net/host';
import type { HostSettings, LobbyInfo } from '../net/protocol';
import { TimerSelect } from './Extras';
import { GamePicker } from './GamePicker';
import type { HostControls } from './hostControls';
import { RulesFor } from './RulesFor';
import { showThemePicker } from './router';
import { loadRules, saveGameChoice, saveRules } from './Setup';
import { playerRange } from './texts';

/**
 * Värdens kontroller som också sparar valen lokalt: spelet, och husreglerna
 * per spel. Ett nytt spel får husreglerna som sparades för det senast.
 */
export function savingControls(controls: HostControls, lobby: LobbyInfo): HostControls {
  return {
    ...controls,
    setGame: (g) => {
      controls.setGame(g);
      saveGameChoice(g);
      controls.setRules(loadRules(g));
    },
    setRules: (r) => {
      controls.setRules(r);
      saveRules(lobby.game, { ...(lobby.rules as object), ...r });
    },
  };
}

/**
 * Sekunder kvar tills snabbbordet startar. `startsInMs` gäller när lobbyn skickades, så
 * nedräkningen fortsätter lokalt och börjar om varje gång lobbyn kommer på nytt.
 */
function useCountdown(lobby: LobbyInfo): number | null {
  const ms = lobby.startsInMs ?? null;
  const [deadline, setDeadline] = useState<number | null>(null);
  const [, setNow] = useState(0);
  useEffect(() => setDeadline(ms === null ? null : Date.now() + ms), [lobby]);
  useEffect(() => {
    if (deadline === null) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [deadline]);
  if (deadline === null) return ms === null ? null : Math.ceil(ms / 1000);
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

export function NameField({ value, onInput }: { value: string; onInput: (v: string) => void }) {
  return (
    <label class="falt">
      <span>Ditt namn</span>
      <input type="text" value={value} maxLength={20} autoComplete="nickname" onInput={(e) => onInput((e.target as HTMLInputElement).value)} />
    </label>
  );
}


interface LobbyProps {
  code: string;
  /** Rum i fliken (#rum=) eller bord på servern (#bord=). */
  kind?: 'rum' | 'bord';
  lobby: LobbyInfo;
  you?: string | null;
  /** Värdens kontroller. Knapparna visas bara om din plats är värd. */
  controls?: HostControls;
  onLeave: () => void;
  /** Lämna platsen för gott (bara bord). */
  onLeaveTable?: () => void;
  banner?: preact.ComponentChildren;
}

export function Lobby({ code, kind = 'rum', lobby, you, controls, onLeave, onLeaveTable, banner }: LobbyProps) {
  const def = getGame(lobby.game);
  // Värd är den vars plats har isHost i lobbyn, så knapparna följer med om värdskapet flyttar.
  const isHost = !!controls && lobby.seats.some((s) => s.id === you && s.isHost);
  const canStart = !lobby.started && lobby.seats.length >= def.minPlayers && lobby.seats.length <= def.maxPlayers;
  const max = lobby.maxSeats ?? def.maxPlayers;
  const seconds = useCountdown(lobby);
  const onGame = isHost ? (g: GameId) => controls.setGame(g) : undefined;
  const onRules = isHost ? (r: Record<string, unknown>) => controls.setRules(r) : undefined;
  const onSettings = (st: Partial<HostSettings>) => isHost && controls.setSettings(st);
  const link = `${location.origin}${location.pathname}#${kind}=${code}`;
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
        <button class="btn btn-ikon" onClick={onLeave} aria-label="Tillbaka till startsidan">←</button>
        <h2>{lobby.quick ? 'Snabbspel' : 'Lobby'}</h2>
        <button class="btn btn-ikon" onClick={() => (showThemePicker.value = true)} aria-label="Välj kortlek">⚙︎</button>
      </div>
      {banner}
      {lobby.quick && (
        <section class="kort-ruta" aria-live="polite">
          <p class="dampad liten" style="text-align:center">{getGame(lobby.game).name} · {max} platser</p>
          <p class="nedrakning">{seconds === null ? '…' : `${seconds} s`}</p>
          <p class="dampad liten" style="text-align:center">
            Partiet startar när tiden är ute eller alla platser är tagna. Tomma platser fylls med botar.
          </p>
        </section>
      )}
      {lobby.open && !lobby.quick && (
        <p class="info">Öppet bord: det syns på startsidan, så att vem som helst kan sätta sig. Alla får ett slumpat namn.</p>
      )}
      <section class="kort-ruta">
        <p class="dampad liten" style="text-align:center">{kind === 'bord' ? 'Bordskod' : 'Rumskod'}</p>
        <p class="kod">{code}</p>
        <div class="lank">
          <input type="text" readOnly value={link} aria-label={kind === 'bord' ? 'Länk till bordet' : 'Länk till rummet'} onFocus={(e) => (e.target as HTMLInputElement).select()} />
          <button class="btn btn-primar" onClick={copy}>{copied ? 'Kopierad!' : 'Dela'}</button>
        </div>
      </section>

      {!lobby.quick && <GamePicker value={lobby.game} onChange={isHost ? onGame : undefined} />}

      <section class="kort-ruta">
        <h3>Spelare ({lobby.seats.length}/{max})</h3>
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
              {s.left && <span class="etikett etikett-bot">Lämnade</span>}
              {isHost && !s.isHost && (
                <button class="btn btn-ikon" aria-label={`Ta bort ${s.name}`} onClick={() => controls?.removeSeat(s.id)}>✕</button>
              )}
            </li>
          ))}
        </ul>
        {isHost && (
          <button class="btn btn-diskret" disabled={lobby.seats.length >= max} onClick={() => controls?.addBot()}>+ Fyll tom plats med bot</button>
        )}
        {!lobby.quick && <p class="dampad liten">{def.name} spelas av {playerRange(def)}.</p>}
      </section>

      {lobby.quick ? (
        <p class="dampad liten">Fasta regler: standardregler, 30 sekunder per drag och AI som tar över för den som är borta.</p>
      ) : (
        <section class="kort-ruta">
          <TimerSelect value={lobby.settings.turnSeconds} onChange={isHost ? (v) => onSettings({ turnSeconds: v }) : undefined} />
          <label class="kryss">
            <input type="checkbox" disabled={!isHost} checked={lobby.settings.takeover} onChange={(e) => onSettings({ takeover: (e.target as HTMLInputElement).checked })} />
            <span>AI tar över för den som är inaktiv eller tappar anslutningen</span>
          </label>
        </section>
      )}

      {!lobby.quick && <RulesFor game={lobby.game} rules={lobby.rules} onChange={isHost ? onRules : undefined} />}

      {lobby.quick ? null : isHost ? (
        <button class="btn btn-primar btn-bred" disabled={!canStart} onClick={() => controls?.start()}>
          {lobby.seats.length < def.minPlayers
            ? `Väntar på spelare (minst ${def.minPlayers})…`
            : lobby.seats.length > def.maxPlayers
              ? `För många spelare (högst ${def.maxPlayers})`
              : `Starta ${def.name} (${lobby.seats.length} spelare)`}
        </button>
      ) : (
        <p class="dampad" style="text-align:center">Väntar på att värden startar…</p>
      )}
      {onLeaveTable && you && (
        <button class="btn btn-diskret btn-bred" onClick={onLeaveTable}>Lämna bordet</button>
      )}
    </div>
  );
}
