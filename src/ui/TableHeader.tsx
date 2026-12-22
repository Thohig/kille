import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import type { Around } from './Around';
import type { Extras } from './Extras';
import { isMobile } from './mobil';
import { RulesToggle, setRulesOpen } from './RulesPanel';
import { setSoundOn, soundOn } from './sound';
import { SoundToggle } from './SoundToggle';

interface Props extends Pick<Around, 'title' | 'onLeaveTable'> {
  heading: string;
  extras: Extras;
  onLeave: () => void;
  onTheme: () => void;
}

/** Spelbordens topprad: ikoner på dator, en meny på mobil. */
export function TableHeader({ heading, onLeave, onTheme, ...menu }: Props) {
  return (
    <div class="topprad">
      <button class="btn btn-ikon" onClick={onLeave} aria-label={t('Lämna partiet')}>←</button>
      <h2 class="liten dampad" style="font-family:var(--font-text);font-size:0.9rem">{heading}</h2>
      {isMobile.value ? (
        <TableMenu onTheme={onTheme} {...menu} />
      ) : (
        <>
          <SoundToggle />
          <RulesToggle />
          <button class="btn btn-ikon" onClick={onTheme} aria-label={t('Välj kortlek')}>⚙︎</button>
        </>
      )}
    </div>
  );
}

/** Ljud, regler, kortlek och vilka som är botar. Stängs med Escape, tryck utanför och när fokus lämnar den. */
function TableMenu({ title, extras, onTheme, onLeaveTable }: Omit<Props, 'heading' | 'onLeave'>) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const bots = (extras.seats ?? []).filter((s) => s.kind === 'bot').map((s) => s.name);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  /** Stänger menyn först, så att det som öppnas kan lämna tillbaka fokus till menyknappen. */
  const choose = (action: () => void) => () => {
    close();
    action();
  };

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector('button')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);

  const onFocusOut = (e: FocusEvent) => {
    const to = e.relatedTarget as Node | null;
    if (to && !panel.current?.contains(to) && to !== button.current) setOpen(false);
  };

  return (
    <div class="meny" onFocusOut={onFocusOut}>
      <button
        ref={button}
        class="btn btn-ikon"
        onClick={() => setOpen(!open)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? 'bordsmeny' : undefined}
        aria-label={t('Meny')}
      >
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <path d="M4 6 H20 M4 12 H20 M4 18 H20" />
        </svg>
      </button>
      {open && (
        <>
          {/* Fångar trycket utanför, så att det inte samtidigt spelar ett kort. */}
          <div class="meny-bakgrund" onClick={close} aria-hidden="true" />
          <div ref={panel} id="bordsmeny" class="meny-ruta" role="dialog" aria-label={t('Meny')}>
            <button class="meny-val" aria-pressed={soundOn.value} onClick={() => setSoundOn(!soundOn.value)}>
              <span>{t('Ljud')}</span>
              <span class="dampad" aria-hidden="true">{soundOn.value ? t('På') : t('Av')}</span>
            </button>
            <button class="meny-val" onClick={choose(() => setRulesOpen(true))}>{t('Visa reglerna')}</button>
            <button class="meny-val" onClick={choose(onTheme)}>{t('Välj kortlek')}</button>
            {onLeaveTable && <button class="meny-val" onClick={choose(onLeaveTable)}>{t('Lämna bordet')}</button>}
            {(title || bots.length > 0) && (
              <div class="meny-info liten dampad">
                {title && <p>{title}</p>}
                {bots.length > 0 && <p>{t('Botar: {names}', { names: bots.join(', ') })}</p>}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
