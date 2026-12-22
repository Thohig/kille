import { useEffect, useRef, useState } from 'preact/hooks';
import type { AutoNote } from '../net/client';
import type { ClockInfo, SeatInfo } from '../net/protocol';
import { t } from '../i18n';

/** Det värden skickar utöver själva vyn: klocka, platser (AI/bot) och automatiska drag. */
export interface Extras {
  clock: (ClockInfo & { receivedAt: number }) | null;
  seats: SeatInfo[] | null;
  lastAuto: AutoNote | null;
  onTakeBack?: () => void;
}

export const NO_EXTRAS: Extras = { clock: null, seats: null, lastAuto: null };

function useNow(active: boolean, every = 250): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(id);
  }, [active, every]);
  return now;
}

/** Kvarvarande ms för den tidsatta spelaren, räknat i lokal tid. */
export function useTurnLeft(extras: Extras): NonNullable<ClockInfo['turn']> | null {
  const turn = extras.clock?.turn ?? null;
  const now = useNow(!!turn);
  if (!turn || !extras.clock) return null;
  const msLeft = remaining(turn.msLeft, now, extras.clock.receivedAt);
  return { ...turn, msLeft };
}

export function useNextRoundLeft(extras: Extras): number | null {
  const ms = extras.clock?.nextRoundMs ?? null;
  const now = useNow(ms !== null, 500);
  if (ms === null || !extras.clock) return null;
  return remaining(ms, now, extras.clock.receivedAt);
}

/** `now` kan vara äldre än klockan som nyss kom; då har ingen tid gått än. */
function remaining(ms: number, now: number, receivedAt: number): number {
  return Math.max(0, ms - Math.max(0, now - receivedAt));
}

/**
 * Nedräkning för den som har turen. Vibrerar lätt när det är du och tio sekunder återstår.
 * `line` är mobilens tunna linje i zonens överkant: med sekunderna i liten text eller bara upplästa.
 */
export function TurnTimer({ extras, you, nameOf, line }: { extras: Extras; you: string; nameOf: (id: string) => string; line?: 'text' | 'dold' }) {
  const turn = useTurnLeft(extras);
  const vibrated = useRef<string | null>(null);
  const mine = turn?.seat === you;
  const secs = turn ? Math.ceil(turn.msLeft / 1000) : 0;
  useEffect(() => {
    if (!turn || !mine) return;
    const key = `${turn.seat}-${turn.totalMs}-${extras.clock?.receivedAt}`;
    if (secs <= 10 && vibrated.current !== key) {
      vibrated.current = key;
      navigator.vibrate?.(60);
    }
  }, [secs, mine]);
  if (!turn) return null;
  const frac = turn.totalMs ? turn.msLeft / turn.totalMs : 0;
  const label =
    turn.reason === 'disconnected'
      ? t('{name} har tappat anslutningen – AI tar över om {s} s', { name: nameOf(turn.seat), s: secs })
      : mine
        ? t('{s} s kvar', { s: secs })
        : t('{name}: {s} s', { name: nameOf(turn.seat), s: secs });
  // En bruten anslutning är för lång för zonen och står i mitten (LostConnection).
  const hideText = line === 'dold' || (line && turn.reason === 'disconnected');
  return (
    <div class={`timer ${line ? 'timer-linje' : ''} ${secs <= 10 ? 'timer-bradskande' : ''}`} role="timer" aria-live={secs <= 10 && mine ? 'assertive' : 'off'}>
      <div class="timer-spar" aria-hidden="true">
        <div class="timer-fyllning" style={{ transform: `scaleX(${frac})` }} />
      </div>
      <span class={hideText ? 'sr-only' : 'liten'}>{label}</span>
    </div>
  );
}

export function NextRoundIn({ extras, word = 'runda' }: { extras: Extras; word?: string }) {
  const ms = useNextRoundLeft(extras);
  if (ms === null) return null;
  const s = Math.ceil(ms / 1000);
  const text =
    word === 'giv'
      ? t('Nästa giv börjar om {s} s', { s })
      : word === 'runda'
        ? t('Nästa runda börjar om {s} s', { s })
        : `Nästa ${word} börjar om ${s} s`;
  return <p class="dampad liten">{text}</p>;
}

/** Banner när AI:n spelar åt dig. */
export function AiBanner({ extras, you }: { extras: Extras; you: string }) {
  const me = extras.seats?.find((s) => s.id === you);
  if (!me?.ai || !extras.onTakeBack) return null;
  return (
    <div class="info rad tona-in" role="status">
      <span class="vaxer">{t('AI spelar åt dig medan du var borta.')}</span>
      <button class="btn btn-primar" onClick={extras.onTakeBack}>{t('Ta tillbaka')}</button>
    </div>
  );
}

/** Kort notis när värden gjort ett drag automatiskt. */
export function AutoNoteText({ extras, nameOf, you }: { extras: Extras; nameOf: (id: string) => string; you: string }) {
  const a = extras.lastAuto;
  const now = useNow(!!a, 1000);
  if (!a || now - a.at > 5000) return null;
  const mine = a.seat === you;
  const name = mine ? '' : nameOf(a.seat);
  const text =
    a.reason === 'timeout'
      ? mine
        ? t('Tiden gick ut – draget gjordes automatiskt åt dig.')
        : t('Tiden gick ut – draget gjordes automatiskt åt {name}.', { name })
      : a.reason === 'disconnected'
        ? mine
          ? t('Du tappade anslutningen – AI tog över.')
          : t('{name} tappade anslutningen – AI tog över.', { name })
        : mine
          ? t('AI spelade åt dig.')
          : t('AI spelade åt {name}.', { name });
  return <p class="dampad liten tona-in">{text}</p>;
}

export function isAi(extras: Extras, id: string): boolean {
  return !!extras.seats?.find((s) => s.id === id)?.ai;
}
export function isBot(extras: Extras, id: string): boolean {
  return extras.seats?.find((s) => s.id === id)?.kind === 'bot';
}

export const TIMER_OPTIONS = [
  { value: 0, label: t('Ingen timer') },
  { value: 15, label: t('{n} sekunder', { n: 15 }) },
  { value: 30, label: t('{n} sekunder', { n: 30 }) },
  { value: 60, label: t('{n} sekunder', { n: 60 }) },
];

export function TimerSelect({ value, onChange, disabled }: { value: number; onChange?: (v: number) => void; disabled?: boolean }) {
  return (
    <label class="falt">
      <span>{t('Tid per drag')}</span>
      <select disabled={disabled || !onChange} value={value} onChange={(e) => onChange?.(Number((e.target as HTMLSelectElement).value))}>
        {TIMER_OPTIONS.map((o) => (
          <option value={o.value} key={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}
