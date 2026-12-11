import { Card } from './Card';
import { go, showThemePicker } from './router';
import { hasSavedLocalGame } from './session';

export function Start() {
  const saved = hasSavedLocalGame();
  return (
    <div class="sida">
      <header class="start-hero">
        <div class="start-kort" aria-hidden="true">
          <Card kind="gok" size="md" />
          <Card kind="kille" size="md" />
          <Card kind="7" size="md" />
        </div>
        <h1>Kille</h1>
        <p class="dampad">Enkortskille, Gnav, Femkortskille och Krypkille – mot botar, på samma enhet eller med vänner.</p>
      </header>
      <nav class="knappar" aria-label="Spelläge">
        {saved && (
          <button class="btn btn-primar" onClick={() => go('spel')}>Fortsätt pågående parti</button>
        )}
        <button class={`btn ${saved ? 'btn-kontur' : 'btn-primar'}`} onClick={() => go('botar')}>Spela mot botar</button>
        <button class="btn btn-kontur" onClick={() => go('samma-enhet')}>Spela på samma enhet</button>
        <button class="btn btn-kontur" onClick={() => go('skapa-rum')}>Skapa rum</button>
        <button class="btn btn-kontur" onClick={() => go('ga-med')}>Gå med i rum</button>
        <button class="btn btn-diskret" onClick={() => go('kortleken')}>Korten förklarade</button>
        <button class="btn btn-diskret" onClick={() => (showThemePicker.value = true)}>Välj kortlek</button>
      </nav>
    </div>
  );
}
