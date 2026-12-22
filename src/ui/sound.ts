import { signal } from '@preact/signals';
import { load, save } from './storage';

// Ljudeffekter som syntetiseras med Web Audio – inga ljudfiler att ladda.

const KEY = 'kille.ljud';
export const soundOn = signal(load(KEY) !== 'av');

export function setSoundOn(on: boolean): void {
  soundOn.value = on;
  save(KEY, on ? 'pa' : 'av');
  if (on) play('swap');
}

export type SoundName = 'swap' | 'deck' | 'knock' | 'play' | 'trick' | 'deal' | 'reveal' | 'out' | 'win';

/** Ungefärlig längd i sekunder, för att spela flera ljud efter varandra. */
export const SOUND_LENGTH: Record<SoundName, number> = {
  swap: 0.34,
  deck: 0.26,
  knock: 0.26,
  play: 0.2,
  trick: 0.36,
  deal: 0.3,
  reveal: 0.5,
  out: 0.75,
  win: 1.1,
};

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    // Brus till "kortglid": 0,4 s vitt brus.
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.4), ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ctx;
}

// Webbläsare startar ljudet först efter en användarinteraktion.
if (typeof window !== 'undefined') {
  const wake = () => {
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  };
  addEventListener('pointerdown', wake, { passive: true });
  addEventListener('keydown', wake);
}

/** Ett kort som glider över bordet: filtrerat brus som sveper uppåt. */
function slide(c: AudioContext, at: number, gain = 0.35, up = true): void {
  const src = c.createBufferSource();
  src.buffer = noise;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(up ? 1400 : 3800, at);
  bp.frequency.exponentialRampToValueAtTime(up ? 3800 : 1400, at + 0.16);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
  src.connect(bp).connect(g).connect(c.destination);
  src.start(at);
  src.stop(at + 0.2);
}

/** En ton som glider, för utslagning. */
function tone(c: AudioContext, at: number, from: number, to: number, len: number, gain = 0.2): void {
  const o = c.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + len);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.02);
  g.gain.setValueAtTime(gain, at + len * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + len + 0.02);
}

/** Ett kort som läggs ner: kort, dovt klapp. */
function tap(c: AudioContext, at: number, freq = 180, gain = 0.4): void {
  const o = c.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(freq, at);
  o.frequency.exponentialRampToValueAtTime(freq * 0.5, at + 0.08);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.1);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + 0.12);
}

/** Så länge ljudet får vänta på att komma igång (ms). Senare ljud hör till något som redan har hänt. */
const WAKE_MS = 300;

/** Spelar ett ljud, ev. efter `delay` sekunder. */
export function play(name: SoundName, delay = 0): void {
  if (!soundOn.value) return;
  const c = audio();
  if (!c) return;
  if (c.state === 'running') return schedule(c, name, delay);
  // Före första trycket är ljudet låst och klockan står still. Schemaläggs ljuden då spelas alla
  // på en gång när den startar, så de släpps om det dröjer.
  const asked = Date.now();
  c.resume().then(
    () => {
      if (Date.now() - asked <= WAKE_MS) schedule(c, name, delay);
    },
    () => {},
  );
}

function schedule(c: AudioContext, name: SoundName, delay: number): void {
  if (!noise) return;
  const t = c.currentTime + 0.01 + delay;
  switch (name) {
    case 'swap':
      // Två kort byter plats: ett glider bort, ett kommer tillbaka.
      slide(c, t, 0.3, true);
      slide(c, t + 0.12, 0.3, false);
      tap(c, t + 0.26, 200, 0.25);
      break;
    case 'deck':
      // Ett kort dras ur leken.
      slide(c, t, 0.3, true);
      tap(c, t + 0.16, 220, 0.25);
      break;
    case 'knock':
      // Kortet vägrar, stoppar eller hugger.
      tap(c, t, 120, 0.5);
      tap(c, t + 0.13, 120, 0.5);
      break;
    case 'play':
      // Ett kort spelas ut i sticket.
      slide(c, t, 0.22, false);
      tap(c, t + 0.1, 240, 0.3);
      break;
    case 'trick':
      // Sticket samlas ihop: kort som skjuts samman.
      slide(c, t, 0.18, false);
      slide(c, t + 0.06, 0.18, false);
      slide(c, t + 0.12, 0.22, false);
      tap(c, t + 0.24, 160, 0.3);
      break;
    case 'reveal':
      // Korten vänds: snabba vändningar runt bordet och ett avslutande klapp.
      for (let i = 0; i < 4; i++) {
        slide(c, t + i * 0.08, 0.16, i % 2 === 0);
        tap(c, t + i * 0.08 + 0.05, 320 + i * 40, 0.12);
      }
      tap(c, t + 0.38, 200, 0.3);
      break;
    case 'out':
      // Någon åker ut: tre sjunkande toner.
      tone(c, t, 392, 370, 0.18);
      tone(c, t + 0.2, 330, 311, 0.18);
      tone(c, t + 0.4, 262, 196, 0.35);
      break;
    case 'win':
      // Någon vinner partiet: stigande treklang och en hållen slutton.
      tone(c, t, 523, 523, 0.14, 0.16);
      tone(c, t + 0.14, 659, 659, 0.14, 0.16);
      tone(c, t + 0.28, 784, 784, 0.14, 0.16);
      tone(c, t + 0.42, 1047, 1047, 0.6, 0.18);
      tone(c, t + 0.42, 784, 784, 0.6, 0.1);
      break;
    case 'deal':
      // Ny giv: några kort delas ut.
      for (let i = 0; i < 4; i++) slide(c, t + i * 0.07, 0.14, true);
      break;
  }
}
