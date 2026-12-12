import { useEffect, useState } from 'preact/hooks';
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
import { pick, t } from '../i18n';
import { Card } from './Card';
import { PatienceShell, useBoardScale, usePatience, type PatienceDef } from './patiensKit';

const DEF: PatienceDef<State> = { key: 'harpan', create: (seed) => createGame(seed, { draw: 1 }), isState };

/** Plats som tipset pekar på: ett kort, leken eller en hög. */
type Mark = { card?: number; stock?: boolean; to?: Pile } | null;

const pileKey = (p: Pile) => (p.pile === 'waste' ? 'waste' : `${p.pile}-${p.index}`);

export function Harpan() {
  const game = usePatience(DEF);
  const { state } = game;
  const [selected, setSelected] = useState<number | null>(null);
  const [mark, setMark] = useState<Mark>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [board, k] = useBoardScale(7);

  const reset = () => {
    setSelected(null);
    setMark(null);
    setMessage(null);
  };

  const tryMove = (move: Move): boolean => {
    try {
      game.commit(applyMove(state, move));
      reset();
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

  const showHint = () => {
    const m = hint(state);
    setSelected(null);
    if (!m) {
      setMark(null);
      setMessage(stuck(state) ? t('Inga drag kvar. Ångra eller lägg en ny giv.') : t('Inga drag som hjälper. Ångra eller lägg en ny giv.'));
      return;
    }
    setMessage(null);
    setMark(m.type === 'draw' ? { stock: true } : { card: m.card, to: m.to });
  };

  // Lägg upp resten ett kort i taget. Hela uppläggningen ångras som ett drag.
  useEffect(() => {
    if (!finishing) return;
    const m = nextFoundationMove(state);
    if (!m || state.won) {
      setFinishing(false);
      return;
    }
    const timer = setTimeout(() => game.replace(applyMove(state, m)), 70);
    return () => clearTimeout(timer);
  }, [finishing, state]);

  const finish = () => {
    game.checkpoint();
    reset();
    setFinishing(true);
  };

  const hinted = (p: Pile) => !!mark?.to && pileKey(mark.to) === pileKey(p);
  const stockTop = state.stock.length > 0;
  const shownWaste = state.waste.slice(-state.rules.draw);

  const cardButton = (card: CardT, style?: string) => (
    <button
      key={card.id}
      class={`pat-kort ${selected === card.id ? 'vald' : ''} ${mark?.card === card.id ? 'tips' : ''}`}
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
    <PatienceShell
      title={t('Harpan')}
      game={game}
      rules={<Rules />}
      message={message}
      busy={finishing}
      onUndo={() => {
        if (finishing) return;
        game.undo();
        reset();
      }}
      onDeal={(d) => {
        game.deal(d);
        reset();
      }}
      action={
        canAutoFinish(state) ? (
          <button class="btn btn-primar" onClick={finish} disabled={finishing}>{t('Lägg upp alla')}</button>
        ) : (
          <button class="btn btn-diskret" onClick={showHint} disabled={finishing}>{t('Tips')}</button>
        )
      }
    >
      <div class="patiens" ref={board} style={`--k:${k};--cols:7`}>
        <div class="pat-rad">
          <button
            class={`pat-plats pat-lek ${mark?.stock ? 'tips' : ''}`}
            onClick={onStock}
            disabled={!canDraw(state) || finishing}
            aria-label={stockTop ? t('Vänd ett kort ({n} kvar)', { n: state.stock.length }) : t('Lägg tillbaka vändhögen')}
          >
            {stockTop ? <Card faceDown size="md" /> : state.waste.length ? <span class="pat-om" aria-hidden="true">↻</span> : null}
          </button>
          <div class="pat-vand" aria-label={t('Vändhögen')}>
            {shownWaste.map((card, i) => {
              const isTop = i === shownWaste.length - 1;
              const style = `left:calc(${i} * var(--pat-w) * 0.3)`;
              return isTop ? cardButton(card, style) : <div class="pat-kort pat-stilla" style={style} key={card.id}><Card card={card} size="md" /></div>;
            })}
          </div>
          {state.foundations.map((f, i) => {
            const pile: Pile = { pile: 'foundation', index: i };
            const top = f[f.length - 1];
            return (
              <div class={`pat-plats pat-grund ${hinted(pile) ? 'tips' : ''}`} key={i} onClick={() => onPile(pile)} aria-label={t('Grundhög {suit}', { suit: SUIT_SYMBOL[SUITS[i]] })}>
                {top ? cardButton(top) : <span class="pat-symbol" aria-hidden="true">{SUIT_SYMBOL[SUITS[i]]}</span>}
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
              <div class={`pat-hog ${hinted(pile) ? 'tips' : ''}`} key={ci} style={`height:${height}`} onClick={() => onPile(pile)} aria-label={t('Hög {n}', { n: ci + 1 })}>
                {items.length === 0 && <div class="pat-plats" />}
                {items}
              </div>
            );
          })}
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
          <><strong>Målet</strong> är att lägga alla 52 kort på de fyra grundhögarna, en per färg, från ess till kung.</>,
          <><strong>The goal</strong> is to move all 52 cards to the four foundations, one per suit, from ace to king.</>,
        )}
      </p>
      <ul>
        <li>{t('I de sju högarna bygger man nedåt i växlande färg: röd sexa på svart sjua.')}</li>
        <li>{t('Man får flytta ett öppet kort med korten ovanpå. När ett dolt kort blir överst vänds det.')}</li>
        <li>{t('Bara en kung (med korten ovanpå) får läggas på en tom hög.')}</li>
        <li>{t('Tryck på leken för att vända ett kort. Bara det översta i vändhögen går att spela. När leken är slut läggs vändhögen tillbaka, hur många gånger som helst.')}</li>
        <li>{t('Tryck på ett kort för att flytta det dit det passar. Går det inte väljs kortet, och då kan du trycka där det ska ligga.')}</li>
      </ul>
    </>
  );
}
