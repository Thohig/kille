import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { SUITS, SUIT_SYMBOL, type Card as CardT } from '../engine/cards';
import {
  applyMove,
  autoTarget,
  canAutoFinish,
  canDraw,
  canMove,
  createGame,
  hint,
  isState,
  locate,
  nextFoundationMove,
  stuck,
  type Move,
  type Pile,
  type State,
} from '../games/harpan';
import { Card } from './Card';
import { go, showThemePicker } from './router';
import { load, save } from './storage';

// Harpan och Klondike: samma patiens, olika många kort vänds åt gången.

export type Variant = 'harpan' | 'klondike';

const VARIANTS: Record<Variant, { name: string; draw: 1 | 3; about: string }> = {
  harpan: { name: 'Harpan', draw: 1, about: 'Ett kort vänds åt gången.' },
  klondike: { name: 'Klondike', draw: 3, about: 'Tre kort vänds åt gången.' },
};

export const variantName = (v: Variant) => VARIANTS[v].name;

const MAX_UNDO = 300;

interface Saved {
  state: State;
  history: State[];
  /** Datumet för dagens giv, annars null. */
  daily: string | null;
}

interface Stats {
  played: number;
  won: number;
  streak: number;
  bestStreak: number;
}

const gameKey = (v: Variant) => `kille.patiens.${v}`;
const statsKey = (v: Variant) => `kille.patiens.${v}.statistik`;

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function newDeal(v: Variant, daily: boolean): Saved {
  const date = today();
  const seed = daily ? `${v}-${date}` : (Math.random() * 2 ** 32) | 0;
  return { state: createGame(seed, { draw: VARIANTS[v].draw }), history: [], daily: daily ? date : null };
}

function loadSaved(v: Variant): Saved {
  try {
    const raw = JSON.parse(load(gameKey(v)) ?? 'null') as Saved | null;
    if (raw && isState(raw.state) && Array.isArray(raw.history) && raw.history.every(isState)) {
      return { state: raw.state, history: raw.history, daily: typeof raw.daily === 'string' ? raw.daily : null };
    }
  } catch {
    /* ett trasigt sparat parti ger en ny giv */
  }
  return newDeal(v, false);
}

function loadStats(v: Variant): Stats {
  try {
    const s = JSON.parse(load(statsKey(v)) ?? 'null') as Stats | null;
    if (s && typeof s.played === 'number') return s;
  } catch {
    /* ignoreras */
  }
  return { played: 0, won: 0, streak: 0, bestStreak: 0 };
}

/** Plats som tipset pekar på: ett kort, leken eller en hög. */
type Mark = { card?: number; stock?: boolean; to?: Pile } | null;

const pileKey = (p: Pile) => (p.pile === 'waste' ? 'waste' : `${p.pile}-${p.index}`);

export function Patiens({ variant }: { variant: Variant }) {
  const info = VARIANTS[variant];
  const [saved, setSaved] = useState<Saved>(() => loadSaved(variant));
  const [stats, setStats] = useState<Stats>(() => loadStats(variant));
  const [selected, setSelected] = useState<number | null>(null);
  const [mark, setMark] = useState<Mark>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const { state, history, daily } = saved;

  // Kortstorleken följer bredden: sju högar med lite luft emellan.
  const board = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.7);
  useLayoutEffect(() => {
    const el = board.current;
    if (!el) return;
    const measure = () => {
      const gap = 6;
      const cardWidth = (el.clientWidth - gap * 6) / 7;
      setK(Math.max(0.4, cardWidth / 72));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => save(gameKey(variant), JSON.stringify(saved)), [saved, variant]);
  useEffect(() => save(statsKey(variant), JSON.stringify(stats)), [stats, variant]);

  const commit = (next: State, prev: State = state) => {
    setSaved((s) => ({ ...s, state: next, history: [...s.history, prev].slice(-MAX_UNDO) }));
    setSelected(null);
    setMark(null);
    setMessage(null);
    if (next.won && !prev.won) {
      setStats((st) => {
        const streak = st.streak + 1;
        return { played: st.played + 1, won: st.won + 1, streak, bestStreak: Math.max(st.bestStreak, streak) };
      });
    }
  };

  const tryMove = (move: Move): boolean => {
    try {
      commit(applyMove(state, move));
      return true;
    } catch {
      return false;
    }
  };

  const onStock = () => {
    if (finishing || !canDraw(state)) return;
    tryMove({ type: 'draw' });
  };

  /** Tryck på ett öppet kort: flytta det till ett valt mål, eller dit det passar bäst. */
  const onCard = (card: CardT) => {
    if (finishing || state.won) return;
    if (selected !== null && selected !== card.id) {
      const target = locate(state, card.id)?.from;
      if (target && target.pile !== 'waste' && canMove(state, selected, target)) {
        tryMove({ type: 'move', card: selected, to: target });
        return;
      }
    }
    if (selected === card.id) {
      setSelected(null);
      return;
    }
    const to = autoTarget(state, card.id);
    if (to) tryMove({ type: 'move', card: card.id, to });
    else if (locate(state, card.id)) setSelected(card.id);
  };

  /** Tryck på en tom plats (eller en hög) med ett valt kort. */
  const onPile = (to: Pile) => {
    if (selected === null || finishing) return;
    if (canMove(state, selected, to)) tryMove({ type: 'move', card: selected, to });
    else setSelected(null);
  };

  const undo = () => {
    if (!history.length || finishing) return;
    setSaved((s) => ({ ...s, state: s.history[s.history.length - 1], history: s.history.slice(0, -1) }));
    setSelected(null);
    setMark(null);
    setMessage(null);
  };

  const showHint = () => {
    const m = hint(state);
    setSelected(null);
    if (!m) {
      setMark(null);
      setMessage(stuck(state) ? 'Inga drag kvar. Ångra eller lägg en ny giv.' : 'Inga drag som hjälper. Ångra eller lägg en ny giv.');
      return;
    }
    setMessage(null);
    setMark(m.type === 'draw' ? { stock: true } : { card: m.card, to: m.to });
  };

  const deal = (isDaily: boolean) => {
    // Ett påbörjat parti som inte gick ut räknas som förlorat.
    if (state.moves > 0 && !state.won) setStats((st) => ({ ...st, played: st.played + 1, streak: 0 }));
    setSaved(newDeal(variant, isDaily));
    setSelected(null);
    setMark(null);
    setMessage(null);
  };

  // Lägg upp resten ett kort i taget. Hela uppläggningen ångras som ett drag.
  useEffect(() => {
    if (!finishing) return;
    const m = nextFoundationMove(state);
    if (!m || state.won) {
      setFinishing(false);
      return;
    }
    const t = setTimeout(() => {
      const next = applyMove(state, m);
      setSaved((s) => ({ ...s, state: next }));
      if (next.won) setStats((st) => {
        const streak = st.streak + 1;
        return { played: st.played + 1, won: st.won + 1, streak, bestStreak: Math.max(st.bestStreak, streak) };
      });
    }, 70);
    return () => clearTimeout(t);
  }, [finishing, state]);

  const finish = () => {
    setSaved((s) => ({ ...s, history: [...s.history, s.state].slice(-MAX_UNDO) }));
    setSelected(null);
    setMark(null);
    setFinishing(true);
  };

  const hinted = (p: Pile) => !!mark?.to && pileKey(mark.to) === pileKey(p);
  const stockTop = state.stock.length > 0;
  const shownWaste = state.waste.slice(-info.draw);

  const cardButton = (card: CardT, style?: string, extra = '') => (
    <button
      key={card.id}
      class={`pat-kort ${selected === card.id ? 'vald' : ''} ${mark?.card === card.id ? 'tips' : ''} ${extra}`}
      style={style}
      onClick={(e) => {
        e.stopPropagation();
        onCard(card);
      }}
    >
      <Card card={card} size="md" />
    </button>
  );

  return (
    <div class="sida sida-patiens">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={() => go('')} aria-label="Tillbaka">←</button>
        <h2>{info.name}{daily ? <span class="dampad liten"> · dagens giv</span> : null}</h2>
        <button class={`btn btn-ikon regel-knapp ${showRules ? 'aktiv' : ''}`} onClick={() => setShowRules((x) => !x)} aria-label="Regler" aria-pressed={showRules}>?</button>
        <button class="btn btn-ikon" onClick={() => (showThemePicker.value = true)} aria-label="Välj kortlek">⚙︎</button>
      </div>

      {showRules && <Rules variant={variant} />}

      <div class="patiens" ref={board} style={`--k:${k}`}>
        <div class="pat-rad">
          <button
            class={`pat-plats pat-lek ${mark?.stock ? 'tips' : ''}`}
            onClick={onStock}
            disabled={!canDraw(state) || finishing}
            aria-label={stockTop ? `Vänd ${info.draw === 1 ? 'ett kort' : 'tre kort'} (${state.stock.length} kvar)` : 'Lägg tillbaka vändhögen'}
          >
            {stockTop ? <Card faceDown size="md" /> : state.waste.length ? <span class="pat-om" aria-hidden="true">↻</span> : null}
          </button>
          <div class="pat-vand" aria-label="Vändhögen">
            {shownWaste.map((card, i) => {
              const isTop = i === shownWaste.length - 1;
              const style = `left:calc(${i} * var(--pat-w) * 0.3)`;
              return isTop ? cardButton(card, style) : <div class="pat-kort pat-stilla" style={style} key={card.id}><Card card={card} size="md" /></div>;
            })}
          </div>
          {state.foundations.map((f, i) => {
            const pile: Pile = { pile: 'foundation', index: i };
            const t = f[f.length - 1];
            return (
              <div class={`pat-plats pat-grund ${hinted(pile) ? 'tips' : ''}`} key={i} onClick={() => onPile(pile)} aria-label={`Grundhög ${SUIT_SYMBOL[SUITS[i]]}`}>
                {t ? cardButton(t) : <span class="pat-symbol" aria-hidden="true">{SUIT_SYMBOL[SUITS[i]]}</span>}
              </div>
            );
          })}
        </div>

        <div class="pat-hogar">
          {state.tableau.map((col, ci) => {
            const pile: Pile = { pile: 'tableau', index: ci };
            let y = 0;
            const items = [
              ...col.down.map((card) => {
                const top = y;
                y += 0.1;
                return <div class="pat-kort pat-stilla" key={card.id} style={`top:calc(${top} * var(--pat-h))`}><Card faceDown size="md" /></div>;
              }),
              ...col.up.map((card) => {
                const top = y;
                y += 0.27;
                return cardButton(card, `top:calc(${top} * var(--pat-h))`);
              }),
            ];
            const height = `calc(${Math.max(0, y - (col.up.length ? 0.27 : 0.1))} * var(--pat-h) + var(--pat-h))`;
            return (
              <div class={`pat-hog ${hinted(pile) ? 'tips' : ''}`} key={ci} style={`height:${height}`} onClick={() => onPile(pile)} aria-label={`Hög ${ci + 1}`}>
                {items.length === 0 && <div class="pat-plats" />}
                {items}
              </div>
            );
          })}
        </div>
      </div>

      {state.won ? (
        <div class="kort-ruta pat-vinst tona-in" role="status">
          <h3>Patiensen gick ut!</h3>
          <p>{state.moves} drag. Vunna: {stats.won} av {stats.played}, i rad: {stats.streak} (bäst {stats.bestStreak}).</p>
          <div class="knapprad">
            <button class="btn btn-primar" onClick={() => deal(false)}>Ny giv</button>
            <button class="btn btn-diskret" onClick={() => deal(true)}>Dagens giv</button>
          </div>
        </div>
      ) : (
        <>
          {message && <p class="info liten" role="status">{message}</p>}
          <div class="knapprad pat-knappar">
            <button class="btn btn-diskret" onClick={undo} disabled={!history.length || finishing}>Ångra</button>
            {canAutoFinish(state) ? (
              <button class="btn btn-primar" onClick={finish} disabled={finishing}>Lägg upp alla</button>
            ) : (
              <button class="btn btn-diskret" onClick={showHint} disabled={finishing}>Tips</button>
            )}
          </div>
          <p class="dampad liten pat-status">{state.moves} drag · vunna {stats.won} av {stats.played}</p>
        </>
      )}

      {!state.won && (
        <div class="knapprad">
          <button class="btn btn-diskret" onClick={() => deal(false)} disabled={finishing}>Ny giv</button>
          <button class="btn btn-diskret" onClick={() => deal(true)} disabled={finishing}>Dagens giv</button>
        </div>
      )}
    </div>
  );
}

function Rules({ variant }: { variant: Variant }) {
  const draw = VARIANTS[variant].draw;
  return (
    <section class="kort-ruta liten pat-regler" aria-label="Regler">
      <p>
        <strong>Målet</strong> är att lägga alla 52 kort på de fyra grundhögarna, en per färg, från ess till kung.
      </p>
      <ul>
        <li>I de sju högarna bygger man nedåt i växlande färg: röd sexa på svart sjua.</li>
        <li>Man får flytta ett öppet kort med korten ovanpå. När ett dolt kort blir överst vänds det.</li>
        <li>Bara en kung (med korten ovanpå) får läggas på en tom hög.</li>
        <li>Tryck på leken för att vända {draw === 1 ? 'ett kort' : 'tre kort'}. Bara det översta i vändhögen går att spela. När leken är slut läggs vändhögen tillbaka, hur många gånger som helst.</li>
        <li>Tryck på ett kort för att flytta det dit det passar. Går det inte väljs kortet, och då kan du trycka där det ska ligga.</li>
      </ul>
      <p class="dampad">
        Harpan och Klondike är samma patiens. Här vänder Harpan ett kort åt gången och Klondike tre.
      </p>
    </section>
  );
}
