import { useState } from 'preact/hooks';
import type { Card as CardT } from '../engine/cards';
import {
  applyMove,
  autoTarget,
  canDeal,
  canMove,
  COLUMNS,
  createGame,
  dealBlocked,
  hint,
  isState,
  locate,
  runStart,
  RUNS,
  stuck,
  type Move,
  type Rules as SpindelRules,
  type State,
} from '../games/spindel';
import { pick, t } from '../i18n';
import { Card } from './Card';
import { PatienceShell, useBoardScale, usePatience, type PatienceDef } from './patiensKit';
import { load, save } from './storage';

type Suits = SpindelRules['suits'];
const SUITS_KEY = 'kille.patiens.spindel.farger';
const LEVELS: { suits: Suits; name: string }[] = [
  { suits: 1, name: t('En färg') },
  { suits: 2, name: t('Två färger') },
  { suits: 4, name: t('Fyra färger') },
];

function loadSuits(): Suits {
  const n = Number(load(SUITS_KEY));
  return n === 1 || n === 4 ? n : 2;
}

/** Varje svårighet har sitt eget parti och sin egen statistik. */
export function Spindel() {
  const [suits, setSuits] = useState<Suits>(loadSuits);
  const choose = (s: Suits) => {
    save(SUITS_KEY, String(s));
    setSuits(s);
  };
  return <Board key={suits} suits={suits} onSuits={choose} />;
}

const defs = new Map<Suits, PatienceDef<State>>();
const defFor = (suits: Suits) => {
  if (!defs.has(suits)) defs.set(suits, { key: `spindel-${suits}`, create: (seed) => createGame(seed, { suits }), isState });
  return defs.get(suits)!;
};

type Mark = { card?: number; stock?: boolean; to?: number } | null;

function Board({ suits, onSuits }: { suits: Suits; onSuits(s: Suits): void }) {
  const game = usePatience(defFor(suits));
  const { state } = game;
  const [selected, setSelected] = useState<number | null>(null);
  const [mark, setMark] = useState<Mark>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [board, k] = useBoardScale(COLUMNS);

  const reset = () => {
    setSelected(null);
    setMark(null);
    setMessage(null);
  };

  const tryMove = (move: Move) => {
    try {
      game.commit(applyMove(state, move));
      reset();
      return true;
    } catch {
      return false;
    }
  };

  const onStock = () => {
    if (state.won) return;
    const why = dealBlocked(state);
    if (why) {
      setMessage(why);
      return;
    }
    tryMove({ type: 'deal' });
  };

  const onCard = (card: CardT) => {
    if (state.won) return;
    const loc = locate(state, card.id);
    if (selected !== null && selected !== card.id && loc && canMove(state, selected, loc.col)) {
      tryMove({ type: 'move', card: selected, to: loc.col });
      return;
    }
    if (selected === card.id) {
      setSelected(null);
      return;
    }
    if (!loc || loc.index < runStart(state.tableau[loc.col])) {
      setSelected(null);
      return;
    }
    const to = autoTarget(state, card.id);
    if (to !== null) tryMove({ type: 'move', card: card.id, to });
    else setSelected(card.id);
  };

  const onColumn = (to: number) => {
    if (selected === null) return;
    if (canMove(state, selected, to)) tryMove({ type: 'move', card: selected, to });
    else setSelected(null);
  };

  const showHint = () => {
    const m = hint(state);
    setSelected(null);
    if (!m) {
      setMark(null);
      setMessage(stuck(state) ? t('Inga drag kvar. Ångra eller lägg en ny giv.') : t('Inga drag som hjälper. Ångra eller lägg en ny giv.'));
      return;
    }
    setMessage(null);
    setMark(m.type === 'deal' ? { stock: true } : { card: m.card, to: m.to });
  };

  const deals = Math.ceil(state.stock.length / COLUMNS);
  const level = LEVELS.find((l) => l.suits === suits)!;

  return (
    <PatienceShell
      title={t('Spindelharpan')}
      game={game}
      rules={<Rules />}
      message={message}
      status={`${level.name.toLowerCase()} · ${t('{done} av {total} följder', { done: state.done.length, total: RUNS })}`}
      onUndo={() => {
        game.undo();
        reset();
      }}
      onDeal={(d) => {
        game.deal(d);
        reset();
      }}
      action={<button class="btn btn-diskret" onClick={showHint}>{t('Tips')}</button>}
      extra={
        <div class="knapprad pat-niva" role="group" aria-label={t('Svårighet')}>
          {LEVELS.map((l) => (
            <button key={l.suits} class={`btn btn-diskret ${l.suits === suits ? 'aktiv' : ''}`} aria-pressed={l.suits === suits} onClick={() => onSuits(l.suits)}>
              {l.name}
            </button>
          ))}
        </div>
      }
    >
      <div class="patiens" ref={board} style={`--k:${k};--cols:${COLUMNS}`}>
        <div class="pat-rad">
          <button
            class={`pat-plats pat-lek pat-spindel-lek ${mark?.stock ? 'tips' : ''}`}
            onClick={onStock}
            disabled={state.won || deals === 0}
            aria-label={deals ? t('Ge tio kort ({n} givar kvar)', { n: deals }) : t('Alla kort är utgivna')}
          >
            {Array.from({ length: deals }, (_, i) => (
              <span class="pat-kort pat-stilla" key={i} style={`left:calc(${i} * var(--pat-w) * 0.18)`}>
                <Card faceDown size="md" />
              </span>
            ))}
          </button>
          {Array.from({ length: RUNS }, (_, i) => {
            const run = state.done[i];
            return (
              <div class="pat-plats pat-klar" key={i} aria-label={run ? t('Färdig följd') : t('Plats för en färdig följd')}>
                {run && (
                  <div class="pat-kort pat-stilla">
                    <Card card={run[0]} size="md" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div class="pat-hogar">
          {state.tableau.map((col, ci) => {
            const step = col.up.length > 12 ? 0.17 : col.up.length > 8 ? 0.21 : 0.25;
            const start = runStart(col);
            let y = 0;
            const items = [
              ...col.down.map((card) => {
                const top = y;
                y += 0.08;
                return <div class="pat-kort pat-stilla" key={card.id} style={`top:calc(${top} * var(--pat-h))`}><Card faceDown size="md" /></div>;
              }),
              ...col.up.map((card, i) => {
                const top = y;
                y += step;
                const style = `top:calc(${top} * var(--pat-h))`;
                const cls = `pat-kort ${selected === card.id ? 'vald' : ''} ${mark?.card === card.id ? 'tips' : ''} ${i < start ? 'pat-last' : ''}`;
                return (
                  <button
                    key={card.id}
                    class={cls}
                    style={style}
                    onClick={(e) => {
                      e.stopPropagation();
                      onCard(card);
                    }}
                  >
                    <Card card={card} size="md" />
                  </button>
                );
              }),
            ];
            const height = `calc(${Math.max(0, y - (col.up.length ? step : 0.08))} * var(--pat-h) + var(--pat-h))`;
            return (
              <div class={`pat-hog ${mark?.to === ci ? 'tips' : ''}`} key={ci} style={`height:${height}`} onClick={() => onColumn(ci)} aria-label={t('Hög {n}', { n: ci + 1 })}>
                {items.length === 0 && <div class="pat-plats" />}
                {items}
              </div>
            );
          })}
        </div>
      </div>
      {!state.won && !canDeal(state) && state.stock.length > 0 && state.tableau.some((c) => c.up.length === 0) && (
        <p class="dampad liten pat-status">{t('Fyll de tomma högarna innan du ger.')}</p>
      )}
    </PatienceShell>
  );
}

function Rules() {
  return (
    <>
      <p>
        {pick(
          <><strong>Målet</strong> är att bygga åtta följder från kung till ess i samma färg. En färdig följd läggs undan av sig själv.</>,
          <><strong>The goal</strong> is to build eight runs from king down to ace in the same suit. A completed run is cleared away by itself.</>,
        )}
      </p>
      <ul>
        <li>{t('104 kort (två lekar). Tio högar, där bara det översta kortet är öppet. Resten ges ut tio åt gången.')}</li>
        <li>{t('Man bygger nedåt oavsett färg: en sexa på vilken sjua som helst.')}</li>
        <li>{t('Flera kort får flyttas tillsammans bara om de ligger i följd i samma färg.')}</li>
        <li>{t('Vilket kort som helst får läggas på en tom hög. När ett dolt kort blir överst vänds det.')}</li>
        <li>{t('Tryck på leken för att ge ett kort till varje hög. Det går bara när ingen hög är tom.')}</li>
        <li>{t('Välj svårighet nederst: en, två eller fyra färger. Varje svårighet har sitt eget parti och sin egen statistik.')}</li>
      </ul>
    </>
  );
}
