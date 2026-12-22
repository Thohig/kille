import type { ComponentChildren } from 'preact';
import { t } from '../i18n';

/** Det skärmen runt bordet (rum, bord, samma enhet) vill visa, utöver själva partiet. */
export interface Around {
  /** Bordets namn. */
  title?: string;
  /** Besked om anslutning, värdskap eller åskådarplats. */
  banner?: ComponentChildren;
  /** Knappar som hör till läget, t.ex. "Klar – dölj mina kort". */
  footer?: ComponentChildren;
  /** Lämna bordet för gott (bara vid bord på servern). */
  onLeaveTable?: () => void;
}

/** Datorvyn: allt i en följd under bordet. På mobil delas det upp på meny, mitten och zonen. */
export function AroundBelow({ title, banner, footer, onLeaveTable }: Around) {
  return (
    <>
      {title && <p class="dampad liten">{title}</p>}
      {banner}
      {footer}
      {onLeaveTable && (
        <button class="btn btn-diskret" onClick={onLeaveTable}>{t('Lämna bordet')}</button>
      )}
    </>
  );
}
