import { useEffect, useState } from 'preact/hooks';
import { cardName, type Card as CardT } from '../engine/cards';
import type { View } from '../games/hjarter';
import type { ActionMsg } from '../net/protocol';
import { arcStyle } from './arc';
import { AroundBelow, type Around } from './Around';
import { Card } from './Card';
import { isMobile } from './mobil';
import { EndActions, EndNote, LostConnection, MobileTable } from './MobileTable';
import { TableHeader } from './TableHeader';
import { useTrickSounds } from './useSwapSounds';
import { AiBanner, AutoNoteText, isAi, isBot, NextRoundIn, NO_EXTRAS, TurnTimer, type Extras } from './Extras';
import type { HostControls } from './Table';
import { cardsText, joinNames, pointsText, tricksText } from './texts';
import { t } from '../i18n';

interface Props extends Around {
  view: View;
  onAct?: (action: ActionMsg) => void;
  host?: HostControls | null;
  extras?: Extras;
  onLeave: () => void;
  onTheme: () => void;
  waitingFor?: (name: string) => string;
}

interface Play {
  player: string;
  card: CardT;
}

const PASS_LABEL: Record<string, string> = {
  left: t('ge tre kort till vänster'),
  right: t('ge tre kort till höger'),
  across: t('ge tre kort till den mitt emot'),
  none: t('ingen byter den här given'),
};

function lastTrickOf(view: View): { plays: Play[]; winner: string | null } | null {
  const lt = view.lastTrick as unknown as { plays?: Play[]; cards?: Play[]; winner: string | null } | null;
  if (!lt) return null;
  return { plays: lt.plays ?? lt.cards ?? [], winner: lt.winner };
}

/** Spelbord för stickspelet Hjärter. */
export function TrickTable({ view, onAct, host, extras = NO_EXTRAS, onLeave, onTheme, waitingFor, ...around }: Props) {
  useTrickSounds(view.log);
  const names = new Map(view.players.map((p) => [p.id, p.name]));
  const name = (id: string) => (id === view.you ? t('Du') : (names.get(id) ?? t('Okänd')));
  const me = view.players.find((p) => p.id === view.you);
  const opponents = view.players.filter((p) => p.id !== view.you);
  // Alla väljer sina tre kort samtidigt, inte bara den som värden väntar på.
  const canPass = view.stage === 'pass' && (view.legalActions as { type: string }[]).some((a) => a.type === 'pass');
  const [passSel, setPassSel] = useState<number[]>([]);
  useEffect(() => setPassSel([]), [view.roundNumber, view.stage]);
  // Korten man fick vid bytet markeras i första sticket och medan det syns som sista stick.
  const received = new Set(view.trickNumber <= 2 ? view.received.map((c) => c.id) : []);
  const myTurn = view.currentPlayer === view.you && view.legalActions.length > 0;
  const playable = new Set(
    (view.legalActions as { type: string; card?: number }[]).filter((a) => a.type === 'play').map((a) => a.card!),
  );
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => setSelected(null), [view.currentPlayer, view.hand.length]);
  // Effekten ovan körs först efter ritningen. Har kortet spelats automatiskt under tiden finns det inte kvar.
  const selectedCard = myTurn ? view.hand.find((c) => c.id === selected && playable.has(c.id)) : undefined;

  const lastTrick = lastTrickOf(view);
  // Efter given visas sista sticket kvar, så att man ser hur den avgjordes.
  const showingLast = view.trick.length === 0 && !!lastTrick && (view.phase !== 'playing' || view.stage === 'play');
  const trickPlays: Play[] = showingLast ? lastTrick!.plays : (view.trick as Play[]);

  // ── Status ──
  let status = '';
  if (view.phase === 'gameOver') status = view.winner ? (view.winner === view.you ? t('Du vann!') : t('{winner} vann!', { winner: name(view.winner) })) : t('Partiet är slut.');
  else if (view.phase === 'roundOver') status = t('Given är avgjord');
  else if (canPass) status = view.passTo ? t('Välj tre kort att ge till {name}', { name: name(view.passTo) }) : t('Välj tre kort');
  else if (view.stage === 'pass') status = t('Väntar på att alla ger sina kort…');
  else if (myTurn) status = t('Din tur');
  else if (view.currentPlayer) {
    const n = name(view.currentPlayer);
    status = waitingFor ? waitingFor(n) : t('{name} funderar…', { name: n });
  }

  const trickInfo =
    view.stage === 'pass'
      ? t('Kortbyte: {dir}', { dir: PASS_LABEL[view.passDirection] })
      : `${t('Stick {n} av {total}', { n: view.trickNumber, total: view.tricksTotal })}${view.heartsBroken ? ` · ${t('hjärter är brutet')}` : ''}`;

  const resultText = describeResult(view, name);
  const togglePass = (id: number) =>
    setPassSel((sel) => (sel.includes(id) ? sel.filter((x) => x !== id) : sel.length < 3 ? [...sel, id] : sel));
  const givePass = () => {
    onAct?.({ type: 'pass', cards: [...passSel].sort((a, b) => a - b) } as ActionMsg);
    setPassSel([]);
  };
  const play = (id: number) => {
    onAct?.({ type: 'play', card: id });
    setSelected(null);
  };

  const heading = t('Giv {n}', { n: view.roundNumber });
  const winner = showingLast ? (lastTrick?.winner ?? null) : null;
  const passButton = canPass && (
    <button class="btn btn-primar" disabled={passSel.length !== 3} onClick={givePass}>
      {passSel.length === 3 ? t('Ge tre kort till {name}', { name: view.passTo ? name(view.passTo) : '…' }) : t('Välj {n} kort till', { n: 3 - passSel.length })}
    </button>
  );
  const playButton = selectedCard && (
    <button class="btn btn-primar" onClick={() => play(selectedCard.id)}>
      {t('Spela {card}', { card: cardName(selectedCard) })}
    </button>
  );
  const handCard = (c: CardT, i: number, cls: string) => {
    const can = canPass || (myTurn && playable.has(c.id));
    const chosen = canPass ? passSel.includes(c.id) : selectedCard?.id === c.id;
    return (
      <button
        key={c.id}
        class={`${cls} ${can ? 'spelbart' : ''} ${chosen ? 'vald' : ''} ${received.has(c.id) ? 'hand-kort-ny' : ''}`}
        style={arcStyle(i, view.hand.length)}
        data-ny={received.has(c.id) ? t('ny') : undefined}
        disabled={!can}
        aria-pressed={chosen}
        aria-label={`${cardName(c)}${received.has(c.id) ? ` (${t('fick vid bytet')})` : ''}${can ? '' : ` (${t('kan inte spelas nu')})`}`}
        onClick={() => (canPass ? togglePass(c.id) : selectedCard?.id === c.id ? play(c.id) : setSelected(c.id))}
      >
        <Card card={c} size="sm" />
      </button>
    );
  };

  if (isMobile.value) {
    // Runt bordet i spelordning, med början till vänster om dig: vänster, uppe, höger och du nederst.
    const at = view.players.findIndex((p) => p.id === view.you) + 1;
    const around4 = [...view.players.slice(at), ...view.players.slice(0, at)];
    // Handen i två rader när den är större än sju kort, den längre raden överst.
    const perRow = view.hand.length > 7 ? Math.ceil(view.hand.length / 2) : view.hand.length;
    const rows = [view.hand.slice(0, perRow), view.hand.slice(perRow)].filter((r) => r.length > 0);
    return (
      <MobileTable
        {...around}
        heading={heading}
        extras={extras}
        you={view.you}
        seated={!!me}
        playing={view.phase === 'playing'}
        nameOf={name}
        onLeave={onLeave}
        onTheme={onTheme}
        zoneClass="zon-hjarter"
        opponents={around4.filter((p) => p.id !== view.you).map((p) => (
          <div class={`chip chip-lag ${view.currentPlayer === p.id ? 'chip-tur' : ''} ${p.out ? 'chip-ute' : ''}`} key={p.id} aria-current={view.currentPlayer === p.id ? 'true' : undefined}>
            <span class="chip-namn">{p.name}</span>
            <span class="chip-rader">
              <span aria-label={pointsText(p.score)}>{p.score} p{p.roundPoints ? ` (+${p.roundPoints})` : ''}</span>
              <span class="dampad">{tricksText(p.tricksWon)}</span>
            </span>
            <span class="etiketter">
              {p.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
              {p.out && <span class="etikett etikett-ute">{t('Ute')}</span>}
              {view.stage === 'pass' && p.hasPassed && <span class="etikett etikett-bot">{t('Har gett')}</span>}
              {isAi(extras, p.id) && <span class="etikett etikett-ai">AI</span>}
            </span>
          </div>
        ))}
        middle={
          <>
            <p class="status" aria-live="polite">{status}</p>
            <LostConnection extras={extras} nameOf={name} />
            <AutoNoteText extras={extras} nameOf={name} you={view.you} />
            <p class="dampad liten">
              {trickInfo}
              {winner && ` · ${t('{name} tog förra sticket.', { name: name(winner) })}`}
            </p>
            {view.stage === 'pass' ? (
              view.yourPass && <p class="dampad liten">{t('Du ger {cards}.', { cards: joinNames(view.yourPass.map(cardName).map((n) => n.toLowerCase())) })}</p>
            ) : (
              <div class="stick-bord" role="group" aria-label={showingLast ? t('Förra sticket') : t('Sticket')}>
                {around4.map((p, i) => {
                  const played = trickPlays.find((tp) => tp.player === p.id);
                  return (
                    <figure class={`stick-plats stick-plats-${i} ${winner === p.id ? 'stick-vann' : ''} ${showingLast ? 'stick-gammalt' : ''}`} key={p.id}>
                      {played ? (
                        <Card card={played.card} size="md" class="vand" key={played.card.id} />
                      ) : (
                        <div class={`kort-plats ${p.id === view.you ? '' : 'kort-plats-annan'}`} />
                      )}
                      <figcaption class={winner === p.id ? 'stick-vinnare' : ''}>{name(p.id)}</figcaption>
                    </figure>
                  );
                })}
              </div>
            )}
          </>
        }
        own={
          <>
            {me && (
              <div class="zon-rad">
                <strong>{me.name}</strong>
                <span>{pointsText(me.score)}{me.roundPoints ? ` (+${me.roundPoints})` : ''}</span>
                <span class="dampad">{tricksText(me.tricksWon)}</span>
                {me.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
              </div>
            )}
            {view.phase !== 'playing' ? (
              <div class="zon-resultat">
                {resultText && <p class="info">{resultText}</p>}
                <EndNote phase={view.phase} extras={extras} word="giv" />
              </div>
            ) : (
              me && (
                <div class={`mhand ${myTurn || canPass ? 'mhand-tur' : ''}`} role="group" aria-label={t('Din hand')} style={{ '--rad': String(perRow) }}>
                  {rows.map((row, r) => (
                    <div class="mhand-rad" key={r}>{row.map((c, i) => handCard(c, r * perRow + i, 'mhand-kort'))}</div>
                  ))}
                </div>
              )
            )}
          </>
        }
        actions={
          view.phase === 'playing' ? (
            passButton ||
            playButton ||
            around.footer ||
            (myTurn && playable.size > 0 && <p class="dampad liten">{t('Tryck på ett kort för att välja det.')}</p>)
          ) : (
            <EndActions
              phase={view.phase}
              host={host}
              next={t('Nästa giv')}
              waiting={t('Väntar på att värden startar nästa giv…')}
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
          return (
            <div class={`chip ${view.currentPlayer === p.id ? 'chip-tur' : ''} ${p.out ? 'chip-ute' : ''}`} key={p.id} style={arcStyle(i, opponents.length)} aria-current={view.currentPlayer === p.id ? 'true' : undefined}>
              <span class="chip-namn">{p.name}</span>
              <span class="liten" aria-label={pointsText(p.score)}>{p.score} p{p.roundPoints ? ` (+${p.roundPoints})` : ''}</span>
              <span class="liten dampad chip-rader">
                <span>{cardsText(p.cardCount)}</span> <span>{tricksText(p.tricksWon)}</span>
              </span>
              <span class="etiketter">
                {p.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
                {p.out && <span class="etikett etikett-ute">{t('Ute')}</span>}
                {view.stage === 'pass' && p.hasPassed && <span class="etikett etikett-bot">{t('Har gett')}</span>}
                {isAi(extras, p.id) && <span class="etikett etikett-ai">AI</span>}
                {isBot(extras, p.id) && !p.isDealer && !p.out && <span class="etikett etikett-bot">Bot</span>}
              </span>
            </div>
          );
        })}
      </section>

      <section class="bord-mitt">
        <p class="status" aria-live="polite">{status}</p>
        {view.phase === 'playing' && <TurnTimer extras={extras} you={view.you} nameOf={name} />}
        <AutoNoteText extras={extras} nameOf={name} you={view.you} />
        {trickInfo && <p class="dampad liten">{trickInfo}</p>}

        <div class={`stick ${showingLast ? 'stick-forra' : ''}`} aria-label={showingLast ? t('Förra sticket') : t('Sticket')}>
          {trickPlays.length === 0 && <p class="dampad liten">{t('Sticket är tomt.')}</p>}
          {trickPlays.map((tp) => (
            <figure class="stick-kort tona-in" key={tp.card.id}>
              <Card card={tp.card} size="md" class="vand" />
              <figcaption class={`liten ${lastTrick && showingLast && lastTrick.winner === tp.player ? 'stick-vinnare' : ''}`}>{name(tp.player)}</figcaption>
            </figure>
          ))}
        </div>
        {winner && <p class="dampad liten">{t('{name} tog förra sticket.', { name: name(winner) })}</p>}
      </section>

      <AiBanner extras={extras} you={view.you} />

      {me && view.hand.length > 0 && (
        <section class="hand" aria-label={t('Din hand')}>
          {view.hand.map((c, i) => handCard(c, i, 'hand-kort'))}
        </section>
      )}

      {me && (
        <div class="rad" style="min-height:auto;justify-content:center">
          <strong>{me.name}</strong>
          <span>{pointsText(me.score)}{me.roundPoints ? ` (+${me.roundPoints})` : ''}</span>
          <span class="dampad">{tricksText(me.tricksWon)}</span>
          {me.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
        </div>
      )}

      {view.stage === 'pass' && view.yourPass && (
        <p class="dampad liten" style="text-align:center">{t('Du ger {cards}.', { cards: joinNames(view.yourPass.map(cardName).map((n) => n.toLowerCase())) })}</p>
      )}
      {view.stage === 'play' && view.trickNumber <= 2 && view.received.length > 0 && (
        <p class="dampad liten" style="text-align:center">{t('Du fick {cards} (markerade).', { cards: joinNames(view.received.map(cardName).map((n) => n.toLowerCase())) })}</p>
      )}
      {/* Knappen stannar i nederkanten (.drag), så den syns även i ett lågt fönster. */}
      {passButton && <div class="drag tona-in">{passButton}</div>}
      {playButton && <div class="drag tona-in">{playButton}</div>}
      {myTurn && !selectedCard && playable.size > 0 && <p class="dampad liten" style="text-align:center">{t('Tryck på ett kort för att välja det.')}</p>}

      {view.phase !== 'playing' && (
        <div class="resultat knappar tona-in">
          {resultText && <p class="info">{resultText}</p>}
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
      <AroundBelow {...around} />
    </div>
  );
}

function describeResult(view: View, name: (id: string) => string): string {
  const r = view.result;
  if (!r) return '';
  if (r.moonShooter) {
    const who = r.moonShooter === view.you ? t('Du') : name(r.moonShooter);
    return t('{name} tog hem alla 26 poäng! Alla andra får 26.', { name: who });
  }
  const got = view.players
    .filter((p) => r.added[p.id] > 0)
    .map((p) => `${name(p.id)} ${r.added[p.id]}`);
  const totals = view.players.map((p) => `${name(p.id)} ${r.scores[p.id]}`).join(', ');
  return `${got.length ? t('Poäng den här given: {list}.', { list: joinNames(got) }) : t('Inga poäng den här given.')} ${t('Ställning: {totals}.', { totals })}`;
}
