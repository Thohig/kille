import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Choice, Meld, PlayerSummary, Tile as TileT, View } from '../games/mahjong';
import { KINDS } from '../games/mahjong/tiles';
import type { ActionMsg } from '../net/protocol';
import { AiBanner, AutoNoteText, isAi, isBot, NextRoundIn, NO_EXTRAS, TurnTimer, useTurnLeft, type Extras } from './Extras';
import { faanLabel, tileName, windName } from './mahjongText';
import { RulesToggle } from './RulesPanel';
import { SoundToggle } from './SoundToggle';
import type { HostControls } from './Table';
import { Tile } from './Tile';
import { useMahjongSounds } from './useSwapSounds';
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

type Place = 'topp' | 'vanster' | 'hoger' | 'du';

/**
 * Mahjongbordet sett från din plats: din hand nederst, motspelarnas dolda brickor som baksidor
 * (överst liggande, till vänster och höger från sidan), synliga kombinationer vid respektive hand,
 * muren som en ring runt en mittruta och varje spelares slänghög mellan muren och spelaren.
 */
export function MahjongTable({ view, onAct, host, extras = NO_EXTRAS, onLeave, onTheme, waitingFor, footer }: Props) {
  useMahjongSounds(view.log);
  const names = new Map(view.players.map((p) => [p.id, p.name]));
  const name = (id: string) => (id === view.you ? t('Du') : (names.get(id) ?? t('Okänd')));
  const meIndex = Math.max(0, view.players.findIndex((p) => p.id === view.you));
  const me = view.players.find((p) => p.id === view.you);
  // Turordningen går till höger: nästa spelare sitter till höger, den mitt emot överst.
  const at = (k: number) => view.players[(meIndex + k) % view.players.length];
  const seats: Record<Place, PlayerSummary> = { du: at(0), hoger: at(1), topp: at(2), vanster: at(3) };

  const legal = view.legalActions;
  const myMove = view.phase === 'playing' && view.currentPlayer === view.you && legal.length > 0;
  const calling = myMove && view.step === 'calls';
  const discarding = myMove && view.step === 'discard';
  const discardable = new Set(legal.flatMap((a) => (a.type === 'discard' ? [a.kind] : [])));
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => setSelected(null), [view.turn, view.step, view.hand.length]);
  const selectedTile = selected === null ? null : (view.hand.find((x) => x.id === selected) ?? null);

  const act = (a: Choice) => {
    onAct?.(a as ActionMsg);
    setSelected(null);
  };
  const discard = (tile: TileT) => act({ type: 'discard', kind: tile.kind });
  const tap = (tile: TileT) => {
    if (!discarding || !discardable.has(tile.kind)) return;
    if (selected === tile.id) discard(tile);
    else setSelected(tile.id);
  };

  // Den dragna brickan visas för sig längst till höger.
  const drawnId = view.drawn?.id ?? null;
  const hand = [...view.hand.filter((x) => x.id !== drawnId), ...view.hand.filter((x) => x.id === drawnId)];
  const lastId = view.lastDiscard?.tile.id ?? null;

  let status = '';
  if (view.phase === 'gameOver') status = view.winner ? (view.winner === view.you ? t('Du vann partiet!') : t('{winner} vann partiet!', { winner: name(view.winner) })) : t('Partiet är slut.');
  else if (view.phase === 'roundOver') status = view.result?.winner ? t('Mahjong!') : t('Oavgjort – muren tog slut');
  else if (calling) status = t('Vill du anropa {tile}?', { tile: tileName(view.calls!.tile.kind) });
  else if (view.step === 'calls') status = view.calls?.youAnswered ? t('Väntar på de andras svar…') : t('Väntar på anrop…');
  else if (discarding) status = legal.some((a) => a.type === 'win') ? t('Mahjong! Du kan vinna.') : t('Din tur – släng en bricka');
  else {
    const n = name(view.turn);
    status = waitingFor ? waitingFor(n) : t('{name} funderar…', { name: n });
  }

  const kongs = discarding ? legal.filter((a): a is Extract<Choice, { type: 'kong' }> => a.type === 'kong') : [];
  const canWin = discarding && legal.some((a) => a.type === 'win');

  return (
    <div class="sida mj-sida">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={onLeave} aria-label={t('Lämna partiet')}>←</button>
        <h2 class="liten dampad" style="font-family:var(--font-text);font-size:0.9rem">
          {t('{wind}varvet', { wind: windName(view.roundWind) })} · {t('Giv {n} av {total}', { n: view.handNumber, total: view.totalHands })}
        </h2>
        <SoundToggle />
        <RulesToggle />
        <button class="btn btn-ikon" onClick={onTheme} aria-label={t('Välj kortlek')}>⚙︎</button>
      </div>

      <div class="mj-bord">
        <Opponent place="topp" p={seats.topp} view={view} extras={extras} />
        <Opponent place="vanster" p={seats.vanster} view={view} extras={extras} />
        <Opponent place="hoger" p={seats.hoger} view={view} extras={extras} />

        <div class="mj-mitt">
          <Discards place="topp" p={seats.topp} lastId={lastId} />
          <Discards place="vanster" p={seats.vanster} lastId={lastId} />
          <Wall view={view} />
          <Discards place="hoger" p={seats.hoger} lastId={lastId} />
          <Discards place="du" p={seats.du} lastId={lastId} />
        </div>
      </div>

      <section class="bord-mitt mj-status">
        <p class="status" aria-live="polite">{status}</p>
        {view.phase === 'playing' && <TurnTimer extras={extras} you={view.you} nameOf={name} />}
        <AutoNoteText extras={extras} nameOf={name} you={view.you} />
      </section>

      <AiBanner extras={extras} you={view.you} />

      {calling && <CallBar view={view} extras={extras} onAct={act} />}

      {me && (
        <section class="mj-du" aria-label={t('Din plats')}>
          <div class="rad mj-namnrad">
            <strong>{me.name}</strong>
            <span class="etikett">{windName(me.seatWind)}</span>
            {me.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
            <span class="liten">{t('{n} poäng', { n: me.score })}</span>
          </div>
          {(me.melds.length > 0 || me.flowers.length > 0) && <Melds melds={me.melds} flowers={me.flowers} size="sm" />}
          <div class="mj-hand" role="group" aria-label={t('Din hand')}>
            {hand.map((x) => {
              const can = discarding && discardable.has(x.kind);
              return (
                <button
                  key={x.id}
                  class={`mj-handbricka ${x.id === drawnId ? 'mj-dragen' : ''} ${selected === x.id ? 'vald' : ''} ${can ? 'spelbart' : ''}`}
                  disabled={!can}
                  aria-pressed={selected === x.id}
                  aria-label={`${tileName(x.kind)}${x.id === drawnId ? ` (${t('nyss dragen')})` : ''}`}
                  onClick={() => tap(x)}
                >
                  <Tile kind={x.kind} size="lg" label="" />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {discarding && (
        <div class="drag tona-in">
          {canWin && <button class="btn btn-primar" onClick={() => act({ type: 'win' })}>{t('Mahjong!')}</button>}
          {kongs.map((k) => (
            <button key={k.kind} class="btn btn-kontur" onClick={() => act(k)}>{t('Kong: {tile}', { tile: tileName(k.kind) })}</button>
          ))}
          {selectedTile ? (
            <button class="btn btn-primar" onClick={() => discard(selectedTile)}>{t('Släng {tile}', { tile: tileName(selectedTile.kind) })}</button>
          ) : (
            <p class="dampad liten" style="text-align:center;flex:1">{t('Tryck på en bricka för att välja den, och en gång till för att slänga.')}</p>
          )}
        </div>
      )}

      {view.phase !== 'playing' && (
        <div class="resultat knappar tona-in">
          {view.result && <Result view={view} name={name} />}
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

/** En motspelare: namn, vind och poäng, dolda brickor som baksidor och synliga kombinationer. */
function Opponent({ place, p, view, extras }: { place: Place; p: PlayerSummary; view: View; extras: Extras }) {
  const side = place !== 'topp';
  const active = view.phase === 'playing' && view.step === 'discard' && view.turn === p.id;
  return (
    <section class={`mj-motspelare mj-${place}`} aria-label={t('{name}, {wind}', { name: p.name, wind: windName(p.seatWind) })}>
      <div class={`chip ${active ? 'chip-tur' : ''}`} aria-current={active ? 'true' : undefined}>
        <span class="chip-namn">{p.name}</span>
        <span class="liten">{windName(p.seatWind)} · {t('{n} p', { n: p.score })}</span>
        <span class="etiketter">
          {p.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
          {isAi(extras, p.id) && <span class="etikett etikett-ai">AI</span>}
          {isBot(extras, p.id) && <span class="etikett etikett-bot">Bot</span>}
        </span>
      </div>
      <div class={`mj-dolda ${side ? 'mj-dolda-sida' : ''}`} role="img" aria-label={t('{n} dolda brickor', { n: p.handCount })}>
        {Array.from({ length: p.handCount }, (_, i) => (
          <Tile key={i} size="xs" side={side} label="" />
        ))}
      </div>
      {(p.melds.length > 0 || p.flowers.length > 0) && <Melds melds={p.melds} flowers={p.flowers} size="xs" />}
    </section>
  );
}

function Melds({ melds, flowers, size }: { melds: Meld[]; flowers: TileT[]; size: 'xs' | 'sm' }) {
  const label = (m: Meld) => (m.type === 'chow' ? t('Chow') : m.type === 'pung' ? t('Pung') : m.concealed ? t('Dold kong') : t('Kong'));
  return (
    <div class="mj-kombinationer">
      {melds.map((m, i) => (
        <span class="mj-kombination" key={i} role="group" aria-label={`${label(m)}: ${m.tiles.map((x) => tileName(x.kind)).join(', ')}`}>
          {m.tiles.map((x) => (
            <Tile key={x.id} kind={x.kind} size={size} label="" />
          ))}
        </span>
      ))}
      {flowers.length > 0 && (
        <span class="mj-kombination" role="group" aria-label={t('Blommor och årstider')}>
          {flowers.map((x) => (
            <Tile key={x.id} kind={x.kind} size={size} />
          ))}
        </span>
      )}
    </div>
  );
}

function Discards({ place, p, lastId }: { place: Place; p: PlayerSummary; lastId: number | null }) {
  return (
    <div class={`mj-slang mj-slang-${place}`} role="group" aria-label={t('{name} har slängt', { name: p.name })}>
      {p.discards.map((x) => (
        <Tile key={x.id} kind={x.kind} size="xs" class={x.id === lastId ? 'mj-senast' : ''} label={x.id === lastId ? t('{tile} (senast slängd)', { tile: tileName(x.kind) }) : undefined} />
      ))}
    </div>
  );
}

/** Muren som en ring av staplar (två brickor per stapel) runt mittrutan. */
function Wall({ view }: { view: View }) {
  const stacks = Math.ceil(view.wallCount / 2);
  const perSide = Math.ceil(view.wallTotal / 8);
  const sides = [0, 1, 2, 3].map((i) => Math.max(0, Math.min(perSide, stacks - i * perSide)));
  return (
    <div class="mj-mur" aria-label={t('Muren: {n} brickor kvar', { n: view.wallCount })}>
      {sides.map((n, i) => (
        <div key={i} class={`mj-murdel mj-murdel-${i}`} aria-hidden="true">
          {Array.from({ length: n }, (_, k) => (
            <span key={k} class="mj-stapel" />
          ))}
        </div>
      ))}
      <div class="mj-mittruta">
        <span>{t('{wind}varvet', { wind: windName(view.roundWind) })}</span>
        <span>{t('Giv {n} av {total}', { n: view.handNumber, total: view.totalHands })}</span>
        <strong>{t('{n} kvar i muren', { n: view.wallCount })}</strong>
        {view.calls && view.phase === 'playing' && <Tile kind={view.calls.tile.kind} size="sm" class="mj-senast" />}
      </div>
    </div>
  );
}

/** Anropsknapparna med nedräkning. Anrop som inte går är nedtonade; flera chow ger ett val. */
function CallBar({ view, extras, onAct }: { view: View; extras: Extras; onAct: (a: Choice) => void }) {
  const turn = useTurnLeft(extras);
  const secs = turn && turn.reason === 'phase' ? Math.ceil(turn.msLeft / 1000) : null;
  const legal = view.legalActions;
  const has = (type: Choice['type']) => legal.find((a) => a.type === type);
  const chows = legal.filter((a): a is Extract<Choice, { type: 'chow' }> => a.type === 'chow');
  const [choosing, setChoosing] = useState(false);
  const tile = view.calls!.tile;
  const kong = has('kong');
  return (
    <section class="mj-anrop tona-in" aria-label={t('Anrop')}>
      <div class="rad" style="justify-content:center;gap:10px">
        <Tile kind={tile.kind} size="md" class="mj-senast" />
        {secs !== null && (
          <span class={`liten ${secs <= 2 ? 'timer-bradskande' : ''}`} role="timer">
            {t('{s} s kvar', { s: secs })}
          </span>
        )}
      </div>
      <div class="drag mj-anropsknappar">
        <button class="btn btn-kontur" disabled={!has('pung')} onClick={() => onAct({ type: 'pung' })}>{t('Pung')}</button>
        <button class="btn btn-kontur" disabled={!kong} onClick={() => kong && onAct(kong)}>{t('Kong')}</button>
        <button class="btn btn-kontur" disabled={!chows.length} onClick={() => (chows.length === 1 ? onAct(chows[0]) : setChoosing(true))}>{t('Chow')}</button>
        <button class="btn btn-primar" disabled={!has('win')} onClick={() => onAct({ type: 'win' })}>{t('Mahjong!')}</button>
        <button class="btn btn-kontur" onClick={() => onAct({ type: 'pass' })}>{t('Passa')}</button>
      </div>
      {choosing && chows.length > 1 && (
        <div class="drag mj-chowval" role="group" aria-label={t('Välj chow')}>
          {chows.map((c) => {
            const start = KINDS.indexOf(c.start);
            const run = [0, 1, 2].map((d) => KINDS[start + d]);
            return (
              <button key={c.start} class="btn btn-kontur" onClick={() => onAct(c)} aria-label={t('Chow: {tiles}', { tiles: run.map(tileName).join(', ') })}>
                {run.map((k) => (
                  <Tile key={k} kind={k} size="xs" label="" />
                ))}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Result({ view, name }: { view: View; name: (id: string) => string }) {
  const r = view.result!;
  if (!r.winner) {
    return <p class="info">{t('Muren tog slut utan vinnare. Inga poäng delas ut.')}</p>;
  }
  const how = r.selfDrawn
    ? t('{name} vann på en själv-dragen bricka.', { name: name(r.winner) })
    : t('{name} vann på en bricka som {from} slängde.', { name: name(r.winner), from: name(r.from!) });
  return (
    <div class="info mj-resultat">
      <p>{how}</p>
      {r.winningHand && (
        <div class="mj-vinsthand" aria-label={t('Vinnarens hand')}>
          <Melds melds={r.winningHand.melds} flowers={[]} size="xs" />
          <span class="mj-kombination">
            {r.winningHand.hand.map((x) => (
              <Tile key={x.id} kind={x.kind} size="xs" />
            ))}
          </span>
        </div>
      )}
      <ul class="liten">
        {r.faan.map((f, i) => (
          <li key={i}>{t('{label}: +{n} faan', { label: faanLabel(f.key), n: f.faan })}</li>
        ))}
        {r.faan.length === 0 && <li>{t('Inga faan')}</li>}
      </ul>
      <p class="liten">{t('Handens värde: {n}', { n: r.value })}</p>
      <p class="liten">
        {view.players.map((p) => `${name(p.id)} ${r.payments[p.id] > 0 ? '+' : ''}${r.payments[p.id]} (${r.scores[p.id]})`).join(' · ')}
      </p>
    </div>
  );
}
