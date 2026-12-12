/** Tecken i rums- och bordskoder, utan sådana som är lätta att blanda ihop. */
export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Byte under den här gränsen fördelas jämnt över tecknen (256 är inte delbart med 31). */
const FAIR = 256 - (256 % CODE_CHARS.length);

/**
 * Rums- eller bordskod: 6 tecken som standard. Privata bord på servern får 8, eftersom de inte
 * står i någon lista och koden är det enda som skyddar dem.
 */
export function newRoomCode(length = 6): string {
  let code = '';
  while (code.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < FAIR && code.length < length) code += CODE_CHARS[b % CODE_CHARS.length];
    }
  }
  return code;
}
