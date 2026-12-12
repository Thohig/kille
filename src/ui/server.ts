import { signal } from '@preact/signals';
import { parseListing, serviceUrl, type Listing } from '../net/ws';

/**
 * Bordstjänstens adress, t.ex. wss://<server>/kille. Sätts vid bygget från
 * VITE_BORD_URL (en hemlighet i GitHub Actions). Utan den finns bara rum i fliken.
 */
export const BORD_URL: string | null = ((import.meta.env.VITE_BORD_URL as string | undefined) ?? '').trim() || null;

/** Hälsan ligger på samma adress som WebSocket, under /halsa. */
export function healthUrl(wsUrl: string): string {
  return serviceUrl(wsUrl, '/halsa');
}

/** Öppna bord och pågående partier från servern, eller null om den inte svarar. */
export async function fetchListing(signal?: AbortSignal): Promise<Listing | null> {
  if (!BORD_URL) return null;
  try {
    const res = await fetch(serviceUrl(BORD_URL, '/lista'), { signal: signal ?? AbortSignal.timeout(3000) });
    return res.ok ? parseListing(await res.json()) : null;
  } catch {
    return null;
  }
}

/** 'ja': servern svarar och har plats för fler bord. */
export const serverState = signal<'okand' | 'kollar' | 'ja' | 'full' | 'nej'>(BORD_URL ? 'okand' : 'nej');
let checkedAt = 0;
let checking: Promise<void> | null = null;

/** Frågar servern om den svarar (högst var 30:e sekund, svar inom 3 s). Väntar på en pågående fråga. */
export function checkServer(): Promise<void> {
  if (checking) return checking;
  if (!BORD_URL || Date.now() - checkedAt < 30_000) return Promise.resolve();
  serverState.value = 'kollar';
  checking = (async () => {
    try {
      const res = await fetch(healthUrl(BORD_URL), { signal: AbortSignal.timeout(3000), cache: 'no-store' });
      const h = (await res.json()) as { ok?: boolean; bord?: number; max?: number };
      serverState.value = !h.ok ? 'nej' : (h.bord ?? 0) >= (h.max ?? Infinity) ? 'full' : 'ja';
    } catch {
      serverState.value = 'nej';
    }
    checkedAt = Date.now();
    checking = null;
  })();
  return checking;
}

export const tableTokenKey = (code: string) => `kille.bordtoken.${code}`;
/**
 * Satt (i sessionStorage) när man går till ett öppet bord från startsidan. Där ger tjänsten
 * namnet, så sidan frågar inte efter något.
 */
export const openTableKey = (code: string) => `kille.oppet.${code}`;
