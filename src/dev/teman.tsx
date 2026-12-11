// Bara i utveckling: hela leken i alla teman sida vid sida (/teman/).
import { render } from 'preact';
import { GNAV_KINDS, KINDS } from '../engine/cards';
import { PARKED_THEMES, THEMES } from '../themes';
import { Card } from '../ui/Card';
import { installThemes } from '../ui/themeStore';
import '../ui/styles.css';

installThemes();

function Teman() {
  return (
    <div style="padding:16px;display:flex;flex-direction:column;gap:24px">
      <h1>Alla kortlekar</h1>
      {THEMES.map((t) => (
        <section key={t.id}>
          <h2 style="margin-bottom:8px">{t.name}{PARKED_THEMES.includes(t.id) && ' (parkerad)'} <span class="dampad liten">{t.description}</span></h2>
          <div style="display:flex;flex-wrap:wrap;gap:8px">
            {[...KINDS].reverse().map((k) => (
              <Card key={k.key} kind={k.key} theme={t.id} size="md" />
            ))}
            {[...GNAV_KINDS].reverse().filter((k) => k.figure || k.key === '0').map((k) => (
              <Card key={`g-${k.key}`} kind={k.key} theme={t.id} size="md" />
            ))}
            <Card faceDown theme={t.id} size="md" />
          </div>
        </section>
      ))}
    </div>
  );
}

render(<Teman />, document.getElementById('app')!);
