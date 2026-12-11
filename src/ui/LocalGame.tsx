import { useEffect, useState } from 'preact/hooks';
import { SPECTATOR } from '../net/host';
import { go, showThemePicker } from './router';
import { endLocalGame, resumeLocalGame, type LocalSession } from './session';
import { Table } from './Table';

export function LocalGame() {
  const [session] = useState<LocalSession | null>(() => resumeLocalGame());
  useEffect(() => {
    if (!session) go('');
  }, [session]);
  if (!session) return null;
  return <LocalTable session={session} />;
}

function LocalTable({ session }: { session: LocalSession }) {
  const { host, clients, humans } = session;
  // Läs alla vyer så att komponenten uppdateras när värden skickar nytt.
  const views = new Map(humans.map((id) => [id, clients.get(id)!.view.value]));
  const [revealed, setRevealed] = useState<string | null>(null);
  const bots = new Set(host.seats.filter((s) => s.kind === 'bot').map((s) => s.id));
  const controls = { nextRound: () => host.nextRound(), restart: () => host.restart() };
  const leave = () => {
    const over = host.state?.phase === 'gameOver';
    endLocalGame(over);
    go('');
  };
  const onTheme = () => (showThemePicker.value = true);

  const spectator = host.viewFor(SPECTATOR);
  const phase = spectator?.phase;
  useEffect(() => {
    if (phase !== 'playing') setRevealed(null);
  }, [phase, spectator?.roundNumber]);

  if (!spectator) return null;

  // Mot botar: en människa, inget att dölja.
  if (humans.length === 1) {
    const id = humans[0];
    const view = views.get(id);
    if (!view) return null;
    return <Table view={view} onAct={(a) => clients.get(id)!.act(a)} host={controls} bots={bots} onLeave={leave} onTheme={onTheme} />;
  }

  // Pass-and-play.
  const current = spectator.currentPlayer;
  if (phase === 'playing') {
    if (revealed) {
      const view = views.get(revealed);
      if (view) {
        const stillMyTurn = view.currentPlayer === revealed;
        return (
          <Table
            view={view}
            onAct={(a) => clients.get(revealed)!.act(a)}
            bots={bots}
            onLeave={leave}
            onTheme={onTheme}
            waitingFor={(n) => `${n}s tur`}
            footer={
              !stillMyTurn && (
                <button class="btn btn-primar btn-bred tona-in" onClick={() => setRevealed(null)}>
                  Klar – dölj mitt kort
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
            <p class="dampad">Runda {spectator.roundNumber}</p>
            <h2>Lämna över till {name}</h2>
            <p class="dampad">Se till att ingen annan tittar.</p>
            <button class="btn btn-primar btn-bred" onClick={() => setRevealed(current)}>
              Jag är {name} – visa mitt kort
            </button>
          </div>
          <button class="btn btn-kontur" onClick={leave}>Pausa och gå till start</button>
        </div>
      );
    }
  }

  // Botens tur eller visning: allmän vy utan dolda kort.
  return <Table view={spectator} host={controls} bots={bots} onLeave={leave} onTheme={onTheme} />;
}
