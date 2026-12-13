// Startar bordstjänsten med inställningar från miljövariabler.
//
//   KILLE_PORT        8787
//   KILLE_HOST        127.0.0.1
//   KILLE_PATH        /kille
//   KILLE_ORIGINS     https://thohig.github.io (kommaseparerad lista)
//   KILLE_MAX_BORD    200
//   KILLE_TOM_MIN     10   (minuter utan spelare innan ett bord stängs)
//   KILLE_STILLA_MIN  30   (minuter utan drag eller kommando från en människa innan ett bord stängs)
//   KILLE_MAX_TIMMAR  12
//   KILLE_DATA        ./data/bord (en fil per bord)
//   KILLE_PARKERADE   tillat: nya bord får ha parkerade spel (bara under utveckling; npm run bord sätter den)
import { DEFAULT_LIMITS, startServer } from './app';
import { FileStorage } from './fileStorage';

const env = process.env;
const num = (key: string, fallback: number) => {
  const v = Number(env[key]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

const log = (line: string) => console.log(`${new Date().toISOString()} ${line}`);
const storage = new FileStorage(env.KILLE_DATA || './data/bord', 500, (e) => log(`kunde inte spara: ${e instanceof Error ? e.message : String(e)}`));

const server = await startServer({
  port: num('KILLE_PORT', 8787),
  hostname: env.KILLE_HOST || '127.0.0.1',
  path: env.KILLE_PATH || '/kille',
  origins: (env.KILLE_ORIGINS || 'https://thohig.github.io').split(',').map((o) => o.trim()).filter(Boolean),
  maxTables: num('KILLE_MAX_BORD', 200),
  emptyMs: num('KILLE_TOM_MIN', 10) * 60_000,
  idleMs: num('KILLE_STILLA_MIN', 30) * 60_000,
  maxAgeMs: num('KILLE_MAX_TIMMAR', 12) * 3_600_000,
  limits: DEFAULT_LIMITS,
  storage,
  allowParked: env.KILLE_PARKERADE === 'tillat',
  log,
});

let stopping = false;
const stop = async () => {
  if (stopping) return;
  stopping = true;
  await server.close();
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
