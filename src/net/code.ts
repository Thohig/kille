/** Tecken i rums- och bordskoder, utan sådana som är lätta att blanda ihop. */
export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Rums- eller bordskod: 6 tecken. */
export function newRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}
