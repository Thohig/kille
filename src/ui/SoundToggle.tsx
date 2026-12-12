import { t } from '../i18n';
import { setSoundOn, soundOn } from './sound';

/** Knapp i spelets topprad som slår av och på ljudeffekterna. */
export function SoundToggle() {
  const on = soundOn.value;
  return (
    <button
      class="btn btn-ikon ljud-knapp"
      onClick={() => setSoundOn(!on)}
      aria-pressed={on}
      aria-label={on ? t('Stäng av ljudet') : t('Slå på ljudet')}
      title={on ? t('Stäng av ljudet') : t('Slå på ljudet')}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 9 H8 L13 5 V19 L8 15 H4 Z" />
        {on ? <path d="M16.5 8.5 Q19 12 16.5 15.5 M19 6 Q23 12 19 18" /> : <path d="M17 9 L22 15 M22 9 L17 15" />}
      </svg>
    </button>
  );
}
