import { LocalGame } from './LocalGame';
import { useEffect, useState } from 'preact/hooks';
import { t } from '../i18n';
import { Deck } from './Deck';
import { route, showThemePicker } from './router';
import { Setup } from './Setup';
import { Start } from './Start';
import { ThemePicker } from './ThemePicker';

// Rumsdelen (med Trystero) laddas först när den behövs.
type RoomModule = typeof import('./Room');
let roomModule: RoomModule | null = null;

function Rooms({ render }: { render: (m: RoomModule) => preact.ComponentChildren }) {
  const [mod, setMod] = useState(roomModule);
  useEffect(() => {
    if (!mod) void import('./Room').then((m) => setMod((roomModule = m)));
  }, []);
  return mod ? <>{render(mod)}</> : <div class="sida"><p class="dampad">{t('Laddar…')}</p></div>;
}

// Bord på servern laddas för sig, utan Trystero.
type TableModule = typeof import('./Bord');
let tableModule: TableModule | null = null;

function Tables({ render }: { render: (m: TableModule) => preact.ComponentChildren }) {
  const [mod, setMod] = useState(tableModule);
  useEffect(() => {
    if (!mod) void import('./Bord').then((m) => setMod((tableModule = m)));
  }, []);
  return mod ? <>{render(mod)}</> : <div class="sida"><p class="dampad">{t('Laddar…')}</p></div>;
}

// Patienserna laddas för sig.
type PatienceModule = typeof import('./Patiens');
let patienceModule: PatienceModule | null = null;

function Patience({ render }: { render: (m: PatienceModule) => preact.ComponentChildren }) {
  const [mod, setMod] = useState(patienceModule);
  useEffect(() => {
    if (!mod) void import('./Patiens').then((m) => setMod((patienceModule = m)));
  }, []);
  return mod ? <>{render(mod)}</> : <div class="sida"><p class="dampad">{t('Laddar…')}</p></div>;
}

export function App() {
  const r = route.value;
  let screen;
  switch (r.name) {
    case 'botar':
    case 'samma-enhet':
      screen = <Setup mode={r.name} key={r.name} />;
      break;
    case 'spel':
      screen = <LocalGame />;
      break;
    case 'skapa-rum':
      screen = <Rooms render={(m) => <m.CreateRoom />} />;
      break;
    case 'ga-med':
      screen = <Rooms render={(m) => <m.JoinRoom />} />;
      break;
    case 'kortleken':
      screen = <Deck />;
      break;
    case 'harpan':
    case 'spindelharpan':
    case 'pyramiden':
      screen = <Patience key={r.name} render={(m) => <m.Patiens variant={r.name} />} />;
      break;
    case 'rum':
      screen = <Rooms key={r.code} render={(m) => <m.RoomScreen code={r.code} />} />;
      break;
    case 'bord':
      screen = <Tables key={r.code} render={(m) => <m.TableScreen code={r.code} />} />;
      break;
    default:
      screen = <Start />;
  }
  return (
    <>
      <div aria-hidden={showThemePicker.value || undefined}>{screen}</div>
      {showThemePicker.value && <ThemePicker onClose={() => (showThemePicker.value = false)} />}
    </>
  );
}
