// Ce que le chat peut faire en plus d'envoyer une voiture : voter, donner le mot secret, rester sur le live.
// Sans 3D ni son : tout est testé dans tests/chat.test.js.
import { norm } from '../game.js';

const YES = /^(o+u+i+|ouai+s*|wi+|ui+|yes+|yep|ye|ok|👍|✅)(?![a-z])/u;
const NO = /^(no+n+|nn+|na+n+|no+|nope|👎|❌)(?![a-z])/u;
/** « OUIII il passe » -> true, « non !! » -> false, une vraie raison -> null. */
export function yesNo(text) {
  const t = norm(text).trim().replace(/^[\s"«!.-]+/, '');
  if (t.split(/\s+/).length > 6) return null; // une phrase entière est une raison, pas un vote
  return YES.test(t) ? true : NO.test(t) ? false : null;
}

const bare = (w) => norm(w).replace(/[^a-z0-9]/g, '');
/** Message sans le mot secret s'il le contient, sinon null. Le mot peut compter plusieurs mots. */
export function secretOf(text, word) {
  const want = String(word || '').split(/\s+/).map(bare).filter(Boolean);
  if (want.join('').length < 3) return null; // trop court : tout le monde le dirait par hasard
  const words = String(text || '').trim().split(/\s+/);
  const heard = words.map(bare);
  const at = heard.findIndex((_, i) => want.every((w, k) => heard[i + k] === w));
  if (at < 0) return null;
  // Donné plusieurs fois, il ne doit apparaître nulle part à l'écran
  const rest = [...words.slice(0, at), ...words.slice(at + want.length)].join(' ');
  return secretOf(rest, word) ?? rest;
}
/** Nombre donné seul dans un message (« 8 », « 8 moutons ! »), sinon null. */
export function numberOf(text) {
  const m = norm(text).trim().match(/^(?:il y en a |y'?en a |c'est )?(\d{1,2})(?: moutons?)?[\s!.?]*$/);
  return m ? Number(m[1]) : null;
}

/** Un vote : une voix par pseudo, la dernière compte. */
export class Vote {
  constructor() {
    this.ballots = new Map();
  }
  add(name, yes) {
    this.ballots.set(name, yes);
  }
  get count() {
    return this.ballots.size;
  }
  get yes() {
    return [...this.ballots.values()].filter(Boolean).length;
  }
  get no() {
    return this.count - this.yes;
  }
  /** « accept », « refuse », ou null en cas d'égalité ou sans vote. */
  get result() {
    return this.yes > this.no ? 'accept' : this.no > this.yes ? 'refuse' : null;
  }
}

const GAP = 10 * 60; // silence maximal compté comme du temps passé sur le live
const GRACE = 3 * 60; // temps qui continue de monter après le dernier message
const MOST = 4000; // pseudos gardés en mémoire
/** Temps passé sur le live, déduit des messages : YouTube ne dit pas qui regarde. Les heures sont en secondes. */
export class Presence {
  constructor() {
    this.people = new Map(); // pseudo -> { time, last, count, fake }
  }
  seen(name, now, fake = false) {
    const p = this.people.get(name) || { time: 0, last: now, count: 0, fake };
    p.time += Math.min(GAP, Math.max(0, now - p.last));
    p.last = now;
    p.count++;
    p.fake &&= fake;
    this.people.set(name, p);
    if (this.people.size > MOST) this.people = new Map(this._sorted(now).slice(0, MOST / 2));
  }
  timeOf(name, now) {
    const p = this.people.get(name);
    return p ? p.time + Math.min(GRACE, Math.max(0, now - p.last)) : 0;
  }
  _sorted(now) {
    return [...this.people].sort(([a, p], [b, q]) => this.timeOf(b, now) - this.timeOf(a, now) || q.count - p.count);
  }
  top(n, now) {
    return this._sorted(now).slice(0, n).map(([name]) => ({ name, time: this.timeOf(name, now) }));
  }
  rank(name, now) {
    return this._sorted(now).findIndex(([n]) => n === name) + 1;
  }
  /** Nombre de personnes qui ont écrit depuis `since` secondes. */
  active(now, since = 180) {
    return [...this.people.values()].filter((p) => now - p.last < since).length;
  }
  /** Les faux spectateurs de la démo quittent le classement quand un vrai live commence. */
  dropFakes() {
    for (const [name, p] of this.people) if (p.fake) this.people.delete(name);
  }
  save(now) {
    return this._sorted(now).filter(([, p]) => !p.fake).slice(0, 300).map(([name, p]) => [name, Math.round(p.time), Math.round(p.last), p.count]);
  }
  load(rows) {
    for (const [name, time, last, count] of rows) this.people.set(name, { time, last, count, fake: false });
  }
}
/** Grade de fidélité : de plus en plus de chances de passer. */
export const badge = (time) => (time >= 3600 ? '👑' : time >= 1800 ? '🔥' : time >= 600 ? '⭐' : '');
export const bonus = (time) => (time >= 3600 ? 0.3 : time >= 1800 ? 0.2 : time >= 600 ? 0.1 : 0);
export const stay = (time) => (time >= 3600 ? `${Math.floor(time / 3600)} h ${String(Math.floor((time % 3600) / 60)).padStart(2, '0')}` : `${Math.max(1, Math.floor(time / 60))} min`);
