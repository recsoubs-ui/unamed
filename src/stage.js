// Partagé par les jeux : petits outils d'affichage (textes, titres, secousses, taille de la scène).
import { resizeFx, calm } from './fx.js';

export const $ = (id) => document.getElementById(id);
export const SPEED = Number(new URLSearchParams(location.search).get('speed')) || 1; // accélération pour les tests
export const sleep = (s) => new Promise((r) => setTimeout(r, (s * 1000) / SPEED));
export const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export function setText(el, v) {
  if (el.textContent !== String(v)) el.textContent = v;
}
export function bump(id, v) {
  const el = $(id);
  if (el.textContent === String(v)) return;
  el.textContent = v;
  el.animate([{ scale: 1.5 }, { scale: 1 }], 260);
}
export function flash(strength = 0.8) {
  if (!calm) $('flash').animate([{ opacity: strength }, { opacity: 0 }], 450);
}
export function slam(el, from = 2.4) {
  el.animate([{ scale: from, opacity: 0.2 }, { scale: 0.9, opacity: 1, offset: 0.6 }, { scale: 1 }], { duration: 320, easing: 'ease-in' });
}
/** Grand titre coloré, lettres en vague : « SIX SEVEN ! », « CONGELÉ ! »… */
export function shout(text, cls = '') {
  const el = $('shout');
  el.hidden = !text;
  el.className = cls;
  el.replaceChildren(...[...text].map((l, i) => {
    const s = document.createElement('span');
    s.textContent = l === ' ' ? '\u00a0' : l;
    s.style.setProperty('--i', i);
    return s;
  }));
  if (text) slam(el);
}
export const DANCES = { doudou: ['ALLÔ DOUDOU !', 'pinky'], sixseven: ['SIX SEVEN !', 'lime'], huss: ['HUSS HUSS HUSS !', 'husky'], tchiki: ['TCHIKI BRR !', 'hot'] };
/** Bandeau d'événement qui traverse l'écran. */
export function banner(title, cls) {
  const el = $('event');
  el.className = cls;
  el.textContent = title;
  el.hidden = false;
  el.animate([{ translate: '-110% 0' }, { translate: '4% 0', offset: 0.7 }, { translate: '0 0' }], { duration: 420, easing: 'ease-out' });
}
export const hideBanner = () => ($('event').hidden = true);
/** Fait évoluer une valeur image par image pendant `s` secondes ; k va de 0 à 1. */
export function during(s, step) {
  return new Promise((done) => {
    let at = 0;
    let last = performance.now();
    const tick = (now) => {
      at += Math.min(0.1, (Math.max(0, now - last) / 1000) * SPEED);
      last = now;
      const k = Math.min(1, at / s);
      step(k);
      if (k < 1) requestAnimationFrame(tick);
      else done();
    };
    tick(last);
  });
}

/** Adapte la 3D à l'écran. Renvoie la fonction à appeler à chaque image pour surveiller la fluidité. */
export function fitStage(world) {
  let maxRatio = 2; // netteté de la 3D, baissée si l'appareil ne suit pas
  const layout = () => {
    const r = $('stage').getBoundingClientRect();
    if (!r.width || !r.height) return;
    world.resize(r.width, r.height, maxRatio);
    resizeFx(r.width, r.height);
  };
  new ResizeObserver(layout).observe($('stage'));
  layout();
  /** Sous 40 images/s pendant une seconde et demie, la 3D passe au cran de netteté inférieur. */
  const slow = { time: 0, frames: 0 };
  return (seconds) => {
    if (seconds > 0.4) return; // onglet en arrière-plan, pas une lenteur
    slow.time += seconds;
    slow.frames++;
    if (slow.time < 1.5) return;
    if (slow.frames / slow.time < 40 && maxRatio > 1) {
      maxRatio = Math.max(1, Math.min(maxRatio, window.devicePixelRatio || 1) - 0.35);
      layout();
    }
    slow.time = slow.frames = 0;
  };
}
