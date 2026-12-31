// Mini-jeux du chat, sans 3D ni son. Un vrai message = une voix ; personne n'est inventé.
import { handle, isHuss, isTchiki, norm } from './game.js';

/** Chacun une voix, qu'il peut changer. */
class Ballot {
  constructor(sides) {
    this.sides = sides;
    this.votes = new Map(); // pseudo -> camp
  }
  count(side) {
    return [...this.votes.values()].filter((v) => v === side).length;
  }
  get winner() {
    const [a, b] = this.sides.map((s) => this.count(s));
    return a === b ? null : this.sides[a > b ? 0 : 1];
  }
  voters(side) {
    return [...this.votes].filter(([, v]) => !side || v === side).map(([name]) => name);
  }
}

/** HUSS contre TCHIKI : le camp le plus nombreux est payé. */
export class Duel extends Ballot {
  time = 45;
  constructor() {
    super(['huss', 'tchiki']);
  }
  /** Renvoie true si le message appartient au mini-jeu : il ne rejoint pas la file. */
  take(name, text) {
    const side = isTchiki(text) ? 'tchiki' : isHuss(text) ? 'huss' : null;
    if (side) this.votes.set(handle(name), side);
    return !!side;
  }
}

/** Le chat décide pour un visiteur : OUI ou NON. Celui qui demande ne vote pas. */
export class Vote extends Ballot {
  time = 25;
  constructor(guest) {
    super(['accept', 'refuse']);
    this.guest = guest;
  }
  take(name, text) {
    const words = norm(text).replace(/[^a-z]+/g, ' ').trim();
    const side = /^((o+u+i+|ouais?|yes|ok|accepte)( |$))+$/.test(words) ? 'accept' : /^((n+o+n+|nan|no|refuse|dehors)( |$))+$/.test(words) ? 'refuse' : null;
    if (side && handle(name) !== this.guest.name) this.votes.set(handle(name), side);
    return !!side;
  }
}

/** Le code du coffre, de 1 à 50 : chaque essai resserre l'intervalle. */
export class Code {
  time = 90;
  constructor(rand = Math.random) {
    this.secret = 1 + Math.floor(rand() * 50);
    this.low = 1;
    this.high = 50;
    this.last = null;
    this.found = null; // pseudo du gagnant
  }
  take(name, text) {
    const n = Number(/^\D{0,3}(\d{1,2})\D{0,3}$/.exec(String(text).trim())?.[1]);
    if (!(n >= 1 && n <= 50)) return false;
    if (this.found) return true;
    this.last = { name: handle(name), n, hint: n < this.secret ? 'PLUS GRAND' : 'PLUS PETIT' };
    if (n === this.secret) this.found = handle(name);
    else if (n < this.secret) this.low = Math.max(this.low, n + 1);
    else this.high = Math.min(this.high, n - 1);
    return true;
  }
}
