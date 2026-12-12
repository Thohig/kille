import { signal } from '@preact/signals';

/**
 * Bordstjänstens adress, t.ex. wss://<server>/kille. Sätts vid bygget från
 * VITE_BORD_URL (en hemlighet i GitHub Actions). Utan den finns bara rum i fliken.
 */
export const BORD_URL: string | null = ((import.meta.env.VITE_BORD_URL as string | undefined) ?? '').trim() || null;

/** Hälsan ligger på samma adress som WebSocket, under /halsa. */
export function healthUrl(wsUrl: string): string {
  return `${wsUrl.replace(/^ws/, 'http').replace(/\/$/, '')}/halsa`;
}

/** 'ja': servern svarar och har plats för fler bord. */
export const serverState = signal<'okand' | 'kollar' | 'ja' | 'full' | 'nej'>(BORD_URL ? 'okand' : 'nej');
let checkedAt = 0;

/** Frågar servern om den svarar (högst var 30:e sekund, svar inom 3 s). */
export async function checkServer(): Promise<void> {
  if (!BORD_URL || serverState.value === 'kollar' || Date.now() - checkedAt < 30_000) return;
  serverState.value = 'kollar';
  try {
    const res = await fetch(healthUrl(BORD_URL), { signal: AbortSignal.timeout(3000), cache: 'no-store' });
    const h = (await res.json()) as { ok?: boolean; bord?: number; max?: number };
    serverState.value = !h.ok ? 'nej' : (h.bord ?? 0) >= (h.max ?? Infinity) ? 'full' : 'ja';
  } catch {
    serverState.value = 'nej';
  }
  checkedAt = Date.now();
}

export const tableTokenKey = (code: string) => `kille.bordtoken.${code}`;
