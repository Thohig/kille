import { useEffect, useState } from 'preact/hooks';
import { getGame, type GameId } from '../games';
import { pick, t } from '../i18n';
import { personalityLabel } from '../net/host';
import type { HostSettings, LobbyInfo } from '../net/protocol';
import { TimerSelect } from './Extras';
import { GamePicker } from './GamePicker';
import type { HostControls } from './hostControls';
import { RulesFor } from './RulesFor';
import { showThemePicker } from './router';
import { loadRules, saveGameChoice, saveRules } from './Setup';
import { playerRange, tableTitle } from './texts';

/** Bordskoden vid snabbbord är parkerad: rutan med kod och länk visas bara under utveckling (npm run dev). */
export const QUICK_CODE_PARKED = !import.meta.env.DEV;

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
      <span>{t('Ditt namn')}</span>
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
  /** En åskådare sätter sig (snabbbord i lobbyn efter ett parti). */
  onTakeSeat?: () => void;
  banner?: preact.ComponentChildren;
}

function formatWait(seconds: number | null): string {
  if (seconds === null) return '…';
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Snabbbordets omröstning: redo att börja, och hur många botar. */
function QuickVotePanel({ lobby, you, controls, seconds, onTakeSeat }: { lobby: LobbyInfo; you?: string | null; controls?: HostControls; seconds: number | null; onTakeSeat?: () => void }) {
  const v = lobby.vote;
  const max = lobby.maxSeats ?? getGame(lobby.game).maxPlayers;
  const me = lobby.seats.find((s) => s.id === you);
  const humans = lobby.seats.filter((s) => s.kind === 'human' && !s.left).length;
  // Det senast valda antalet visas direkt, så att snabba klick räknar vidare från det och inte från
  // det servern senast bekräftade.
  const [picked, setPicked] = useState<number | null>(null);
  const confirmed = me?.wantBots ?? null;
  useEffect(() => {
    if (picked !== null && confirmed === picked) setPicked(null);
  }, [confirmed]);
  if (!v) return null;
  const mine = Math.min(v.maxBots, picked ?? confirmed ?? v.maxBots);
  const setBots = (n: number) => {
    const next = Math.max(0, Math.min(v.maxBots, n));
    setPicked(next);
    controls?.vote({ bots: next });
  };
  return (
    <section class="kort-ruta omrostning" aria-live="polite">
      <p class="dampad liten" style="text-align:center">{t('{game} · {max} platser', { game: getGame(lobby.game).name, max })}</p>
      {me ? (
        <>
          <button class={`btn btn-bred ${me.ready ? 'btn-diskret' : 'btn-primar'}`} aria-pressed={!!me.ready} onClick={() => controls?.vote({ ready: !me.ready })}>
            {me.ready ? t('Du är redo · ångra') : t('Redo att börja')}
          </button>
          <p class="rostlage">
            {t(v.needed === 1 ? '{ready} av {voters} redo · {needed} behövs' : '{ready} av {voters} redo · {needed} behövs för att börja', { ready: v.ready, voters: v.voters, needed: v.needed })}
          </p>
          <div class="botval">
            <span>{t('Botar du vill ha')}</span>
            <div class="stegare">
              <button class="btn btn-ikon" aria-label={t('Färre botar')} disabled={mine <= 0} onClick={() => setBots(mine - 1)}>−</button>
              <output aria-live="polite">{mine}</output>
              <button class="btn btn-ikon" aria-label={t('Fler botar')} disabled={mine >= v.maxBots} onClick={() => setBots(mine + 1)}>+</button>
            </div>
          </div>
        </>
      ) : (
        <>
          <p class="rostlage">{t('{ready} av {voters} redo', { ready: v.ready, voters: v.voters })}</p>
          {onTakeSeat && humans < max && (
            <button class="btn btn-primar btn-bred" onClick={onTakeSeat}>{t('Sätt dig vid bordet')}</button>
          )}
        </>
      )}
      <p class="dampad liten" style="text-align:center">
        {t('Partiet får {bots} ({total} spelare)', { bots: v.bots === 0 ? t('inga botar') : v.bots === 1 ? t('1 bot') : pick(`${v.bots} botar`, `${v.bots} bots`), total: humans + v.bots })}
        {v.minBots > 0 && t(', minst {n} för att det ska gå att spela', { n: v.minBots })}
        {t('. Det börjar när över hälften är redo, och senast om {time}.', { time: formatWait(seconds) })}
      </p>
    </section>
  );
}

export function Lobby({ code, kind = 'rum', lobby, you, controls, onLeave, onLeaveTable, onTakeSeat, banner }: LobbyProps) {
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
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Kille', text: t('Spela Kille med mig!'), url: link });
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
        <button class="btn btn-ikon" onClick={onLeave} aria-label={t('Tillbaka till startsidan')}>←</button>
        <h2>{lobby.quick ? t('Snabbspel') : t('Lobby')}</h2>
        <button class="btn btn-ikon" onClick={() => (showThemePicker.value = true)} aria-label={t('Välj kortlek')}>⚙︎</button>
      </div>
      {lobby.tableName && <p class="dampad" style="text-align:center">{tableTitle(lobby.tableName, code)}</p>}
      {banner}
      {lobby.quick && <QuickVotePanel lobby={lobby} you={you} controls={controls} seconds={seconds} onTakeSeat={onTakeSeat} />}
      {lobby.open && !lobby.quick && (
        <p class="info">{t('Öppet bord: det syns på startsidan, så att vem som helst kan sätta sig. Alla får ett slumpat namn.')}</p>
      )}
      {!(lobby.quick && QUICK_CODE_PARKED) && <section class="kort-ruta">
        <p class="dampad liten" style="text-align:center">{kind === 'bord' ? t('Bordskod') : t('Rumskod')}</p>
        <p class="kod">{code}</p>
        <div class="lank">
          <input type="text" readOnly value={link} aria-label={kind === 'bord' ? t('Länk till bordet') : t('Länk till rummet')} onFocus={(e) => (e.target as HTMLInputElement).select()} />
          <button class="btn btn-primar" onClick={copy}>{copied ? t('Kopierad!') : t('Dela')}</button>
        </div>
      </section>}

      {!lobby.quick && <GamePicker value={lobby.game} onChange={isHost ? onGame : undefined} />}

      <section class="kort-ruta">
        <h3>{t('Spelare ({n}/{max})', { n: lobby.seats.length, max })}</h3>
        <ul class="platser">
          {lobby.seats.map((s) => (
            <li class="plats" key={s.id}>
              <span class={`prick ${s.connected ? '' : 'av'}`} title={s.connected ? t('Ansluten') : t('Inte ansluten')} />
              <span class="namn">
                {s.name}
                {s.id === you && t(' (du)')}
              </span>
              {s.isHost && <span class="etikett etikett-giv">{t('Värd')}</span>}
              {s.kind === 'bot' && <span class="etikett etikett-bot">{t('Bot · {personality}', { personality: personalityLabel(s.personality) })}</span>}
              {s.left && <span class="etikett etikett-bot">{t('Lämnade')}</span>}
              {lobby.quick && s.ready && <span class="etikett etikett-giv">{t('Redo')}</span>}
              {isHost && !s.isHost && (
                <button class="btn btn-ikon" aria-label={t('Ta bort {name}', { name: s.name })} onClick={() => controls?.removeSeat(s.id)}>✕</button>
              )}
            </li>
          ))}
        </ul>
        {isHost && (
          <button class="btn btn-diskret" disabled={lobby.seats.length >= max} onClick={() => controls?.addBot()}>{t('+ Fyll tom plats med bot')}</button>
        )}
        {!lobby.quick && <p class="dampad liten">{t('{game} spelas av {players}.', { game: def.name, players: playerRange(def) })}</p>}
      </section>

      {lobby.quick ? (
        <p class="dampad liten">{t('Fasta regler: standardregler, 30 sekunder per drag och AI som tar över för den som är borta.')}</p>
      ) : (
        <section class="kort-ruta">
          <TimerSelect value={lobby.settings.turnSeconds} onChange={isHost ? (v) => onSettings({ turnSeconds: v }) : undefined} />
          <label class="kryss">
            <input type="checkbox" disabled={!isHost} checked={lobby.settings.takeover} onChange={(e) => onSettings({ takeover: (e.target as HTMLInputElement).checked })} />
            <span>{t('AI tar över för den som är inaktiv eller tappar anslutningen')}</span>
          </label>
        </section>
      )}

      {!lobby.quick && <RulesFor game={lobby.game} rules={lobby.rules} onChange={isHost ? onRules : undefined} />}

      {lobby.quick ? null : isHost ? (
        <button class="btn btn-primar btn-bred" disabled={!canStart} onClick={() => controls?.start()}>
          {lobby.seats.length < def.minPlayers
            ? t('Väntar på spelare (minst {n})…', { n: def.minPlayers })
            : lobby.seats.length > def.maxPlayers
              ? t('För många spelare (högst {n})', { n: def.maxPlayers })
              : t('Starta {game} ({n} spelare)', { game: def.name, n: lobby.seats.length })}
        </button>
      ) : (
        <p class="dampad" style="text-align:center">{t('Väntar på att värden startar…')}</p>
      )}
      {onLeaveTable && you && (
        <button class="btn btn-diskret btn-bred" onClick={onLeaveTable}>{t('Lämna bordet')}</button>
      )}
    </div>
  );
}
