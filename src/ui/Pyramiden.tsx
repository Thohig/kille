import { useState } from 'preact/hooks';
import type { Card as CardT } from '../engine/cards';
import {
  applyMove,
  canDraw,
  canRemove,
  createGame,
  hint,
  isAvailable,
  isFree,
  isState,
  pip,
  ROUNDS,
  ROWS,
  rowOf,
  place,
  stuck,
  type Move,
  type State,
} from '../games/pyramiden';
import { pick, t } from '../i18n';
import { Card } from './Card';
import { PatienceShell, useBoardScale, usePatience, type PatienceDef } from './patiensKit';

const DEF: PatienceDef<State> = { key: 'pyramiden', create: createGame, isState };

/** Hur mycket raderna överlappar, i korthöjder. */
const ROW_STEP = 0.5;

export function Pyramiden() {
  const game = usePatience(DEF);
  const { state } = game;
  const [selected, setSelected] = useState<number | null>(null);
  const [mark, setMark] = useState<number[] | 'stock' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [board, k] = useBoardScale(ROWS);

  const reset = () => {
    setSelected(null);
    setMark(null);
    setMessage(null);
  };

  const tryMove = (move: Move) => {
    try {
      game.commit(applyMove(state, move));
      reset();
    } catch {
      /* ogiltigt drag görs inte */
    }
  };

  const onCard = (card: CardT) => {
    if (state.won || !isAvailable(state, card.id)) return;
    if (pip(card) === 13) {
      tryMove({ type: 'remove', cards: [card.id] });
      return;
    }
    if (selected === card.id) {
      setSelected(null);
      return;
    }
    if (selected !== null && canRemove(state, [selected, card.id])) {
      tryMove({ type: 'remove', cards: [selected, card.id] });
      return;
    }
    setSelected(card.id);
    setMark(null);
  };

  const showHint = () => {
    const m = hint(state);
    setSelected(null);
    if (!m) {
      setMark(null);
      setMessage(stuck(state) ? t('Inga drag kvar. Ångra eller lägg en ny giv.') : t('Inga drag som hjälper.'));
      return;
    }
    setMessage(null);
    setMark(m.type === 'draw' ? 'stock' : m.cards);
  };

  const cardClass = (card: CardT, free: boolean) =>
    `pat-kort ${selected === card.id ? 'vald' : ''} ${Array.isArray(mark) && mark.includes(card.id) ? 'tips' : ''} ${free ? '' : 'pat-tackt'}`;

  const waste = state.waste[state.waste.length - 1];
  const under = state.waste[state.waste.length - 2];
  const roundsLeft = ROUNDS - state.round;

  return (
    <PatienceShell
      title={t('Pyramiden')}
      game={game}
      rules={<Rules />}
      message={message}
      status={t('varv {round} av {total}', { round: state.round, total: ROUNDS })}
      onUndo={() => {
        game.undo();
        reset();
      }}
      onDeal={(d) => {
        game.deal(d);
        reset();
      }}
      action={<button class="btn btn-diskret" onClick={showHint}>{t('Tips')}</button>}
    >
      <div class="patiens" ref={board} style={`--k:${k};--cols:${ROWS}`}>
        <div class="pat-pyramid" style={`height:calc(${(ROWS - 1) * ROW_STEP} * var(--pat-h) + var(--pat-h))`}>
          {state.pyramid.map((card, index) => {
            if (!card) return null;
            const r = rowOf(index);
            const i = index - place(r, 0);
            const free = isFree(state, index);
            const style = `left:calc(${(ROWS - 1 - r) / 2 + i} * (var(--pat-w) + 6px));top:calc(${r * ROW_STEP} * var(--pat-h))`;
            return free ? (
              <button key={card.id} class={cardClass(card, true)} style={style} onClick={() => onCard(card)}>
                <Card card={card} size="md" />
              </button>
            ) : (
              <div key={card.id} class={cardClass(card, false)} style={style}>
                <Card card={card} size="md" />
              </div>
            );
          })}
        </div>

        <div class="pat-rad">
          <button
            class={`pat-plats pat-lek ${mark === 'stock' ? 'tips' : ''}`}
            onClick={() => canDraw(state) && tryMove({ type: 'draw' })}
            disabled={!canDraw(state)}
            aria-label={state.stock.length ? t('Vänd ett kort ({n} kvar)', { n: state.stock.length }) : roundsLeft > 0 ? t('Lägg tillbaka vändhögen') : t('Leken är slut')}
          >
            {state.stock.length ? <Card faceDown size="md" /> : state.waste.length && roundsLeft > 0 ? <span class="pat-om" aria-hidden="true">↻</span> : null}
          </button>
          <div class="pat-plats pat-vandhog" aria-label={t('Vändhögen')}>
            {under && <div class="pat-kort pat-stilla" key={under.id}><Card card={under} size="md" /></div>}
            {waste && (
              <button key={waste.id} class={cardClass(waste, true)} onClick={() => onCard(waste)}>
                <Card card={waste} size="md" />
              </button>
            )}
          </div>
        </div>
      </div>
    </PatienceShell>
  );
}

function Rules() {
  return (
    <>
      <p>
        {pick(
          <><strong>Målet</strong> är att ta bort alla 28 kort i pyramiden.</>,
          <><strong>The goal</strong> is to remove all 28 cards in the pyramid.</>,
        )}
      </p>
      <ul>
        <li>{t('Ta bort två kort som tillsammans blir 13. Ess är 1, knekt 11 och dam 12. En kung (13) tas bort ensam.')}</li>
        <li>{t('Ett kort i pyramiden går att ta bara när inget kort ligger över det (båda korten i raden under är borta).')}</li>
        <li>{t('Tryck på leken för att vända ett kort. Det översta i vändhögen kan paras med ett kort i pyramiden.')}</li>
        <li>{t('Man får gå igenom leken tre gånger.')}</li>
        <li>{t('Tryck på en kung för att ta bort den, eller på två kort efter varandra som blir 13.')}</li>
      </ul>
    </>
  );
}
