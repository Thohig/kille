import { useEffect, useState } from 'preact/hooks';
import type { BaseView } from '../games';
import { t } from '../i18n';
import { SPECTATOR } from '../net/host';
import type { Extras } from './Extras';
import { GameTable } from './GameTable';
import { go, redirect, showThemePicker } from './router';
import { endLocalGame, localSession, resumeLocalGame, type LocalSession } from './session';
import { turnText } from './texts';

export function LocalGame() {
  const [session] = useState<LocalSession | null>(() => resumeLocalGame());
  useEffect(() => {
    if (!session) return redirect('');
    // Lämnar man bordet med webbläsarens Bakåt ska klockan inte spela vidare. Partiet är sparat. Ett
    // färdigt parti läses inte in igen, så det får vara kvar med sitt resultat.
    return () => {
      if (localSession.value === session && session.host.phase() !== 'gameOver') endLocalGame();
    };
  }, [session]);
  if (!session) return null;
  return <LocalTable session={session} />;
}

type RoundView = BaseView & { roundNumber?: number };

function LocalTable({ session }: { session: LocalSession }) {
  const { host, clients, humans } = session;
  // Läs alla signaler så att komponenten uppdateras när värden skickar nytt.
  const views = new Map(humans.map((id) => [id, clients.get(id)!.view.value as BaseView | null]));
  const first = clients.get(humans[0])!;
  const extrasFor = (id: string): Extras => {
    const c = clients.get(id) ?? first;
    return { clock: c.clock.value, seats: c.lobby.value?.seats ?? null, lastAuto: c.lastAuto.value };
  };
  void first.seq.value;
  const [revealed, setRevealed] = useState<string | null>(null);
  const controls = { nextRound: () => host.nextRound(), restart: () => host.restart() };
  const leave = () => {
    endLocalGame(host.phase() === 'gameOver');
    go('');
  };
  const onTheme = () => (showThemePicker.value = true);

  const spectator = host.viewFor<RoundView>(SPECTATOR);
  const phase = spectator?.phase;
  useEffect(() => {
    if (phase !== 'playing') setRevealed(null);
  }, [phase, spectator?.roundNumber]);

  if (!spectator) return null;
  const game = host.game;

  // Mot botar: en människa, inget att dölja.
  if (humans.length === 1) {
    const id = humans[0];
    const view = views.get(id);
    if (!view) return null;
    return <GameTable game={game} view={view} onAct={(a) => clients.get(id)!.act(a)} host={controls} extras={extrasFor(id)} onLeave={leave} onTheme={onTheme} />;
  }

  // Pass-and-play.
  const current = spectator.currentPlayer;
  if (phase === 'playing') {
    if (revealed) {
      const view = views.get(revealed);
      if (view) {
        const stillMyTurn = view.currentPlayer === revealed;
        return (
          <GameTable
            game={game}
            view={view}
            onAct={(a) => clients.get(revealed)!.act(a)}
            extras={extrasFor(revealed)}
            onLeave={leave}
            onTheme={onTheme}
            waitingFor={turnText}
            footer={
              !stillMyTurn && (
                <button class="btn btn-primar btn-bred tona-in" onClick={() => setRevealed(null)}>
                  {t('Klar – dölj mina kort')}
                </button>
              )
            }
          />
        );
      }
    }
    if (current && humans.includes(current)) {
      const name = host.seats.find((s) => s.id === current)?.name ?? '';
      return (
        <div class="sida">
          <div class="overlamning tona-in">
            <p class="dampad">{spectator.roundNumber ? t('Runda {n}', { n: spectator.roundNumber }) : ''}</p>
            <h2>{t('Lämna över till {name}', { name })}</h2>
            <p class="dampad">{t('Se till att ingen annan tittar.')}</p>
            <button class="btn btn-primar btn-bred" onClick={() => setRevealed(current)}>
              {t('Jag är {name} – visa mina kort', { name })}
            </button>
          </div>
          <button class="btn btn-kontur" onClick={leave}>{t('Pausa och gå till start')}</button>
        </div>
      );
    }
  }

  // Botens tur eller visning: allmän vy utan dolda kort.
  return <GameTable game={game} view={spectator} host={controls} extras={extrasFor(humans[0])} onLeave={leave} onTheme={onTheme} />;
}
