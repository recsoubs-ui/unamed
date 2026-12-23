// Bruitages synthétisés (fréquences mesurées sur la vidéo), extrait musical, voix enregistrée du riche,
// voix du navigateur pour les visiteurs.
import { VOICE } from './lines.js';

let ctx = null;
let clip = null;
let speed = 1;
let voices = [];

const loadVoices = () => (voices = (window.speechSynthesis?.getVoices() || []).filter((v) => v.lang.toLowerCase().startsWith('fr')));
loadVoices();
window.speechSynthesis?.addEventListener?.('voiceschanged', loadVoices);

/** À appeler dans un clic : les navigateurs mobiles bloquent le son sinon. */
export async function unlock(rate = 1) {
  speed = rate;
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume();
  try {
    window.speechSynthesis?.speak(new SpeechSynthesisUtterance(' '));
  } catch { /* pas de synthèse vocale : le jeu reste lisible */ }
  // Sans enregistrements (page de démo), inutile de demander les 78 fichiers
  const ids = Object.keys(VOICE);
  loadTake(ids[0], 1).then((ok) => ok && ids.forEach((id, i) => [1, 2].forEach((take) => (i || take > 1) && loadTake(id, take))));
  try {
    const res = await fetch('audio/allo-doudou.mp3');
    if (res.ok) clip = await ctx.decodeAudioData(await res.arrayBuffer());
  } catch { /* fichier absent : dance() joue le rythme de secours */ }
}

const takes = {}; // id -> AudioBuffer[]
async function loadTake(id, take) {
  try {
    const res = await fetch(`voice/${id}-${take}.mp3`);
    if (!res.ok) return false;
    (takes[id] ||= []).push(await ctx.decodeAudioData(await res.arrayBuffer()));
    return true;
  } catch { /* extrait absent : say() passe à la voix du navigateur */ }
}
/** Réplique enregistrée du riche, une des deux prises au hasard. */
export function say(id) {
  const buf = takes[id]?.[Math.floor(Math.random() * takes[id].length)];
  if (!buf) return speak(VOICE[id], { pitch: 0.8 });
  return new Promise((resolve) => {
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    g.gain.value = 1.25;
    src.buffer = buf;
    src.connect(g).connect(ctx.destination);
    src.start();
    setTimeout(resolve, (buf.duration * 1000) / speed);
  });
}

function tone(type, from, to, dur, vol, at = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.linearRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur);
}
function noise(freq, dur, vol, at = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  pop: () => tone('sine', 700, 1400, 0.12, 0.12),
  tok: () => noise(800, 0.06, 0.6),
  buzz: () => tone('square', 160, 120, 0.65, 0.14),
  ding: () => {
    noise(700, 0.07, 0.6);
    tone('sine', 880, 880, 0.12, 0.2);
    tone('sine', 1320, 1320, 0.45, 0.2, 0.1);
  },
  // Roulette des gains : le tic monte à chaque cran
  tick: (k) => tone('square', 420 + k * 900, 420 + k * 900, 0.05, 0.07),
  boom: () => {
    tone('sine', 150, 38, 0.5, 0.7);
    noise(400, 0.25, 0.7);
  },
  // Fanfare de plus en plus longue et riche selon le gain (0 à 6)
  fanfare: (tier) => {
    const scale = [523, 659, 784, 1047, 1319, 1568, 2093, 2637, 3136];
    const n = Math.min(scale.length, 3 + tier);
    for (let i = 0; i < n; i++) {
      tone('triangle', scale[i], scale[i], 0.35, 0.16, i * 0.075);
      tone('square', scale[i] / 2, scale[i] / 2, 0.16, 0.04, i * 0.075);
    }
    if (tier >= 3) for (const f of [523, 659, 784, 1047]) tone('triangle', f, f, 0.5 + tier * 0.2, 0.1, n * 0.075);
    if (tier >= 5) for (let i = 0; i < 24; i++) tone('sine', scale[4 + (i % 5)], scale[4 + (i % 5)], 0.12, 0.07, 1.1 + i * 0.08);
  },
  whoosh: () => {
    tone('sawtooth', 120, 900, 0.45, 0.05);
    noise(1800, 0.45, 0.4);
  },
  siren: () => {
    for (let i = 0; i < 8; i++) tone('square', i % 2 ? 660 : 880, i % 2 ? 660 : 880, 0.36, 0.05, i * 0.36);
  },
  // Caisse enregistreuse + pluie de pièces
  cash: () => {
    noise(2500, 0.05, 0.8);
    noise(5000, 0.12, 0.5, 0.09);
    for (const f of [2093, 2637, 3136]) tone('triangle', f, f, 0.7, 0.12, 0.12);
    for (let i = 0; i < 9; i++) {
      const f = 3200 + Math.random() * 2600;
      tone('sine', f, f, 0.12, 0.07, 0.3 + i * 0.07 + Math.random() * 0.04);
    }
  },
};

/** Joue la musique « allô doudou » ; renvoie la durée de la danse en secondes. */
export function dance() {
  if (ctx && clip) {
    const src = ctx.createBufferSource();
    src.buffer = clip;
    const g = ctx.createGain();
    g.gain.value = 0.9;
    src.connect(g).connect(ctx.destination);
    const dur = Math.min(clip.duration, 15);
    src.start(0, 0, dur);
    return dur;
  }
  const notes = [392, 392, 440, 392, 523, 494, 392, 440];
  notes.forEach((f, i) => {
    tone('triangle', f, f, 0.22, 0.18, i * 0.24);
    tone('sine', i % 2 ? 90 : 130, 45, 0.16, 0.5, i * 0.24);
  });
  return 1.95;
}

/** Voix au hasard pour chaque visiteur. */
export const guestVoice = () => ({ voice: voices[Math.floor(Math.random() * voices.length)], pitch: 1 + Math.random() * 0.6, rate: 1.05 + Math.random() * 0.15 });

let current = null; // garde une référence : Chrome perd sinon l'événement onend
/** Lit un texte ; la promesse se résout toujours, même sans voix ou si le navigateur reste muet. */
export function speak(text, { voice, pitch = 1, rate = 1 } = {}) {
  const spoken = text.replace(/\*+/g, 'bip').replace(/\p{Extended_Pictographic}/gu, '').trim();
  const estimate = 500 + spoken.length * 65;
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    if (!synth || !spoken) return setTimeout(resolve, estimate / speed);
    const u = (current = new SpeechSynthesisUtterance(spoken));
    u.lang = 'fr-FR';
    if (voice) u.voice = voice;
    u.pitch = pitch;
    u.rate = rate;
    const started = Date.now();
    const guard = setTimeout(() => { synth.cancel(); finish(); }, (2500 + spoken.length * 130) / speed);
    let done = false;
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(guard);
      // Voix absente ou en erreur : laisse quand même le temps de lire
      setTimeout(resolve, Date.now() - started < 80 ? estimate / speed : 0);
    }
    u.onend = u.onerror = finish;
    synth.speak(u);
  });
}
