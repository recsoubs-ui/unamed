// Voix naturelle des spectateurs : file d'attente courte et mémoire des dernières phrases.
import fs from 'node:fs';
import path from 'node:path';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const home = path.join(here, '..', 'voix');
// Voix la plus humaine, sur le Mac seulement : 350 Mo de mémoire, trop pour le serveur gratuit
const NATURAL = path.join(home, 'sherpa-onnx-supertonic-3-tts-int8-2026-05-11');
const natural = fs.existsSync(path.join(NATURAL, 'voice.bin'));
const dir = natural ? NATURAL : path.join(home, 'vits-piper-fr_FR-upmc-medium');
const MAX_WAITING = 3;
const KEEP = 30;
const cache = new Map(); // « voix|texte » -> Promise<Buffer | null>
const waiting = new Map(); // id -> resolve
let child = null;
let crashes = 0;
let nextId = 0;

export const hasVoice = () => (natural || fs.existsSync(path.join(dir, 'ok2'))) && crashes < 5;
/** Le processus de la voix n'empêche pas le programme de s'arrêter quand il ne fabrique rien. */
const hold = (on) => { const m = on ? 'ref' : 'unref'; child?.[m](); child?.channel?.[m](); };
/** Numéro du timbre : 0 à 4 femmes, 5 à 9 hommes ; `who` garde toujours le même. */
export const timbre = (voice, who) => (natural ? voice * 5 + [...who].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 99991, 7) % 5 : voice);

function speaker() {
  if (child) return child;
  child = fork(path.join(here, 'speaker.mjs'), [dir]);
  const mine = child;
  child.on('message', ({ id, audio }) => {
    if (audio) crashes = 0; // seuls les plantages à la suite coupent la voix
    waiting.get(id)?.(audio && Buffer.from(audio, 'base64'));
    waiting.delete(id);
    if (!waiting.size) hold(false);
  });
  child.on('error', (e) => console.error('[voix]', e.message));
  child.on('exit', (code) => {
    if (child !== mine) return;
    child = null;
    if (code !== 0) crashes++;
    for (const resolve of waiting.values()) resolve(null);
    waiting.clear();
  });
  return child;
}
/** Charge la voix dès qu'un live est suivi : le premier message n'attend pas. */
export const warmUp = () => { if (hasVoice() && !child) { speaker(); hold(false); } };

const SHORT = { stp: "s'il te plaît", svp: "s'il vous plaît", slt: 'salut', bjr: 'bonjour', bsr: 'bonsoir', cc: 'coucou', bcp: 'beaucoup', pk: 'pourquoi', pq: 'pourquoi', pcq: 'parce que', mdr: 'mort de rire', ptdr: 'mort de rire', lol: 'lol', jsp: 'je sais pas', jpp: "j'en peux plus", tkt: "t'inquiète", tlm: 'tout le monde', mtn: 'maintenant', ajd: "aujourd'hui", dsl: 'désolé', msg: 'message', jv: 'je vais', jveux: 'je veux', chui: 'je suis', bg: 'beau gosse', frr: 'frère', qd: 'quand', tt: 'tout', ns: 'nous', vs: 'vous' };
/** Écrit un message de chat comme on le dirait à voix haute. */
export function readable(text) {
  return String(text)
    .replace(/https?:\/\/\S+/g, ' lien ')
    .replace(/\*+/g, ' bip ')
    // Emojis et autres alphabets : la voix française plante dessus
    .normalize('NFKC')
    .replace(/[^\p{Script=Latin}0-9\s.,;:!?'’"()€$%+=/&-]/gu, ' ')
    .replace(/(\p{L})\1{2,}/gu, '$1$1')
    .replace(/([!?.])\1+/g, '$1')
    .replace(/\p{L}+/gu, (w) => (Object.hasOwn(SHORT, w.toLowerCase()) ? SHORT[w.toLowerCase()] : w))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

/** Son WAV d'un message, ou null si la voix n'est pas disponible. voice : 0 femme, 1 homme ; who : qui parle. */
export function voiceOf(text, voice, who = text) {
  const said = readable(text);
  // La voix est française : les autres alphabets sont lus par le téléphone
  if (!/\p{Script=Latin}|\d/u.test(said) || !hasVoice()) return null;
  const sid = timbre(voice, who);
  const key = `${sid}|${said}`;
  if (cache.has(key)) return cache.get(key);
  if (waiting.size >= MAX_WAITING) return null;
  const id = ++nextId;
  const job = new Promise((resolve) => {
    waiting.set(id, resolve);
    speaker().send({ id, text: said, voice: sid });
    hold(true);
  });
  cache.set(key, job);
  job.then((audio) => audio || cache.delete(key));
  if (cache.size > KEEP) cache.delete(cache.keys().next().value);
  return job;
}
