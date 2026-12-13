import { isKind } from '../games/mahjong/tiles';
import { tileBackSvg, tileFaceSvg } from '../themes/tiles';
import { tileName, tileCorner } from './mahjongText';
import { activeTheme } from './themeStore';
import { t } from '../i18n';

export type TileSize = 'xs' | 'sm' | 'md' | 'lg';

const cache = new Map<string, string>();

function svgFor(kind: string | null, back: 'medeltid' | '1700'): string {
  const key = kind ? `${kind}|${tileCorner(kind)}` : `baksida|${back}`;
  let svg = cache.get(key);
  if (!svg) cache.set(key, (svg = kind ? tileFaceSvg(kind, tileCorner(kind)) : tileBackSvg(back)));
  return svg;
}

/**
 * En Mahjongbricka i gravyrstil. Utan sort (eller med en okänd sort från en värd man inte kan lita
 * på) visas baksidan. `side` vrider brickan för motspelarna till vänster och höger.
 */
export function Tile({ kind, size = 'md', side, class: cls = '', label }: { kind?: string | null; size?: TileSize; side?: boolean; class?: string; label?: string }) {
  const known = !!kind && isKind(kind);
  const back = activeTheme.value === 'gravyr-1700' ? '1700' : 'medeltid';
  return (
    <span
      class={`bricka bricka-${size} ${side ? 'bricka-sida' : ''} ${cls}`}
      role="img"
      aria-label={label ?? (known ? tileName(kind!) : t('Dold bricka'))}
      dangerouslySetInnerHTML={{ __html: svgFor(known ? kind! : null, back) }}
    />
  );
}
