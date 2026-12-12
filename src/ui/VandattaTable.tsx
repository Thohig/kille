import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { cardName, SUIT_NAME, SUIT_SYMBOL, SUITS, type Suit } from '../engine/cards';
import { isEight, type View } from '../games/vandatta';
import type { ActionMsg } from '../net/protocol';
import { arcStyle } from './arc';
import { Card } from './Card';
import { AiBanner, AutoNoteText, isAi, isBot, NextRoundIn, NO_EXTRAS, TurnTimer, type Extras } from './Extras';
import { RulesToggle } from './RulesPanel';
import { SoundToggle } from './SoundToggle';
import type { HostControls } from './Table';
import { joinNames } from './texts';
import { useTrickSounds } from './useSwapSounds';
import { t } from '../i18n';

interface Props {
  view: View;
  onAct?: (action: ActionMsg) => void;
  host?: HostControls | null;
  extras?: Extras;
  onLeave: () => void;
  onTheme: () => void;
  waitingFor?: (name: string) => string;
  footer?: ComponentChildren;
}

/** Spelbordet för Vändåtta: kasthögen, leken att dra från och handen. */
export function VandattaTable({ view, onAct, host, extras = NO_EXTRAS, onLeave, onTheme, waitingFor, footer }: Props) {
  useTrickSounds(view.log);
  const names = new Map(view.players.map((p) => [p.id, p.name]));
  const name = (id: string) => (id === view.you ? t('Du') : (names.get(id) ?? t('Okänd')));
  const me = view.players.find((p) => p.id === view.you);
  const opponents = view.players.filter((p) => p.id !== view.you);
  const myTurn = view.phase === 'playing' && view.currentPlayer === view.you && view.legalActions.length > 0;
  const playable = new Set(view.legalActions.flatMap((a) => (a.type === 'play' ? [a.card] : [])));
  const canDraw = myTurn && view.legalActions.some((a) => a.type === 'draw');
  const canPass = myTurn && view.legalActions.some((a) => a.type === 'pass');
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => setSelected(null), [view.currentPlayer, view.hand.length]);
  const selectedCard = selected === null ? null : view.hand.find((c) => c.id === selected) ?? null;
  const choosingSuit = !!selectedCard && isEight(selectedCard);

  const play = (id: number, suit?: Suit) => {
    onAct?.(suit ? { type: 'play', card: id, suit } : { type: 'play', card: id });
    setSelected(null);
  };
  const tap = (id: number) => {
    const c = view.hand.find((x) => x.id === id)!;
    if (selected === id && !isEight(c)) play(id);
    else setSelected(id);
  };

  // Den som spelade den senaste åttan, så att färgbytet syns.
  const lastPlay = [...view.log].reverse().find((e) => e.type === 'played');
  const suitChange = lastPlay?.type === 'played' && lastPlay.suit ? lastPlay : null;

  let status = '';
  if (view.phase === 'gameOver') status = view.winner ? (view.winner === view.you ? t('Du vann!') : t('{winner} vann!', { winner: name(view.winner) })) : t('Partiet är slut.');
  else if (view.phase === 'roundOver') status = t('Given är avgjord');
  else if (myTurn) status = choosingSuit ? t('Vilken färg ska gälla?') : playable.size ? t('Din tur') : canDraw ? t('Inget kort passar – dra ett kort') : t('Inget kort passar – passa');
  else if (view.currentPlayer) {
    const n = name(view.currentPlayer);
    status = waitingFor ? waitingFor(n) : t('{name} funderar…', { name: n });
  }

  return (
    <div class="sida">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={onLeave} aria-label={t('Lämna partiet')}>←</button>
        <h2 class="liten dampad" style="font-family:var(--font-text);font-size:0.9rem">
          {t('Giv {n}', { n: view.roundNumber })} · {t('slut vid {n} straffpoäng', { n: view.rules.endScore })}
        </h2>
        <SoundToggle />
        <RulesToggle />
        <button class="btn btn-ikon" onClick={onTheme} aria-label={t('Välj kortlek')}>⚙︎</button>
      </div>

      <section class={`motspelare ${opponents.length <= 8 ? 'motspelare-bage' : ''}`} aria-label={t('Motspelare')}>
        {opponents.map((p, i) => (
          <div class={`chip ${view.currentPlayer === p.id ? 'chip-tur' : ''}`} key={p.id} style={arcStyle(i, opponents.length)} aria-current={view.currentPlayer === p.id ? 'true' : undefined}>
            <span class="chip-namn">{p.name}</span>
            <span class="liten" aria-label={t('{n} straffpoäng', { n: p.score })}>{p.score} p</span>
            <span class="liten dampad">{p.cardCount === 1 ? t('1 kort kvar') : t('{n} kort', { n: p.cardCount })}</span>
            <span class="etiketter">
              {p.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
              {p.cardCount === 1 && view.phase === 'playing' && <span class="etikett etikett-granne">{t('Sista kortet')}</span>}
              {isAi(extras, p.id) && <span class="etikett etikett-ai">AI</span>}
              {isBot(extras, p.id) && !p.isDealer && <span class="etikett etikett-bot">Bot</span>}
            </span>
          </div>
        ))}
      </section>

      <section class="bord-mitt">
        <p class="status" aria-live="polite">{status}</p>
        {view.phase === 'playing' && <TurnTimer extras={extras} you={view.you} nameOf={name} />}
        <AutoNoteText extras={extras} nameOf={name} you={view.you} />

        <div class="stick" aria-label={t('Högarna')}>
          <figure class="stick-kort">
            <button
              class={`hand-kort ${canDraw ? 'spelbart' : ''}`}
              disabled={!canDraw}
              onClick={() => onAct?.({ type: 'draw' })}
              aria-label={canDraw ? t('Dra ett kort ({n} kvar i leken)', { n: view.stockCount }) : t('Leken: {n} kort', { n: view.stockCount })}
            >
              <Card faceDown size="md" />
            </button>
            <figcaption class="liten dampad">{t('Leken ({n})', { n: view.stockCount })}</figcaption>
          </figure>
          <figure class="stick-kort tona-in" key={view.top.id}>
            <Card card={view.top} size="md" class="vand" />
            <figcaption class="liten">
              {t('Färg: {suit}', { suit: `${SUIT_SYMBOL[view.suit]} ${SUIT_NAME[view.suit].toLowerCase()}` })}
            </figcaption>
          </figure>
        </div>
        {suitChange && view.phase === 'playing' && (
          <p class="dampad liten">{t('{name} lade en åtta och valde {suit}.', { name: name(suitChange.player), suit: SUIT_NAME[suitChange.suit!].toLowerCase() })}</p>
        )}
        {myTurn && view.drawn > 0 && <p class="dampad liten">{t('Du har dragit {n} av {max} kort.', { n: view.drawn, max: view.rules.maxDraws })}</p>}
      </section>

      <AiBanner extras={extras} you={view.you} />

      {me && view.hand.length > 0 && (
        <section class="hand" aria-label={t('Din hand')}>
          {view.hand.map((c, i) => {
            const can = myTurn && playable.has(c.id);
            return (
              <button
                key={c.id}
                class={`hand-kort ${can ? 'spelbart' : ''} ${selected === c.id ? 'vald' : ''}`}
                style={arcStyle(i, view.hand.length)}
                disabled={!can}
                aria-pressed={selected === c.id}
                aria-label={`${cardName(c)}${can ? '' : ` (${t('kan inte spelas nu')})`}`}
                onClick={() => tap(c.id)}
              >
                <Card card={c} size="sm" />
              </button>
            );
          })}
        </section>
      )}

      {me && (
        <div class="rad" style="min-height:auto;justify-content:center">
          <strong>{me.name}</strong>
          <span>{t('{n} straffpoäng', { n: me.score })}</span>
          {me.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
        </div>
      )}

      {myTurn && choosingSuit && (
        <div class="drag drag-bud tona-in" role="group" aria-label={t('Välj färg')}>
          {SUITS.map((su) => (
            <button key={su} class="btn btn-kontur" onClick={() => play(selectedCard!.id, su)} aria-label={t('Byt till {suit}', { suit: SUIT_NAME[su].toLowerCase() })}>
              {SUIT_SYMBOL[su]} {SUIT_NAME[su]}
            </button>
          ))}
        </div>
      )}
      {myTurn && selectedCard && !choosingSuit && (
        <button class="btn btn-primar btn-bred tona-in" onClick={() => play(selectedCard.id)}>
          {t('Spela {card}', { card: cardName(selectedCard) })}
        </button>
      )}
      {myTurn && (canDraw || canPass) && (
        <div class="drag tona-in">
          {canDraw && <button class="btn btn-kontur" onClick={() => onAct?.({ type: 'draw' })}>{t('Dra ett kort')}</button>}
          {canPass && <button class="btn btn-kontur" onClick={() => onAct?.({ type: 'pass' })}>{t('Passa')}</button>}
        </div>
      )}
      {myTurn && selected === null && playable.size > 0 && <p class="dampad liten" style="text-align:center">{t('Tryck på ett kort för att välja det.')}</p>}

      {view.phase !== 'playing' && (
        <div class="resultat knappar tona-in">
          {view.result && <p class="info">{describeResult(view, name)}</p>}
          {view.phase === 'roundOver' &&
            (host ? (
              <>
                <button class="btn btn-primar" onClick={host.nextRound}>{t('Nästa giv')}</button>
                <NextRoundIn extras={extras} word="giv" />
              </>
            ) : (
              <>
                <p class="dampad">{t('Väntar på att värden startar nästa giv…')}</p>
                <NextRoundIn extras={extras} word="giv" />
              </>
            ))}
          {view.phase === 'gameOver' && (
            <>
              {host ? <button class="btn btn-primar" onClick={host.restart}>{t('Spela igen')}</button> : <p class="dampad">{t('Värden kan starta ett nytt parti.')}</p>}
              <button class="btn btn-kontur" onClick={onLeave}>{t('Till start')}</button>
            </>
          )}
        </div>
      )}
      {footer}
    </div>
  );
}

function describeResult(view: View, name: (id: string) => string): string {
  const r = view.result!;
  const first = r.finisher
    ? r.finisher === view.you
      ? t('Du blev av med alla kort först!')
      : t('{name} blev av med alla kort först.', { name: name(r.finisher) })
    : t('Ingen kunde lägga eller dra – given låste sig.');
  const got = view.players.filter((p) => r.added[p.id] > 0).map((p) => `${name(p.id)} +${r.added[p.id]}`);
  const totals = view.players.map((p) => `${name(p.id)} ${r.scores[p.id]}`).join(', ');
  return `${first} ${got.length ? t('Straffpoäng: {list}.', { list: joinNames(got) }) : ''} ${t('Ställning: {totals}.', { totals })}`.replace(/\s+/g, ' ').trim();
}
