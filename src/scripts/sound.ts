// small sounds for the island, made on the fly with the Web Audio API (no audio files).
// browsers only allow sound after the visitor has clicked or tapped, so nothing plays
// until then, and the "sound" toggle turns it all off (remembered per browser).

const KEY = "sodapines-sound";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let enabled = true;
try {
  enabled = localStorage.getItem(KEY) !== "off";
} catch {}

export function soundOn() {
  return enabled;
}

export function setSound(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {}
  if (on) unlock();
}

// call from a click or tap: starts the audio engine the first time
export function unlock() {
  if (!enabled) return;
  if (!ctx) {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Context) return;
    ctx = new Context();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
}

function ready() {
  return enabled && ctx && master && ctx.state === "running" ? ctx : null;
}

type Tone = { type?: OscillatorType; from: number; to?: number; dur: number; vol: number; delay?: number };

function tone({ type = "sine", from, to = from, dur, vol, delay = 0 }: Tone) {
  const audio = ready();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + dur);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain).connect(master!);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function hiss(freq: number, q: number, dur: number, vol: number, delay = 0) {
  const audio = ready();
  if (!audio || !noiseBuffer) return;
  const start = audio.currentTime + delay;
  const source = audio.createBufferSource();
  source.buffer = noiseBuffer;
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  source.connect(filter).connect(gain).connect(master!);
  source.start(start);
  source.stop(start + dur + 0.02);
}

// a little random pitch so repeats don't sound mechanical
const vary = (value: number, amount = 0.06) => value * (1 + (Math.random() * 2 - 1) * amount);

let lastTick = 0;

export const sfx = {
  // pointing at something: a soft little chirp that bends up
  tick() {
    const now = performance.now();
    if (now - lastTick < 60) return;
    lastTick = now;
    tone({ from: vary(1180, 0.04), to: vary(1760, 0.04), dur: 0.05, vol: 0.06 });
  },
  // picking a thing up: two bright notes going up a fifth ("pa-pon")
  pickup() {
    tone({ from: 880, to: 900, dur: 0.12, vol: 0.16 });
    tone({ from: 1320, to: 1335, dur: 0.22, vol: 0.13, delay: 0.075 });
    hiss(6200, 2, 0.08, 0.025, 0.075);
  },
  // grabbing a thing to lift it by hand
  grab() {
    tone({ from: vary(260), to: vary(420), dur: 0.09, vol: 0.14 });
  },
  // putting it back down: the same two notes going back down, over a soft bump
  setdown() {
    tone({ from: 1320, to: 1310, dur: 0.1, vol: 0.1 });
    tone({ from: 880, to: 870, dur: 0.18, vol: 0.12, delay: 0.07 });
    tone({ from: vary(190), to: vary(80), dur: 0.14, vol: 0.16, delay: 0.07 });
  },
  // landing after a drop; softer with each bounce
  land(strength: number) {
    const s = Math.min(1, Math.max(0.15, strength));
    tone({ from: vary(150), to: vary(55), dur: 0.16, vol: 0.32 * s });
    hiss(700, 1, 0.05, 0.08 * s);
  },
  // finding the secret track on the home page: four notes sparkling upward
  secret() {
    [880, 1109, 1319, 1760].forEach((note, i) => tone({ from: note, to: note * 1.01, dur: 0.18, vol: 0.1, delay: i * 0.07 }));
    hiss(7000, 3, 0.3, 0.02, 0.21);
  },
  // the mushroom
  boing() {
    tone({ from: vary(180), to: vary(520), dur: 0.12, vol: 0.18 });
    tone({ from: vary(520), to: vary(260), dur: 0.22, vol: 0.12, delay: 0.1 });
  },
};
