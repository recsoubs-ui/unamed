// Vrais bruitages et répliques enregistrées ; versions synthétisées en secours.

// Réglé par chaque jeu avec configure() : ses répliques, ses comédiens, ses bruitages en plus
let VOICE = {}; // id -> texte
let CASTS = [];
let EXTRA = [];
let root = ''; // chemin vers la racine du site
let clips = (id) => [`voice/${id}-1.mp3`, `voice/${id}-2.mp3`];
const WOMAN = 0; // numéro de la voix de femme dans le modèle du serveur
export function configure(o) {
  VOICE = o.voice;
  CASTS = o.casts;
  EXTRA = o.sounds || [];
  root = o.root || '';
  clips = o.clips || clips;
}

let ctx = null;
let speed = 1;
let voices = [];

const loadVoices = () => (voices = (window.speechSynthesis?.getVoices() || []).filter((v) => v.lang.toLowerCase().startsWith('fr')));
loadVoices();
window.speechSynthesis?.addEventListener?.('voiceschanged', loadVoices);

const session = (type) => { try { navigator.audioSession.type = type; } catch { /* autre navigateur */ } };

let out = null; // sortie commune, avec limiteur : voix et bruitages ensemble ne grésillent plus
function open() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const limit = ctx.createDynamicsCompressor();
  Object.entries({ threshold: -6, knee: 0, ratio: 20, attack: 0.002, release: 0.12 }).forEach(([k, v]) => (limit[k].value = v));
  out = limit;
  const trim = ctx.createGain();
  trim.gain.value = 0.68; // annule le gain que le navigateur ajoute après le limiteur
  limit.connect(trim).connect(ctx.destination);
}
/** À appeler dans un clic : les navigateurs mobiles bloquent le son sinon. */
export async function unlock(rate = 1) {
  speed = rate;
  // iPhone : le son du jeu sort même quand le bouton silencieux est activé
  if (!mic) session('playback');
  open();
  ctx.resume();
  try {
    window.speechSynthesis?.speak(new SpeechSynthesisUtterance(' '));
  } catch { /* pas de synthèse vocale : le jeu reste lisible */ }
  // Sans enregistrements (page d'essai), inutile de demander tous les fichiers
  const lines = Object.keys(VOICE).flatMap((id) => clips(id).map((url) => [id, url]));
  if (!(await keep(...lines.shift()))) return;
  for (const id of [...REAL, ...EXTRA]) loadTo(sounds, id.replace(/-\d$/, ''), `sfx/${id}.mp3`); // « huss-2 » : deuxième version de « huss »
  for (const line of lines) keep(...line);
  for (const cast of CASTS) for (const r of [...cast.happy, ...cast.sad]) keep(r.id, `voice/${r.id}-1.mp3`);
}
/** Après un appel ou un passage dans une autre application, l'iPhone laisse le son en pause. */
export const resume = () => ctx?.state !== 'running' && ctx?.resume();

const REAL = ['doudou', 'sixseven', 'huss', 'tchiki', 'doudou-2', 'sixseven-2', 'huss-2', 'tchiki-2', 'dance', 'shrink', 'ice', 'rocket', 'spin', 'cash', 'cheer', 'crowd', 'aww', 'buzz', 'ding', 'steps', 'stamp', 'siren', 'fanfare', 'boom', 'whoosh'];
const takes = {}; // id -> ArrayBuffer[] : répliques enregistrées, décodées seulement au moment de les dire (mémoire du téléphone)
const sounds = {}; // id -> AudioBuffer[] : bruitages enregistrés
async function keep(id, url) {
  try {
    const res = await fetch(root + url);
    if (!res.ok) return false;
    const mp3 = await res.arrayBuffer();
    (takes[id] ||= []).push(mp3);
    return true;
  } catch {
    return false;
  }
}
/** Dit une réplique enregistrée ; la promesse donne sa durée en secondes. */
const playTake = async (mp3, options) => playBuffer(await ctx.decodeAudioData(mp3.slice(0)), options);
async function loadTo(store, id, url) {
  try {
    const res = await fetch(root + url);
    if (!res.ok) return false;
    // Décodé d'abord : la liste ne doit jamais être visible vide
    const buf = await ctx.decodeAudioData(await res.arrayBuffer());
    (store[id] ||= []).push(buf);
    return true;
  } catch {
    return false; // extrait absent : son synthétisé ou voix du téléphone
  }
}
/** Joue un extrait ; renvoie sa durée en secondes. */
function playBuffer(buf, { vol = 1, rate = 1, at = 0, max = 0 } = {}) {
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  const t = ctx.currentTime + at;
  const dur = max ? Math.min(max, buf.duration / rate) : buf.duration / rate;
  src.buffer = buf;
  src.playbackRate.value = rate;
  g.gain.value = vol;
  if (max) {
    g.gain.setValueAtTime(vol, t + dur - 0.4);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
  }
  src.connect(g).connect(out);
  src.start(t);
  if (max) src.stop(t + dur);
  return dur;
}
/** Bruitage enregistré ; false s'il n'est pas chargé (on le synthétise alors). */
function real(id, options) {
  if (!ctx || !sounds[id]) return false;
  playBuffer(sounds[id][0], options);
  return true;
}
const wait = (s) => new Promise((resolve) => setTimeout(resolve, (s * 1000) / speed));
/** L'enregistrement est chargé (sinon c'est la voix du navigateur qui parlerait). */
export const loaded = (id) => !!takes[id]?.length;
const takeOf = (id) => takes[id]?.[Math.floor(Math.random() * takes[id].length)];
// --- Musique de fond ---
let tune = null; // réglage de volume de la musique, une fois chargée
let tuneSrc = null;
let tempo = 1;
let tuneVol = 0;
const hush = []; // voix et danses en cours : la musique baisse le temps qu'elles passent
const level = () => tuneVol * Math.min(1, ...hush.map((h) => h.level));
const settle = () => tune?.gain.setTargetAtTime(level(), ctx.currentTime, 0.12);
/** Joue un morceau sans fin ; loop = [début, fin] du passage qui se répète, en secondes. */
export async function music(url, loop) {
  try {
    const res = await fetch(root + url);
    if (!res.ok) return;
    const src = ctx.createBufferSource();
    src.buffer = await ctx.decodeAudioData(await res.arrayBuffer());
    Object.assign(src, { loop: true, loopStart: loop[0], loopEnd: loop[1] });
    tune = ctx.createGain();
    tune.gain.value = 0;
    // Aigus adoucis : ils couvraient les voix et les tampons
    const soft = ctx.createBiquadFilter();
    Object.assign(soft, { type: 'highshelf' });
    soft.frequency.value = 3000;
    soft.gain.value = -9;
    src.connect(soft).connect(tune).connect(out);
    src.playbackRate.value = tempo;
    tuneSrc = src;
    src.start();
    settle();
  } catch { /* pas de musique : le jeu continue */ }
}
/** Volume de la musique, de 0 à 1. */
export function musicVolume(v) {
  tuneVol = v * 0.42; // à fond, elle reste sous les voix
  settle();
}
/** Vitesse de la musique : 1 = normale. */
export function musicTempo(v) {
  tempo = v;
  if (tuneSrc) tuneSrc.playbackRate.value = v;
}
/** Baisse la musique tant que la promesse n'est pas finie. */
function under(promise, level = 0.35) {
  const h = { level };
  hush.push(h);
  settle();
  const back = () => {
    hush.splice(hush.indexOf(h), 1);
    settle();
  };
  promise.then(back, back);
  return promise;
}
/** Presque plus de musique pendant `s` secondes : le blanc avant le verdict. */
export const suspense = (s) => under(wait(s), 0.08);
export const musicState = () => ({ playing: !!tune, level: level(), full: tuneVol });

/** Réplique enregistrée du personnage principal, une des prises au hasard ; options : rate. */
export const say = (id, options) => under(sayNow(id, options));
async function sayNow(id, options) {
  const mp3 = takeOf(id);
  return mp3 ? wait(await playTake(mp3, { vol: 1.15, ...options })) : speak(VOICE[id], { pitch: 0.8 });
}

// --- Micro du streamer ---
let mic = null;
// iPhone (seul Safari a audioSession) : l'annulation d'écho y met le téléphone en « mode appel »,
// et le son d'un appel n'est pas repris dans le partage d'écran : les spectateurs n'entendraient rien.
const SAFARI = 'audioSession' in navigator;
/**
 * Ouvre le micro (dans un clic) et le mêle au son du jeu. level reçoit la force de la voix ;
 * ended : le téléphone a coupé le micro ; mute : le micro est ouvert mais muet ; howl : larsen arrêté.
 */
export async function micOn({ level: onLevel, ended, mute, howl }) {
  open();
  ctx.resume();
  // iPhone : écouter et parler en même temps demande ce mode, sinon le jeu devient muet
  session('play-and-record');
  const clean = !SAFARI;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: clean, noiseSuppression: clean, autoGainControl: clean } });
  } catch (e) {
    if (!mic) session('playback');
    throw e;
  }
  mic?.stop();
  // L'ouverture du micro met souvent le son de la page en pause sur iPhone
  ctx.resume();
  const src = ctx.createMediaStreamSource(stream);
  const ear = ctx.createAnalyser();
  const gate = ctx.createGain(); // fermé quand personne ne parle : pas de bruit de fond
  const limit = ctx.createDynamicsCompressor();
  ear.fftSize = 1024;
  ear.smoothingTimeConstant = 0.2;
  gate.gain.value = 0;
  src.connect(ear);
  src.connect(gate).connect(limit).connect(out);
  const wave = new Float32Array(ear.fftSize);
  const bins = new Uint8Array(ear.frequencyBinCount);
  const h = { level: 0.4 }; // la musique baisse pendant que le streamer parle
  let gain = clean ? 1.2 : 2.6; // micro brut de l'iPhone : plus faible
  let quiet = 99;
  let floor = 0.003; // bruit de fond de la pièce
  let silent = 0;
  let same = 0; // durée d'une note pure qui ne bouge pas : un larsen
  let note = 0;
  let cut = 0;
  const timer = setInterval(() => {
    ear.getFloatTimeDomainData(wave);
    const force = Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
    silent = force === 0 ? silent + 1 : 0;
    if (silent === 80) mute(); // 4 s sans le moindre son : une autre application tient le micro
    floor = Math.min(0.01, floor + (force - floor) * (force < floor ? 0.3 : 0.005));
    ear.getByteFrequencyData(bins);
    const top = bins.indexOf(Math.max(...bins));
    const loud = bins.filter((v) => v > bins[top] - 60).length; // une voix remplit bien plus de fréquences
    same = force > 0.08 && loud < 10 && top * ctx.sampleRate / ear.fftSize > 800 && Math.abs(top - note) < 2 ? same + 1 : 0;
    note = top;
    if (same === 10) {
      gain = Math.max(0.3, gain / 2);
      cut = 30;
      howl();
    }
    cut--;
    quiet = cut < 0 && force > Math.max(0.006, floor * 2.2) ? 0 : quiet + 1;
    const talking = cut < 0 && quiet < 14; // 0,7 s de silence avant de refermer
    if (talking !== hush.includes(h)) {
      if (talking) hush.push(h);
      else hush.splice(hush.indexOf(h), 1);
      gate.gain.setTargetAtTime(talking ? gain : 0, ctx.currentTime, talking || cut >= 0 ? 0.01 : 0.1);
      settle();
    }
    onLevel(Math.min(1, force * 8));
  }, 50);
  const mine = (mic = { stream, stop() {
    clearInterval(timer);
    if (hush.includes(h)) hush.splice(hush.indexOf(h), 1);
    settle();
    src.disconnect();
    gate.disconnect();
    limit.disconnect();
    stream.getTracks().forEach((t) => t.stop());
  } });
  stream.getAudioTracks()[0].addEventListener('ended', () => {
    if (mic !== mine) return;
    micOff();
    ended();
  });
}
export function micOff() {
  mic?.stop();
  mic = null;
  session('playback');
}
/** Micro ouvert et vraiment à l'écoute (l'iPhone le suspend quand on change d'application). */
export const micAlive = () => { const t = mic?.stream.getAudioTracks()[0]; return !!t && t.readyState === 'live' && !t.muted; };
export const micState = () => ({ on: !!mic, talking: hush.some((h) => h.level === 0.4) });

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
  o.connect(g).connect(out);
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
  src.connect(f).connect(g).connect(out);
  src.start(t);
}

const synth = {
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

/** Vrai bruitage s'il est chargé, sinon version synthétisée. */
export const sfx = {
  ...synth,
  play: (id, options) => real(id, options),
  stamp: () => real('stamp', { vol: 1.2 }) || synth.tok(),
  steps: () => real('steps', { vol: 0.55 }),
  buzz: () => real('buzz', { vol: 0.5 }) || synth.buzz(),
  aww: () => real('aww', { vol: 0.7, at: 0.5 }),
  ding: () => real('ding', { vol: 0.9 }) || synth.ding(),
  boom: () => real('boom') || synth.boom(),
  whoosh: () => real('whoosh') || synth.whoosh(),
  siren: () => real('siren', { vol: 0.6 }) || synth.siren(),
  cash: () => real('cash', { vol: 0.9 }) || synth.cash(),
  // Plus le gain est gros, plus le public s'emballe
  fanfare: (tier) => {
    if (!sounds.fanfare) return synth.fanfare(tier);
    if (tier >= 2) real('fanfare', { vol: 0.6 });
    if (tier >= 5) real('crowd', { vol: 0.75, at: 0.15 });
    else real('cheer', { vol: 0.35 + tier * 0.1, at: 0.1 });
  },
  shrink: () => real('shrink') || tone('sine', 1400, 180, 0.9, 0.25),
  ice: () => real('ice', { vol: 1.1 }) || [2093, 2637, 3136, 3951].forEach((f, i) => tone('triangle', f, f, 0.5, 0.12, i * 0.09)),
  rocket: () => real('rocket') || noise(300, 2.4, 1.2),
  spin: () => real('spin') || tone('sawtooth', 300, 900, 1.5, 0.08),
};

/** Joue le son d'une danse (« doudou », « sixseven » ou « dance ») ; renvoie sa durée en secondes. */
export function dance(id = 'dance') {
  if (ctx && sounds[id]) {
    const list = sounds[id];
    const dur = playBuffer(list[Math.floor(Math.random() * list.length)], { max: 7 });
    under(wait(dur), 0); // la danse a sa propre musique
    return dur;
  }
  const notes = [392, 392, 440, 392, 523, 494, 392, 440];
  notes.forEach((f, i) => {
    tone('triangle', f, f, 0.22, 0.18, i * 0.24);
    tone('sine', i % 2 ? 90 : 130, 45, 0.16, 0.5, i * 0.24);
  });
  return 1.95;
}

// --- Voix des spectateurs ---
/** Timbre au hasard pour chaque visiteur : une troupe (femme ou homme) et une hauteur de voix. */
export function guestVoice(woman) {
  const cast = CASTS.filter((c) => c.woman === woman);
  return { cast: cast[Math.floor(Math.random() * cast.length)], rate: 0.97 + Math.random() * 0.08, pitch: 1 + Math.random() * 0.2 };
}
let natural = false;
export const useNatural = (on) => (natural = on);
/** Prépare à l'avance la lecture d'un message, pour qu'elle démarre sans attente. */
export async function prepare(text, { cast }) {
  if (!ctx || !natural) return null;
  try {
    const res = await fetch(`${root}api/voice?${new URLSearchParams({ text, voice: cast.woman ? WOMAN : 1 - WOMAN })}`);
    return res.status === 200 ? await ctx.decodeAudioData(await res.arrayBuffer()) : null;
  } catch {
    return null;
  }
}
/** Le visiteur lit son message : voix naturelle, ou voix du téléphone si elle n'arrive pas à temps. */
export const guestSpeak = (...args) => under(guestSpeakNow(...args));
async function guestSpeakNow(text, voice, prepared) {
  const buf = await Promise.race([prepared, wait(6)]);
  return buf ? wait(playBuffer(buf, { rate: voice.rate, vol: 0.95 })) : speak(text, { pitch: voice.pitch, rate: 1.1 });
}
/** Cri de joie ou de déception enregistré ; renvoie ce qui est dit, ou null sans enregistrement. */
export function reaction({ cast }, happy) {
  const list = cast[happy ? 'happy' : 'sad'];
  const r = list[Math.floor(Math.random() * list.length)];
  const mp3 = takeOf(r.id);
  return mp3 ? { text: r.text, end: playTake(mp3).then(wait) } : null;
}

let current = null; // garde une référence : Chrome perd sinon l'événement onend
/** Lit un texte ; la promesse se résout toujours, même sans voix ou si le navigateur reste muet. */
export function speak(text, { pitch = 1, rate = 1 } = {}) {
  const spoken = text.replace(/\*+/g, 'bip').replace(/\p{Extended_Pictographic}/gu, '').trim();
  const estimate = 500 + spoken.length * 65;
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    if (!synth || !spoken) return setTimeout(resolve, estimate / speed);
    const u = (current = new SpeechSynthesisUtterance(spoken));
    u.lang = 'fr-FR';
    if (voices.length) u.voice = voices.find((v) => /premium|enhanced|améliorée/i.test(v.name)) || voices.find((v) => v.default) || voices[0];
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
