import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { cardName, type Card as CardT } from '../engine/cards';
import type { HandCategory, Scoring, View } from '../games/chicago';
import type { ActionMsg } from '../net/protocol';
import { arcStyle } from './arc';
import { Card } from './Card';
import { AiBanner, AutoNoteText, isAi, isBot, NextRoundIn, NO_EXTRAS, TurnTimer, type Extras } from './Extras';
import { RulesToggle } from './RulesPanel';
import { SoundToggle } from './SoundToggle';
import type { HostControls } from './Table';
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

export const HAND_NAME: Record<HandCategory, string> = {
  high: t('högt kort'),
  pair: t('par'),
  twoPair: t('två par'),
  trips: t('triss'),
  straight: t('stege'),
  flush: t('färg'),
  fullHouse: t('kåk'),
  quads: t('fyrtal'),
  straightFlush: t('färgstege'),
  royal: t('royal straight flush'),
};

/** En rad om poäng under given, t.ex. "Bo: två par, 2 poäng (efter byte 1)". */
export function scoringText(s: Scoring, name: (id: string) => string): string {
  if (s.kind === 'poker') {
    const when = s.after === 3 ? t('efter stickspelet') : t('efter byte {n}', { n: s.after });
    if (!s.player) return t('Ingen pokerpoäng {when}.', { when });
    return t('{name}: {hand}, {n} p ({when})', { name: name(s.player), hand: HAND_NAME[s.hand], n: s.points, when });
  }
  if (s.kind === 'lastTrick') return t('{name}: sista sticket, {n} p', { name: name(s.player), n: s.points });
  return s.points > 0
    ? t('{name}: Chicago – alla fem stick, {n} p', { name: name(s.player), n: s.points })
    : t('{name}: Chicago misslyckades, {n} p', { name: name(s.player), n: s.points });
}

interface Play {
  player: string;
  card: CardT;
}

/** Spelbordet för Chicago: tre byten med pokerpoäng och sedan fem stick. */
export function ChicagoTable({ view, onAct, host, extras = NO_EXTRAS, onLeave, onTheme, waitingFor, footer }: Props) {
  useTrickSounds(view.log);
  const names = new Map(view.players.map((p) => [p.id, p.name]));
  const name = (id: string) => (id === view.you ? t('Du') : (names.get(id) ?? t('Okänd')));
  const me = view.players.find((p) => p.id === view.you);
  const opponents = view.players.filter((p) => p.id !== view.you);
  const myTurn = view.phase === 'playing' && view.currentPlayer === view.you && view.legalActions.length > 0;
  const exchange = myTurn && view.stage === 'exchange' ? (view.legalActions.find((a) => a.type === 'exchange') as { max: number } | undefined) : undefined;
  const askChicago = myTurn && view.stage === 'chicago';
  const playable = new Set(view.legalActions.flatMap((a) => (a.type === 'play' ? [a.card] : [])));

  const [swap, setSwap] = useState<number[]>([]);
  useEffect(() => setSwap([]), [view.roundNumber, view.exchange, view.stage, view.currentPlayer]);
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => setSelected(null), [view.currentPlayer, view.hand.length]);

  const toggleSwap = (id: number) =>
    setSwap((sel) => (sel.includes(id) ? sel.filter((x) => x !== id) : exchange && sel.length < exchange.max ? [...sel, id] : sel));
  const doExchange = () => {
    onAct?.({ type: 'exchange', cards: [...swap].sort((a, b) => a - b) });
    setSwap([]);
  };
  const play = (id: number) => {
    onAct?.({ type: 'play', card: id });
    setSelected(null);
  };

  const showingLast = view.stage === 'play' && view.trick.length === 0 && !!view.lastTrick && view.phase === 'playing';
  const trickPlays: Play[] = showingLast ? view.lastTrick!.plays : view.trick;

  let status = '';
  if (view.phase === 'gameOver') status = view.winner ? (view.winner === view.you ? t('Du vann!') : t('{winner} vann!', { winner: name(view.winner) })) : t('Partiet är slut.');
  else if (view.phase === 'roundOver') status = t('Given är avgjord');
  else if (exchange) status = t('Välj kort att byta, eller behåll alla');
  else if (askChicago) status = t('Ropa Chicago? Då måste du ta alla fem stick.');
  else if (myTurn) status = t('Din tur');
  else if (view.currentPlayer) {
    const n = name(view.currentPlayer);
    status = waitingFor ? waitingFor(n) : t('{name} funderar…', { name: n });
  }

  const stageInfo =
    view.stage === 'exchange'
      ? t('Byte {n} av 3', { n: view.exchange })
      : view.stage === 'chicago'
        ? t('Chicago?')
        : `${t('Stick {n} av {total}', { n: view.trickNumber, total: 5 })}${view.chicagoBy ? ` · ${t('{name} ropade Chicago', { name: name(view.chicagoBy) })}` : ''}`;

  return (
    <div class="sida">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={onLeave} aria-label={t('Lämna partiet')}>←</button>
        <h2 class="liten dampad" style="font-family:var(--font-text);font-size:0.9rem">
          {t('Giv {n}', { n: view.roundNumber })} · {t('först till {n}', { n: view.rules.targetScore })}
        </h2>
        <SoundToggle />
        <RulesToggle />
        <button class="btn btn-ikon" onClick={onTheme} aria-label={t('Välj kortlek')}>⚙︎</button>
      </div>

      <section class={`motspelare ${opponents.length <= 8 ? 'motspelare-bage' : ''}`} aria-label={t('Motspelare')}>
        {opponents.map((p, i) => (
          <div class={`chip ${view.currentPlayer === p.id ? 'chip-tur' : ''}`} key={p.id} style={arcStyle(i, opponents.length)} aria-current={view.currentPlayer === p.id ? 'true' : undefined}>
            <span class="chip-namn">{p.name}</span>
            <span class="liten" aria-label={t('{n} poäng', { n: p.score })}>{p.score} p</span>
            <span class="liten dampad">
              {view.stage === 'play' ? t('{tricks} stick', { tricks: p.tricksWon }) : p.exchanged === null ? t('har inte bytt') : p.exchanged === 1 ? t('bytte 1 kort') : t('bytte {n} kort', { n: p.exchanged })}
            </span>
            <span class="etiketter">
              {p.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
              {p.locked && <span class="etikett etikett-ute">{t('Byter inte')}</span>}
              {view.chicagoBy === p.id && <span class="etikett etikett-granne">Chicago</span>}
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
        {view.phase === 'playing' && <p class="dampad liten">{stageInfo}</p>}

        {view.stage === 'play' && view.phase === 'playing' && (
          <div class={`stick ${showingLast ? 'stick-forra' : ''}`} aria-label={showingLast ? t('Förra sticket') : t('Sticket')}>
            {trickPlays.length === 0 && <p class="dampad liten">{t('Sticket är tomt.')}</p>}
            {trickPlays.map((tp) => (
              <figure class="stick-kort tona-in" key={tp.card.id}>
                <Card card={tp.card} size="md" class="vand" />
                <figcaption class={`liten ${showingLast && view.lastTrick?.winner === tp.player ? 'stick-vinnare' : ''}`}>{name(tp.player)}</figcaption>
              </figure>
            ))}
          </div>
        )}
        {showingLast && <p class="dampad liten">{t('{name} tog förra sticket.', { name: name(view.lastTrick!.winner) })}</p>}

        {view.scorings.length > 0 && view.phase === 'playing' && (
          <ul class="dampad liten" aria-label={t('Poäng den här given')} style="list-style:none;padding:0;margin:4px 0;text-align:center">
            {view.scorings.map((s, i) => (
              <li key={i}>{scoringText(s, name)}</li>
            ))}
          </ul>
        )}
      </section>

      <AiBanner extras={extras} you={view.you} />

      {me && view.hand.length > 0 && (
        <section class="hand" aria-label={t('Din hand')}>
          {view.hand.map((c, i) => {
            const can = !!exchange || (myTurn && playable.has(c.id));
            const chosen = exchange ? swap.includes(c.id) : selected === c.id;
            return (
              <button
                key={c.id}
                class={`hand-kort ${can || view.stage !== 'play' ? 'spelbart' : ''} ${chosen ? 'vald' : ''}`}
                style={arcStyle(i, view.hand.length)}
                disabled={!can}
                aria-pressed={chosen}
                aria-label={`${cardName(c)}${exchange && chosen ? ` (${t('byts')})` : ''}`}
                onClick={() => (exchange ? toggleSwap(c.id) : selected === c.id ? play(c.id) : setSelected(c.id))}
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
          <span>{t('{n} poäng', { n: me.score })}</span>
          {view.handCategory && view.phase === 'playing' && <span class="dampad">{t('Din hand: {hand}', { hand: HAND_NAME[view.handCategory] })}</span>}
          {view.stage === 'play' && <span>{t('{tricks} stick', { tricks: me.tricksWon })}</span>}
          {me.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
        </div>
      )}

      {exchange && (
        <button class="btn btn-primar btn-bred tona-in" onClick={doExchange}>
          {swap.length === 0 ? t('Behåll alla kort') : swap.length === 1 ? t('Byt 1 kort') : t('Byt {n} kort', { n: swap.length })}
        </button>
      )}
      {exchange && exchange.max < 5 && <p class="dampad liten" style="text-align:center">{t('Du kan byta högst {n} kort.', { n: exchange.max })}</p>}
      {askChicago && (
        <div class="drag tona-in">
          <button class="btn btn-kontur" onClick={() => onAct?.({ type: 'noChicago' })}>{t('Nej')}</button>
          <button class="btn btn-primar" onClick={() => onAct?.({ type: 'chicago' })}>{t('Chicago!')}</button>
        </div>
      )}
      {myTurn && view.stage === 'play' && selected !== null && (
        <button class="btn btn-primar btn-bred tona-in" onClick={() => play(selected)}>
          {t('Spela {card}', { card: cardName(view.hand.find((c) => c.id === selected)!) })}
        </button>
      )}
      {myTurn && view.stage === 'play' && selected === null && <p class="dampad liten" style="text-align:center">{t('Tryck på ett kort för att välja det.')}</p>}

      {view.phase !== 'playing' && view.result && (
        <div class="resultat knappar tona-in">
          <ShownHands view={view} name={name} />
          <ul class="info" style="list-style:none;margin:0">
            {view.result.scorings.map((s, i) => (
              <li key={i}>{scoringText(s, name)}</li>
            ))}
            <li>{t('Ställning: {totals}.', { totals: view.players.map((p) => `${name(p.id)} ${view.result!.scores[p.id]}`).join(', ') })}</li>
          </ul>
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

/** Händerna som spelades, som visas efter stickspelet. */
function ShownHands({ view, name }: { view: View; name: (id: string) => string }) {
  const hands = view.result?.hands ?? {};
  if (Object.keys(hands).length === 0) return null;
  return (
    <div class="lek-lista" aria-label={t('Händerna')}>
      {view.players.map((p) =>
        hands[p.id] ? (
          <div class="rad" key={p.id} style="min-height:auto;gap:4px;flex-wrap:wrap">
            <span class="vaxer liten">{name(p.id)}</span>
            {hands[p.id].map((c) => (
              <Card key={c.id} card={c} size="xs" />
            ))}
          </div>
        ) : null,
      )}
    </div>
  );
}
