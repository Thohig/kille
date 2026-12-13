import { playerRange } from './texts';
import { pickableGames, type GameId } from '../games';
import { t } from '../i18n';
import { GAMES_PARKED } from './router';

/**
 * Val av spel, som en lista med radioknappar. Parkerade spel syns bara under utveckling (märkta
 * "parkerad"), och i lobbyn för ett sparat bord som redan har ett parkerat spel.
 */
export function GamePicker({ value, onChange }: { value: GameId; onChange?: (g: GameId) => void }) {
  const games = pickableGames(!GAMES_PARKED);
  const shown = games.some((g) => g.id === value) ? games : [...games, ...pickableGames(true).filter((g) => g.id === value)];
  return (
    <section class="kort-ruta" aria-label={t('Välj spel')}>
      <h3>{t('Spel')}</h3>
      <div class="lek-lista">
        {shown.map((g) => (
          <button
            key={g.id}
            class="lek-rad"
            aria-pressed={value === g.id}
            disabled={!onChange && value !== g.id}
            onClick={() => onChange?.(g.id)}
          >
            <span class="lek-text">
              <strong>{g.name}{g.parked && t(' (parkerad)')}</strong>
              <span class="dampad liten">{g.description} {playerRange(g)}.</span>
            </span>
            <span class="radio" aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
}
