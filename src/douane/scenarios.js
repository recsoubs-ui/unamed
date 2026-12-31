// « Scénario du live » : un seul par live, il change la façon de jouer. Sans 3D ni page, pour être testé.
// Tout vient de vrais messages : sans vote, un scénario attend ou rend la main au douanier, il n'invente rien.
import { handle, isRude, norm, shuffled } from '../game.js';

/** title et thumb : proposés pour YouTube. Le premier est le jeu habituel. */
export const SCENARIOS = {
  none: { icon: '🛃', name: 'Aucun', title: 'Écris ta raison et passe la douane !', thumb: 'TU PASSES OU PAS ?' },
  evasion: { icon: '🔓', name: 'Évasion', title: 'Le chat libère ou bloque les prisonniers !', thumb: 'LIBÈRE OU BLOQUE ?' },
  greve: { icon: '✊', name: 'Grève du douanier', title: 'Le douanier fait grève, le chat choisit son remplaçant !', thumb: 'QUI LE REMPLACE ?' },
  proces: { icon: '⚖️', name: 'Procès', title: 'Coupable ou innocent ? Le chat est le jury !', thumb: 'COUPABLE OU INNOCENT ?' },
  contrebande: { icon: '📦', name: 'Contrebande', title: 'Une voiture sur trois cache un objet, trouve laquelle !', thumb: 'QUI CACHE L’OBJET ?' },
  juge: { icon: '🤫', name: 'Juge corrompu', title: 'Le juge a une règle secrète, devine-la !', thumb: 'QUELLE EST SA RÈGLE ?' },
};
/** Scénarios où la règle affichée du live (être poli, un emoji…) compte encore. */
export const USES_RULE = ['none', 'evasion', 'greve'];

const who = (name) => norm(name).replace(/^@/, '').trim();
const count = (text) => String(text).trim().split(/\s+/).length;
const any = (list, rand) => list[Math.floor(rand() * list.length)];
/** Vote reconnu dans un message court ; null s'il n'y en a pas, ou s'il dit une chose et son contraire. */
function choice(text, options) {
  if (count(text) > 3) return null;
  const hits = options.filter((o) => o.re.test(norm(text)));
  return hits.length === 1 ? hits[0].id : null;
}
const digits = (labels) => labels.map((label, i) => ({ id: String(i + 1), label, re: new RegExp(`^\\W*${i + 1}\\W*$`) }));

/** Vote du chat : une voix par personne, la dernière compte. */
export class Poll {
  constructor(options, seconds) {
    Object.assign(this, { options, left: seconds, votes: new Map(), extra: false });
  }
  add(name, id) {
    if (!this.votes.size && this.left <= 0) this.left = 10; // premier vote après l'heure : les autres ont encore 10 s
    this.votes.set(who(name), id);
  }
  count(id) { return [...this.votes.values()].filter((v) => v === id).length; }
  get best() {
    const [a, b] = this.options.map((o) => [o.id, this.count(o.id)]).sort((x, y) => y[1] - x[1]);
    return a[1] > b[1] ? a[0] : null;
  }
  /** undefined : le vote continue ; null : égalité, ou personne au bout de `patience` secondes de plus ; sinon le choix gagnant. */
  tick(dt, patience = Infinity) {
    this.left -= dt;
    if (this.left > 0) return undefined;
    if (!this.votes.size) return this.left > -patience ? undefined : null;
    if (this.best || this.extra) return this.best;
    this.extra = true;
    this.left = 15;
    return undefined;
  }
  view() {
    return { bars: this.options.map((o) => ({ label: o.label, n: this.count(o.id) })), left: this.left > 0 ? Math.ceil(this.left) : null, late: this.left <= 0 && !this.votes.size };
  }
}

/** Ce qu'un scénario peut faire ; chacun ne change que ce dont il a besoin. */
class Scene {
  constructor(rand) {
    this.rand = rand;
    this.poll = null;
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
  /** true : ce message est un vote, il ne crée pas de voiture. */
  hear() { return false; }
  tick() {}
  /** true : aucune voiture n'avance pour l'instant. */
  blocked() { return false; }
  /** true : cette voiture attend un vote avant le verdict. */
  open() { return false; }
  verdict(guest, normal) { return normal; }
  after() {}
}

const FREE = [
  { id: 'free', label: 'LIBÈRE', re: /\b(liber\w*|libre)\b(?! pas)/ },
  { id: 'block', label: 'BLOQUE', re: /\bbloqu\w*\b(?! pas)/ },
];
class Evasion extends Scene {
  cells = []; // vrais refusés, dans l'ordre d'arrivée
  rest = 8;
  verdict(guest, normal) {
    if (normal !== 'refuse') return normal;
    guest.words = 'Refusé ! Aujourd’hui, les refusés vont en prison !';
    return 'jail';
  }
  after(guest, verdict) {
    if (verdict === 'jail' && this.cells.length < 100) this.cells.push(guest.name);
  }
  hear(name, text) {
    const id = choice(text, FREE);
    // Le prisonnier ne vote pas pour lui-même
    if (id && this.poll && who(name) !== who(this.cells[0])) this.poll.add(name, id);
    return !!id;
  }
  tick(dt) {
    if (!this.poll) {
      if (this.cells.length && (this.rest -= dt) <= 0) this.poll = new Poll(FREE, 40);
      return;
    }
    const r = this.poll.tick(dt);
    if (r === undefined) return;
    const name = this.cells.shift();
    if (r === 'free') this.tell(`🔓 ${name} EST LIBRE !`, 'Le chat a ouvert la cellule', true, { freed: 1 });
    else if (r === 'block') this.tell(`🔒 ${name} RESTE EN PRISON`, 'Le chat a bloqué la porte', false);
    else {
      this.cells.push(name);
      this.tell('ÉGALITÉ : LA PORTE RESTE FERMÉE', `${name} retentera plus tard`, false);
    }
    this.poll = null;
    this.rest = 20;
  }
  view() {
    if (this.poll) return { rule: `${this.cells[0]} TENTE DE S’ÉVADER !`, command: 'ÉCRIS LIBÈRE OU BLOQUE', ...this.poll.view() };
    return { rule: 'LES REFUSÉS VONT EN PRISON, LE CHAT DÉCIDE QUI SORT', command: this.cells.length ? 'PRÉPARE-TOI : LIBÈRE OU BLOQUE' : 'ÉCRIS TA RAISON POUR PASSER' };
  }
}

const MOODS = [['kind', 'GENTIL'], ['strict', 'SÉVÈRE'], ['crazy', 'IMPRÉVISIBLE']];
const SHIFT = 8; // voitures contrôlées avant la grève suivante
class Greve extends Scene {
  boss = null; // { officer, mood } élu par le chat
  shift = 0;
  constructor(rand, { officers = {} } = {}) {
    super(rand);
    this.officers = Object.entries(officers);
    this.strike();
  }
  strike() {
    const next = shuffled(this.officers.filter(([id]) => id !== this.boss?.officer), this.rand);
    const moods = shuffled(MOODS, this.rand);
    this.team = [1, 2, 3].map(() => {
      const [officer, name] = next();
      const [mood, how] = moods();
      return { officer, mood, label: `${name.toUpperCase()} ${how}` };
    });
    this.poll = new Poll(digits(this.team.map((t) => t.label)), 40);
  }
  hear(name, text) {
    const id = choice(text, digits(['', '', '']));
    if (id && this.poll) this.poll.add(name, id);
    return !!id;
  }
  tick(dt, { waiting }) {
    // Des voitures attendent et personne ne vote : l'ancien douanier dépanne, puis la grève reprend
    const r = this.poll?.tick(dt, waiting.length ? 60 : Infinity);
    if (r === undefined) return;
    this.poll = null;
    this.shift = r ? SHIFT : 4;
    if (!r) return this.tell('LE DOUANIER REVIENT UN PEU', 'Personne n’a été élu', false);
    this.boss = this.team[r - 1];
    this.tell(`ÉLU : ${this.boss.label}`, `Il contrôle les ${SHIFT} prochaines voitures`, true, { boss: 1 });
  }
  /** Un invité (Père Noël, alien) tient la cabine : la file avance quand même. */
  blocked(game, mode) { return !!this.poll && !mode; }
  after() {
    if (!this.poll && --this.shift <= 0) this.strike();
  }
  view() {
    if (this.poll) return { rule: 'LE DOUANIER FAIT GRÈVE : QUI LE REMPLACE ?', command: 'ÉCRIS 1, 2 OU 3', ...this.poll.view() };
    return { rule: this.boss ? `AU POSTE : ${this.boss.label}` : 'LE DOUANIER DÉPANNE', command: 'ÉCRIS TA RAISON POUR PASSER', note: `PROCHAINE GRÈVE DANS ${this.shift} VOITURE${this.shift > 1 ? 'S' : ''}` };
  }
}

const JURY = [
  { id: 'jail', label: 'COUPABLE', re: /(?<!\b(pas|non) )\bcoupable/ },
  { id: 'accept', label: 'INNOCENT', re: /(?<!\b(pas|non) )\binnocent|\b(pas|non) coupable/ },
];
class Proces extends Scene {
  accused = null;
  hear(name, text) {
    const id = choice(text, JURY);
    if (id && this.poll && who(name) !== who(this.accused.name)) this.poll.add(name, id);
    return !!id;
  }
  open(guest) {
    this.accused = guest;
    this.poll = new Poll(JURY, 30);
    return true;
  }
  tick(dt) {
    const r = this.poll?.tick(dt, 45);
    if (r === undefined) return;
    const { name } = this.accused;
    this.poll = null;
    this.accused.sentence = r;
    if (r === 'jail') this.accused.words = 'Le chat dit coupable. En prison !';
    if (r) this.tell(`${name} : ${r === 'jail' ? 'COUPABLE' : 'INNOCENT'} !`, 'Verdict du chat', r === 'accept');
    else this.tell('PAS DE VERDICT DU CHAT', 'Le douanier décide seul', false);
  }
  verdict(guest, normal) { return guest.sentence || normal; }
  view() {
    if (this.poll) return { rule: `LE CHAT JUGE ${this.accused.name}`, command: 'ÉCRIS COUPABLE OU INNOCENT', ...this.poll.view() };
    return { rule: 'LE CHAT EST LE JURY : COUPABLE = PRISON', command: 'ÉCRIS TA RAISON POUR ÊTRE JUGÉ' };
  }
}

const OBJECTS = ['UN FROMAGE GÉANT', 'UN CANARD EN PLASTIQUE', 'UNE COURONNE VOLÉE', 'UN CACTUS', 'UNE STATUE DU MAIRE', 'CENT CORNICHONS', 'UN PIANO MINIATURE', 'UNE PASTÈQUE EN OR'];
// Indices vrais, tirés du pseudo et du message
const CLUES = [
  (g) => `SON PSEUDO COMMENCE PAR « ${(who(g.name)[0] || '?').toUpperCase()} »`,
  (g) => `SON PSEUDO EST ${who(g.name).length > 8 ? 'LONG' : 'COURT'}`,
  (g) => `SON PSEUDO ${/\d/.test(g.name) ? 'A UN' : 'N’A PAS DE'} CHIFFRE`,
  (g) => `SON MESSAGE FAIT ${count(g.raw) > 5 ? 'PLUS' : 'MOINS'} DE 6 MOTS`,
  (g) => `SON MESSAGE ${g.raw.includes('?') ? 'POSE' : 'NE POSE PAS'} UNE QUESTION`,
];
class Contrebande extends Scene {
  suspects = null;
  since = 0;
  constructor(rand) {
    super(rand);
    this.object = shuffled(OBJECTS, rand);
  }
  free(game) { return game.waiting.filter((g) => !g.level && g.sentence === undefined).slice(0, 3); }
  hear(name, text) {
    const id = choice(text, digits(['', '', '']));
    if (id && this.poll && id <= this.suspects.length) {
      this.poll.add(name, id);
      this.names.set(who(name), handle(name));
    }
    return !!id;
  }
  tick(dt, game) {
    if (this.poll) return this.vote(dt, game);
    const line = this.free(game);
    this.cars = line.length;
    this.since = line.length ? this.since + dt : 0;
    if (line.length === 3 || (line.length === 2 && this.since > 40)) this.start(line);
    else if (line.length === 1 && this.since > 60) { // une seule voiture : contrôle normal, elle n'attend pas pour rien
      line[0].sentence = null;
      this.since = 0;
    }
  }
  start(line) {
    this.suspects = line;
    this.guilty = Math.floor(this.rand() * line.length);
    this.item = this.object();
    this.names = new Map();
    this.since = 0;
    const others = line.filter((g, i) => i !== this.guilty);
    const same = (c) => others.filter((g) => c(g) === c(line[this.guilty])).length;
    // Le meilleur indice laisse un doute : il n'écarte pas tout le monde d'un coup
    const good = CLUES.filter((c) => same(c) < others.length).sort((a, b) => (same(b) > 0) - (same(a) > 0));
    this.clue = good[0]?.(line[this.guilty]) || 'IL A L’AIR TRÈS CALME';
    this.poll = new Poll(digits(line.map((g) => g.name)), 45);
  }
  vote(dt, game) {
    // Un tsunami a emporté un suspect : on recommence avec d'autres
    if (this.suspects.some((g) => !game.waiting.includes(g))) return void (this.poll = null);
    const r = this.poll.tick(dt, 45);
    if (r === undefined) return;
    const thief = this.suspects[this.guilty];
    const found = r === String(this.guilty + 1);
    for (const g of this.suspects) g.sentence = 'accept';
    if (found) {
      thief.sentence = 'jail';
      thief.words = 'Je l’ai trouvé dans le coffre ! En prison !';
    } else if (r) this.suspects[r - 1].sentence = 'refuse';
    for (const [k, v] of this.poll.votes) if (v === String(this.guilty + 1)) this.point(this.names.get(k));
    this.tell(found ? `TROUVÉ : ${thief.name} !` : `RATÉ : C’ÉTAIT ${thief.name}`, `Il cachait ${this.item.toLowerCase()}`, found);
    this.poll = null;
  }
  blocked(game, mode) {
    if (mode === 'open') return false;
    const g = game.waiting[0];
    return !!g && !g.level && g.sentence === undefined;
  }
  verdict(guest, normal) { return guest.sentence || normal; }
  view() {
    if (this.poll) return { rule: `QUI CACHE ${this.item} ?`, command: `ÉCRIS ${this.suspects.length === 3 ? '1, 2 OU 3' : '1 OU 2'}`, ...this.poll.view(), note: this.poll.left < 28 ? `INDICE : ${this.clue}` : 'UN INDICE ARRIVE…' };
    return { rule: 'UNE DES 3 VOITURES CACHE UN OBJET', command: `ÉCRIS TA RAISON : ${this.cars || 0}/3 VOITURES`, note: this.note };
  }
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

const SCENES = { evasion: Evasion, greve: Greve, proces: Proces, contrebande: Contrebande, juge: Juge };
export function createScene(id, options = {}, rand = Math.random) {
  if (!SCENES[id]) return null;
  return Object.assign(new SCENES[id](rand, options), { id, icon: SCENARIOS[id].icon, title: SCENARIOS[id].name.toUpperCase() });
}
/** Insulte, Super Chat ou frontière ouverte : le jeu habituel décide, quel que soit le scénario. */
export const outside = (guest, mode) => mode === 'open' || guest.level > 0 || isRude(guest.raw);

// --- Surprise influencée par le chat ---
const WISHES = {
  santa: /\b(noel|cadeaux?|sapin)\b/,
  alien: /\b(aliens?|ovnis?|extraterrestres?|espace|soucoupe)\b/,
  sheep: /\b(moutons?|laine|ferme)\b/,
  disco: /\b(disco|dans(e|er|es|ons)|musique|fete|doudou|67)\b/,
  open: /\b(ouvr\w*|ouvert\w*|liber\w*|libre|innocent\w*)\b/,
  tsunami: /\b(tsunami|vagues?|mer|eau|plage)\b/,
  chase: /\b(police|voleu\w*|course|poursuite|bloqu\w*|coupable\w*)\b/,
};
export class Wishes {
  constructor(rand = Math.random) {
    this.rand = rand;
    this.reset();
  }
  reset() {
    this.heard = 0;
    this.fans = Object.fromEntries(Object.keys(WISHES).map((id) => [id, new Set()]));
  }
  /** Une voix par personne et par surprise : répéter le même mot ne sert à rien. */
  hear(name, text) {
    this.heard++;
    for (const id in WISHES) if (WISHES[id].test(norm(text))) this.fans[id].add(who(name));
  }
  /** La surprise la plus demandée depuis la dernière, au hasard en cas d'égalité ; null si personne n'a écrit. */
  pick(events, last) {
    if (!this.heard) return null;
    const list = events.length > 1 ? events.filter((id) => id !== last) : events;
    if (!list.length) return null;
    const top = Math.max(...list.map((id) => this.fans[id].size));
    const id = any(list.filter((e) => this.fans[e].size === top), this.rand);
    this.reset();
    return { id, fans: top };
  }
}
