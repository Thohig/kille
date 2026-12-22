import { DECKS, type Card as CardT } from '../engine/cards';
import { FirstTips } from './FirstTips';
import type { PlayerSummary, PlayerView } from '../engine/types';
import { arcStyle } from './arc';
import { AroundBelow, type Around } from './Around';
import { Card } from './Card';
import { isMobile } from './mobil';
import { EndActions, EndNote, LostConnection, MobileTable } from './MobileTable';
import { TableHeader } from './TableHeader';
import { useSwapSounds } from './useSwapSounds';
import { AiBanner, AutoNoteText, isAi, isBot, NextRoundIn, NO_EXTRAS, TurnTimer, type Extras } from './Extras';
import { describeResult, nameFn, roundEventTexts } from './texts';
import { t } from '../i18n';

/** Det spelbordet behöver av värden: gå vidare och spela igen. */
export type HostControls = Pick<import('./hostControls').HostControls, 'nextRound' | 'restart'>;

interface Props extends Around {
  view: PlayerView;
  onAct?: (action: 'keep' | 'swap') => void;
  host?: HostControls | null;
  /** Klocka, AI/bot-markeringar och automatiska drag från värden. */
  extras?: Extras;
  onLeave: () => void;
  onTheme: () => void;
  /** Text när det inte är din tur (t.ex. pass-and-play). */
  waitingFor?: (name: string) => string;
  /** Visa inte eget kort (pass-and-play mellan turer). */
  hideOwn?: boolean;
}

function Lives({ lives, max, label }: { lives: number; max: number; label?: string }) {
  return (
    <span class="liv" role="img" aria-label={label ?? (lives === 1 ? t('1 liv kvar') : t('{n} liv kvar', { n: lives }))}>
      {Array.from({ length: max }, (_, i) => (
        <i key={i} class={i < lives ? '' : 'tomt'} />
      ))}
    </span>
  );
}

function involved(view: PlayerView): Set<string> {
  const e = view.log.at(-1);
  const out = new Set<string>();
  if (!e) return out;
  if ('player' in e && e.player) out.add(e.player);
  if ('target' in e && e.target) out.add(e.target);
  return out;
}

export function Table({ view, onAct, host, extras = NO_EXTRAS, onLeave, onTheme, waitingFor, hideOwn, ...around }: Props) {
  const name = nameFn(view);
  useSwapSounds(view.log);
  const me = view.players.find((p) => p.id === view.you);
  const opponents = view.players.filter((p) => p.id !== view.you);
  const max = Math.max(view.rules.startingLives, ...view.players.map((p) => p.lives));
  const myTurn = view.currentPlayer === view.you && view.legalActions.length > 0;
  const result = view.result;
  const flash = involved(view);
  const events = roundEventTexts(view);

  const deckSize = DECKS[view.rules.deck].length;
  const rankOf = (c: CardT | null) => (c ? { value: c.rank + 1, of: deckSize } : undefined);

  const cardFor = (p: PlayerSummary): { card: CardT | null; known: boolean } => {
    if (result?.cards[p.id]) return { card: result.cards[p.id], known: false };
    const k = view.known[p.id];
    return { card: k ?? null, known: !!k };
  };

  let status: string;
  if (view.phase === 'gameOver') {
    status = view.winner ? (view.winner === view.you ? t('Du vann!') : t('{winner} vann!', { winner: name(view.winner) })) : t('Partiet är slut.');
  } else if (view.phase === 'roundOver') {
    status = t('Korten visas');
  } else if (myTurn) {
    status = view.you === view.dealer ? t('Din tur – du ger och spelar sist') : t('Din tur');
  } else if (view.currentPlayer) {
    const n = name(view.currentPlayer);
    status = waitingFor ? waitingFor(n) : t('{name} funderar…', { name: n });
  } else status = '';

  const swapLabel =
    view.swapTarget === 'deck' ? t('Byt med leken') : view.swapTarget ? t('Byt med {name}', { name: name(view.swapTarget) }) : t('Byt');

  const ownCard = me && !hideOwn ? (view.yourCard ?? (result ? result.cards[view.you] : null)) : null;
  const loser = (id: string) => !!result?.losers.includes(id);

  const heading = t('Runda {n}', { n: view.roundNumber });
  const deckText = view.deckCount === 1 ? t('1 kort kvar i leken') : t('{n} kort kvar i leken', { n: view.deckCount });
  const chipClass = (p: PlayerSummary, isTarget: boolean) =>
    [
      'chip',
      isTarget ? 'chip-granne' : '',
      view.currentPlayer === p.id ? 'chip-tur' : '',
      p.eliminated ? 'chip-ute' : '',
      loser(p.id) ? 'chip-forlorare' : '',
      flash.has(p.id) ? 'chip-flash' : '',
    ].join(' ');
  const ownCardClass = view.log.at(-1)?.type === 'swapped' || view.log.at(-1)?.type === 'swappedWithDeck' ? 'byt-in' : 'vand';
  const tips = me && view.phase !== 'gameOver' && <FirstTips deck={view.rules.deck} onTheme={onTheme} />;
  const eventList = (
    <ol class="handelser" aria-live="polite" aria-label={t('Senaste händelser')}>
      {events.map((text, i) => (
        <li key={`${view.log.length}-${i}`} class={i === events.length - 1 ? 'senast tona-in' : ''}>{text}</li>
      ))}
    </ol>
  );
  const moves = view.phase === 'playing' && myTurn && onAct && (
    <>
      <button class="btn btn-kontur" onClick={() => onAct('keep')}>{t('Behåll')}</button>
      <button class="btn btn-primar" disabled={!view.legalActions.includes('swap')} onClick={() => onAct('swap')}>
        {swapLabel}
      </button>
    </>
  );

  if (isMobile.value) {
    return (
      <MobileTable
        {...around}
        heading={heading}
        extras={extras}
        you={view.you}
        seated={!!me}
        playing={view.phase === 'playing'}
        showSeconds
        nameOf={(id) => name(id)}
        onLeave={onLeave}
        onTheme={onTheme}
        zoneClass="zon-kille"
        tips={tips}
        opponents={opponents.map((p) => {
          const { card, known } = cardFor(p);
          const isTarget = view.phase === 'playing' && view.swapTarget === p.id;
          return (
            <div class={chipClass(p, isTarget)} key={p.id} aria-current={view.currentPlayer === p.id ? 'true' : undefined}>
              <span class="chip-namn">{p.name}</span>
              <Lives lives={p.lives} max={max} />
              {p.hasCard ? (
                <Card card={card} rank={rankOf(card)} faceDown={!card} size="sm" class={card ? 'vand' : ''} key={card ? card.id : 'dold'} />
              ) : (
                <div class="chip-tomt-kort" />
              )}
              {known && <span class="kand" title={t('Du vet vilket kort')}>{t('känt')}</span>}
              <span class="etiketter">
                {p.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
                {p.eliminated && <span class="etikett etikett-ute">{t('Ute')}</span>}
                {isTarget && <span class="etikett etikett-granne">{t('Granne')}</span>}
                {isAi(extras, p.id) && <span class="etikett etikett-ai">AI</span>}
              </span>
            </div>
          );
        })}
        middle={
          <>
            <p class="status" aria-live="polite">{status}</p>
            <LostConnection extras={extras} nameOf={(id) => name(id)} />
            <AutoNoteText extras={extras} nameOf={(id) => name(id)} you={view.you} />
            {result && view.phase !== 'playing' && <p class="info">{describeResult(result, view)}</p>}
            {eventList}
          </>
        }
        own={
          <>
            {me && (
              <>
                {ownCard ? (
                  <Card card={ownCard} rank={rankOf(ownCard)} size="lg" class={ownCardClass} key={ownCard.id} />
                ) : me.eliminated ? (
                  <div class="kort-plats" />
                ) : (
                  <Card faceDown size="lg" />
                )}
                <div class="zon-rad">
                  <strong>{me.name}</strong>
                  <Lives lives={me.lives} max={max} />
                  {me.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
                  {me.eliminated && <span class="etikett etikett-ute">{t('Ute')}</span>}
                </div>
              </>
            )}
            <div class="zon-rad zon-not">
              {view.phase === 'playing' ? <p class="leken">{deckText}</p> : <EndNote phase={view.phase} extras={extras} />}
            </div>
          </>
        }
        actions={
          view.phase === 'playing' ? (
            moves || around.footer
          ) : (
            <EndActions
              phase={view.phase}
              host={host}
              next={t('Nästa runda')}
              waiting={t('Väntar på att värden startar nästa runda…')}
              footer={around.footer}
              onLeave={onLeave}
            />
          )
        }
      />
    );
  }

  return (
    <div class="sida">
      <TableHeader heading={heading} extras={extras} onLeave={onLeave} onTheme={onTheme} />

      <section class={`motspelare ${opponents.length <= 8 ? 'motspelare-bage' : ''}`} aria-label={t('Motspelare')}>
        {opponents.map((p, i) => {
          const { card, known } = cardFor(p);
          const isTarget = view.phase === 'playing' && view.swapTarget === p.id;
          return (
            <div class={chipClass(p, isTarget)} key={p.id} style={arcStyle(i, opponents.length)} aria-current={view.currentPlayer === p.id ? 'true' : undefined}>
              <span class="chip-namn">{p.name}</span>
              <Lives lives={p.lives} max={max} />
              {p.hasCard ? (
                <Card card={card} rank={rankOf(card)} faceDown={!card} size="sm" class={card ? 'vand' : ''} key={card ? card.id : 'dold'} />
              ) : (
                <div class="chip-tomt-kort" />
              )}
              {known && <span class="kand" title={t('Du vet vilket kort')}>{t('känt')}</span>}
              <span class="etiketter">
                {p.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
                {p.eliminated && <span class="etikett etikett-ute">{t('Ute')}</span>}
                {isTarget && <span class="etikett etikett-granne">{t('Granne')}</span>}
                {isAi(extras, p.id) && <span class="etikett etikett-ai">AI</span>}
                {isBot(extras, p.id) && !p.isDealer && !p.eliminated && !isTarget && <span class="etikett etikett-bot">Bot</span>}
              </span>
            </div>
          );
        })}
      </section>

      <section class="bord-mitt">
        {tips}
        <p class="status" aria-live="polite">{status}</p>
        {view.phase === 'playing' && <TurnTimer extras={extras} you={view.you} nameOf={(id) => name(id)} />}
        <AutoNoteText extras={extras} nameOf={(id) => name(id)} you={view.you} />
        {eventList}

        {me && (
          <div class="min-plats">
            {ownCard ? (
              <Card card={ownCard} rank={rankOf(ownCard)} size="lg" class={ownCardClass} key={ownCard.id} />
            ) : (
              <Card faceDown size="lg" />
            )}
            <div class="rad" style="min-height:auto">
              <strong>{me.name}</strong>
              <Lives lives={me.lives} max={max} />
              {me.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
              {me.eliminated && <span class="etikett etikett-ute">{t('Ute')}</span>}
            </div>
          </div>
        )}
        {view.phase === 'playing' && <p class="leken">{deckText}</p>}
      </section>

      <AiBanner extras={extras} you={view.you} />
      {moves && <div class="drag tona-in">{moves}</div>}

      {view.phase !== 'playing' && (
        <div class="resultat knappar tona-in">
          {result && <p class="info">{describeResult(result, view)}</p>}
          {view.phase === 'roundOver' &&
            (host ? (
              <>
                <button class="btn btn-primar" onClick={host.nextRound}>{t('Nästa runda')}</button>
                <NextRoundIn extras={extras} />
              </>
            ) : (
              <>
                <p class="dampad">{t('Väntar på att värden startar nästa runda…')}</p>
                <NextRoundIn extras={extras} />
              </>
            ))}
          {view.phase === 'gameOver' && (
            <>
              {host ? (
                <button class="btn btn-primar" onClick={host.restart}>{t('Spela igen')}</button>
              ) : (
                <p class="dampad">{t('Värden kan starta ett nytt parti.')}</p>
              )}
              <button class="btn btn-kontur" onClick={onLeave}>{t('Till start')}</button>
            </>
          )}
        </div>
      )}
      <AroundBelow {...around} />
    </div>
  );
}
