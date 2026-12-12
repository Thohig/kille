// Kontroll av husregler som kommer över nätverket. Reglerna är olika för
// varje spel, så kontrollen jämför med formen på spelets nuvarande regler:
// bara kända nycklar, samma sorts värde och rimliga storlekar.

const MAX_NUMBER = 1000;
const MAX_STRING = 40;
const MAX_ITEMS = 40;

const shortString = (v: unknown): v is string => typeof v === 'string' && v.length <= MAX_STRING;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function matches(template: unknown, value: unknown): boolean {
  if (typeof template === 'number') return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_NUMBER;
  if (typeof template === 'boolean') return typeof value === 'boolean';
  // Strängar och null byts mot varandra (t.ex. Narren: ett kort eller inget).
  if (typeof template === 'string' || template === null) return value === null || shortString(value);
  if (Array.isArray(template)) return Array.isArray(value) && value.length <= MAX_ITEMS && value.every(shortString);
  if (isPlainObject(template)) {
    if (!isPlainObject(value)) return false;
    const entries = Object.entries(value);
    return entries.length <= MAX_ITEMS && entries.every(([k, v]) => k.length <= MAX_STRING && shortString(v));
  }
  return false;
}

/**
 * Returnerar ändringarna om de har samma form som `current`, annars null.
 * Okända nycklar, fel typ, för stora tal och för långa strängar avvisas.
 */
export function sanitizeRules(current: unknown, input: unknown): Record<string, unknown> | null {
  if (!isPlainObject(current) || !isPlainObject(input)) return null;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(current, key) || !matches(current[key], value)) return null;
    out[key] = structuredClone(value);
  }
  return out;
}
