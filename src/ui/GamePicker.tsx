import { playerRange } from './texts';
import { GAMES, type GameId } from '../games';
import { t } from '../i18n';

/** Val av spel, som en lista med radioknappar. */
export function GamePicker({ value, onChange }: { value: GameId; onChange?: (g: GameId) => void }) {
  return (
    <section class="kort-ruta" aria-label={t('Välj spel')}>
      <h3>{t('Spel')}</h3>
      <div class="lek-lista">
        {GAMES.map((g) => (
          <button
            key={g.id}
            class="lek-rad"
            aria-pressed={value === g.id}
            disabled={!onChange && value !== g.id}
            onClick={() => onChange?.(g.id)}
          >
            <span class="lek-text">
              <strong>{g.name}</strong>
              <span class="dampad liten">{g.description} {playerRange(g)}.</span>
            </span>
            <span class="radio" aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
}
