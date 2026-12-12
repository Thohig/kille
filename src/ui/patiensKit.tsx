import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { pick, t } from '../i18n';
import { go, showThemePicker } from './router';
import { load, save } from './storage';

// Det som alla patienser delar: sparat parti, ångra, statistik, dagens giv,
// kortstorlek efter bredd och ramen runt bordet.

const MAX_UNDO = 300;

const movesText = (n: number) => pick(`${n} drag`, n === 1 ? '1 move' : `${n} moves`);

interface Saved<S> {
  state: S;
  history: S[];
  /** Datumet för dagens giv, annars null. */
  daily: string | null;
}

export interface Stats {
  played: number;
  won: number;
  streak: number;
  bestStreak: number;
}

interface Base {
  moves: number;
  won: boolean;
}

export interface PatienceDef<S> {
  /** Nyckel i localStorage och i fröet för dagens giv, t.ex. "harpan" eller "spindel-2". */
  key: string;
  create(seed: number | string): S;
  isState(x: unknown): x is S;
}

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const gameKey = (k: string) => `kille.patiens.${k}`;
const statsKey = (k: string) => `kille.patiens.${k}.statistik`;

function newDeal<S>(def: PatienceDef<S>, daily: boolean): Saved<S> {
  const date = today();
  const seed = daily ? `${def.key}-${date}` : (Math.random() * 2 ** 32) | 0;
  return { state: def.create(seed), history: [], daily: daily ? date : null };
}

function loadSaved<S>(def: PatienceDef<S>): Saved<S> {
  try {
    const raw = JSON.parse(load(gameKey(def.key)) ?? 'null') as Saved<S> | null;
    if (raw && def.isState(raw.state) && Array.isArray(raw.history) && raw.history.every((h) => def.isState(h))) {
      return { state: raw.state, history: raw.history, daily: typeof raw.daily === 'string' ? raw.daily : null };
    }
  } catch {
    /* ett trasigt sparat parti ger en ny giv */
  }
  return newDeal(def, false);
}

function loadStats(key: string): Stats {
  try {
    const s = JSON.parse(load(statsKey(key)) ?? 'null') as Stats | null;
    if (s && typeof s.played === 'number') return s;
  } catch {
    /* ignoreras */
  }
  return { played: 0, won: 0, streak: 0, bestStreak: 0 };
}

const addWin = (st: Stats): Stats => {
  const streak = st.streak + 1;
  return { played: st.played + 1, won: st.won + 1, streak, bestStreak: Math.max(st.bestStreak, streak) };
};

export function usePatience<S extends Base>(def: PatienceDef<S>) {
  const [saved, setSaved] = useState<Saved<S>>(() => loadSaved(def));
  const [stats, setStats] = useState<Stats>(() => loadStats(def.key));
  useEffect(() => save(gameKey(def.key), JSON.stringify(saved)), [saved, def.key]);
  useEffect(() => save(statsKey(def.key), JSON.stringify(stats)), [stats, def.key]);
  const { state, history, daily } = saved;

  return {
    state,
    history,
    daily,
    stats,
    /** Nytt läge som kan ångras. */
    commit(next: S) {
      setSaved((s) => ({ ...s, state: next, history: [...s.history, s.state].slice(-MAX_UNDO) }));
      if (next.won && !state.won) setStats(addWin);
    },
    /** Nytt läge utan ett eget steg att ångra (för uppläggning kort för kort). */
    replace(next: S) {
      setSaved((s) => ({ ...s, state: next }));
      if (next.won && !state.won) setStats(addWin);
    },
    /** Spara nuvarande läge som ett steg att ångra till. */
    checkpoint() {
      setSaved((s) => ({ ...s, history: [...s.history, s.state].slice(-MAX_UNDO) }));
    },
    undo() {
      setSaved((s) => (s.history.length ? { ...s, state: s.history[s.history.length - 1], history: s.history.slice(0, -1) } : s));
    },
    deal(isDaily: boolean) {
      // Ett påbörjat parti som inte gick ut räknas som förlorat.
      if (state.moves > 0 && !state.won) setStats((st) => ({ ...st, played: st.played + 1, streak: 0 }));
      setSaved(newDeal(def, isDaily));
    },
  };
}

export type Patience<S extends Base> = ReturnType<typeof usePatience<S>>;

/** Kortstorleken följer bredden: `cols` kort med lite luft emellan. */
export function useBoardScale(cols: number) {
  const board = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.7);
  useLayoutEffect(() => {
    const el = board.current;
    if (!el) return;
    const measure = () => {
      const gap = 6;
      const cardWidth = (el.clientWidth - gap * (cols - 1)) / cols;
      setK(Math.max(0.35, Math.min(1.1, cardWidth / 72)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [cols]);
  return [board, k] as const;
}

interface ShellProps<S extends Base> {
  title: string;
  game: Patience<S>;
  rules: ComponentChildren;
  /** Bordet. */
  children: ComponentChildren;
  /** Knappen bredvid Ångra (Tips eller Lägg upp alla). */
  action: ComponentChildren;
  message: string | null;
  busy?: boolean;
  /** Mer text i statusraden, t.ex. varv kvar. */
  status?: string;
  /** Mer under knapparna, t.ex. val av svårighet. */
  extra?: ComponentChildren;
  onUndo(): void;
  onDeal(daily: boolean): void;
}

export function PatienceShell<S extends Base>(p: ShellProps<S>) {
  const [showRules, setShowRules] = useState(false);
  const { state, stats, daily, history } = p.game;
  return (
    <div class="sida sida-patiens">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={() => go('')} aria-label={t('Tillbaka')}>←</button>
        <h2>{p.title}{daily ? <span class="dampad liten"> · {t('dagens giv')}</span> : null}</h2>
        <button class={`btn btn-ikon regel-knapp ${showRules ? 'aktiv' : ''}`} onClick={() => setShowRules((x) => !x)} aria-label={t('Regler')} aria-pressed={showRules}>?</button>
        <button class="btn btn-ikon" onClick={() => (showThemePicker.value = true)} aria-label={t('Välj kortlek')}>⚙︎</button>
      </div>

      {showRules && <section class="kort-ruta liten pat-regler" aria-label={t('Regler')}>{p.rules}</section>}

      {p.children}

      {state.won ? (
        <div class="kort-ruta pat-vinst tona-in" role="status">
          <h3>{t('Patiensen gick ut!')}</h3>
          <p>{t('{moves}. Vunna: {won} av {played}, i rad: {streak} (bäst {best}).', { moves: movesText(state.moves), won: stats.won, played: stats.played, streak: stats.streak, best: stats.bestStreak })}</p>
          <div class="knapprad">
            <button class="btn btn-primar" onClick={() => p.onDeal(false)}>{t('Ny giv')}</button>
            <button class="btn btn-diskret" onClick={() => p.onDeal(true)}>{t('Dagens giv')}</button>
          </div>
        </div>
      ) : (
        <>
          {p.message && <p class="info liten" role="status">{p.message}</p>}
          <div class="knapprad pat-knappar">
            <button class="btn btn-diskret" onClick={p.onUndo} disabled={!history.length || p.busy}>{t('Ångra')}</button>
            {p.action}
          </div>
          <p class="dampad liten pat-status">{movesText(state.moves)}{p.status ? ` · ${p.status}` : ''} · {t('vunna {won} av {played}', { won: stats.won, played: stats.played })}</p>
          <div class="knapprad">
            <button class="btn btn-diskret" onClick={() => p.onDeal(false)} disabled={p.busy}>{t('Ny giv')}</button>
            <button class="btn btn-diskret" onClick={() => p.onDeal(true)} disabled={p.busy}>{t('Dagens giv')}</button>
          </div>
        </>
      )}
      {p.extra}
    </div>
  );
}
