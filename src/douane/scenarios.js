// « Scénario du live » : un seul par live, il change la façon de jouer. Sans 3D ni page, pour être testé.
// Le chat ne décide jamais du verdict : c'est toujours le douanier.
import { handle, isRude, norm, shuffled } from '../game.js';

/** title et thumb : proposés pour YouTube. Le premier est le jeu habituel. */
export const SCENARIOS = {
  none: { icon: '🛃', name: 'Aucun', title: 'Écris ta raison et passe la douane !', thumb: 'TU PASSES OU PAS ?' },
  juge: { icon: '🤫', name: 'Juge corrompu', title: 'Le juge a une règle secrète, devine-la !', thumb: 'QUELLE EST SA RÈGLE ?' },
};
const count = (text) => String(text).trim().split(/\s+/).length;
/** Ce qu'un scénario peut faire ; chacun ne change que ce dont il a besoin. */
class Scene {
  constructor(rand) {
    this.rand = rand;
    this.news = []; // résultats à montrer, lus par main.js
    this.scores = new Map();
  }
  tell(title, text, good, more) { this.news.push({ title, text, good, ...more }); }
  point(name) {
    this.scores.set(name, (this.scores.get(name) || 0) + 1);
  }
  get note() {
    const [name, n] = [...this.scores].sort((a, b) => b[1] - a[1])[0] || [];
    return name ? `🏆 ${name} : ${n}` : '';
  }
  /** true : ce message s'adresse au scénario, il ne crée pas de voiture. */
  hear() { return false; }
  tick() {}
  verdict(guest, normal) { return normal; }
  after() {}
}

const has = (re) => (s) => re.test(norm(s));
/** text : la règle ; guess : ce qui compte comme trouvé ; clue : indice donné plus tard. */
export const SECRETS = [
  { text: 'METTRE UN CHIFFRE', ok: (s) => /\d/.test(s), guess: /chiffre|nombre|numero/, clue: 'IL ADORE COMPTER' },
  { text: 'POSER UNE QUESTION', ok: (s) => s.includes('?'), guess: /question|interrogation/, clue: 'IL EST TRÈS CURIEUX' },
  { text: 'METTRE UN EMOJI', ok: (s) => /\p{Extended_Pictographic}/u.test(s), guess: /emoji|smiley/, clue: 'IL AIME LES PETITS DESSINS' },
  { text: 'ÉCRIRE MOINS DE 4 MOTS', ok: (s) => count(s) < 4, guess: /court|peu de mots|moins de/, clue: 'IL EST TOUJOURS PRESSÉ' },
  { text: 'ÉCRIRE PLUS DE 8 MOTS', ok: (s) => count(s) > 8, guess: /\blong|plus de|beaucoup de mots/, clue: 'IL AIME LES GRANDES HISTOIRES' },
  { text: 'PARLER D’UN ANIMAL', ok: has(/\b(animal|animaux|chats?|chiens?|lapins?|hamsters?|poissons?|cheval|chevaux|lions?|oiseaux?|perroquet|vaches?|moutons?|souris|tortues?|poules?)\b/), guess: /anima/, clue: 'IL A UNE FERME SECRÈTE' },
  { text: 'PARLER DE NOURRITURE', ok: has(/\b(mang\w*|pizzas?|kebabs?|pain|croissants?|gateaux?|bonbons?|chocolat|fromages?|crepes?|pates|burgers?|glaces?|fruits?|pommes?|repas|restaurant|raclette)\b/), guess: /nourriture|manger|repas|aliment/, clue: 'IL A TOUJOURS FAIM' },
  { text: 'TOUT ÉCRIRE EN MAJUSCULES', ok: (s) => /\p{L}{2}/u.test(s) && s === s.toUpperCase(), guess: /majuscule/, clue: 'IL ENTEND TRÈS MAL' },
  { text: 'DIRE MERCI', ok: has(/\bmerci/), guess: /merci/, clue: 'IL VEUT QU’ON LE REMERCIE' },
  { text: 'OFFRIR UN CADEAU AU JUGE', ok: has(/\b(cadeaux?|argent|euros?|billets?|offre|offrir|donne)\b/), guess: /cadeau|argent|pot de vin|offrir|payer/, clue: 'SES POCHES SONT VIDES' },
];
class Juge extends Scene {
  constructor(rand) {
    super(rand);
    this.bag = shuffled(SECRETS, rand);
    this.change();
  }
  change() { Object.assign(this, { secret: this.bag(), tries: 0, judged: 0, age: 0 }); }
  hear(name, text) {
    const idea = /^\W*regle\b(.*)/s.exec(norm(text))?.[1];
    if (idea === undefined) return false;
    if (!idea.trim() || count(idea) > 8) return true; // réciter toutes les règles d'un coup ne compte pas
    this.tries++;
    if (this.secret.guess.test(idea)) {
      const shown = handle(name);
      this.point(shown);
      this.tell(`${shown} A TROUVÉ !`, `La règle : ${this.secret.text.toLowerCase()}`, true);
      this.change();
    }
    return true;
  }
  tick(dt) { if (this.judged) this.age += dt; }
  verdict(guest, normal) {
    return this.secret.ok(guest.raw) ? 'accept' : normal === 'jail' ? 'jail' : 'refuse';
  }
  after(guest) { if (!guest.level) this.judged++; }
  view() {
    const clue = this.judged >= 5 || this.age > 120;
    return { rule: 'SA RÈGLE EST SECRÈTE : REGARDE QUI PASSE', command: 'ÉCRIS RÈGLE + TON IDÉE', note: clue ? `INDICE : ${this.secret.clue}` : this.tries ? `${this.tries} IDÉE${this.tries > 1 ? 'S' : ''} RATÉE${this.tries > 1 ? 'S' : ''}` : this.note };
  }
}

const SCENES = { juge: Juge };
export function createScene(id, rand = Math.random) {
  if (!SCENES[id]) return null;
  return Object.assign(new SCENES[id](rand), { id, icon: SCENARIOS[id].icon, title: SCENARIOS[id].name.toUpperCase() });
}
/** Insulte, Super Chat ou frontière ouverte : le jeu habituel décide, quel que soit le scénario. */
export const outside = (guest, mode) => mode === 'open' || guest.level > 0 || isRude(guest.raw);
