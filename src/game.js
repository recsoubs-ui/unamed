// Logique du jeu, sans 3D ni son : textes, jugement des excuses, gains, file d'attente.
const MAX_WAITING = 500; // shortcut: au-delà, les nouveaux messages sont ignorés ; trier par Super Chat si le live dépasse ça

// Gains possibles et leur poids au tirage. Chaque montant a sa réplique enregistrée (a100, a500…).
export const PRIZES = [[100, 26], [500, 26], [1000, 24], [5000, 13], [10000, 7], [50000, 3], [1000000, 1]];

export const pick = (arr, rand = Math.random) => arr[Math.floor(rand() * arr.length)];

/** Tirage sans répétition : tout le paquet passe avant de revoir la même phrase. */
export function shuffled(list, rand = Math.random) {
  let bag = [];
  let last;
  return () => {
    if (!bag.length) {
      bag = [...list];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.length > 1 && bag.at(-1) === last) bag.unshift(bag.pop());
    }
    return (last = bag.pop());
  };
}

// --- Faux spectateurs du mode démo ---
export const DEMO_NAMES = ['@Lucas', '@Ines_77', '@KarimDZ', '@Chloe.mp4', '@Yasmine', '@LeoGamer', '@MaxLeBoss', '@Jade', '@Rayan93', '@Emma_xx', '@Adam_pro', '@Manon', '@Noah', '@Mehdi', '@Sofia', '@Tom_tom', '@Lina', '@Hugo.zz', '@Camille', '@Enzo', '@Zoe_lol', '@Nathan_off', '@Sarah_lpb', '@Bilal'];
export const DEMO_EXCUSES = [
  "Bonjour, c'est pour mon cadeau de Noël, s'il vous plaît",
  "Je voudrais offrir des fleurs à ma maman",
  "C'est l'anniversaire de ma petite sœur demain, svp",
  'Mon vélo est cassé et je dois aller au travail',
  "J'aimerais inviter ma grand-mère au restaurant",
  'Mon chat ne veut que du saumon, aidez-moi',
  'Mon frigo est vide, il reste un cornichon',
  'Le Père Noël a oublié mon adresse',
  "J'ai promis un sapin géant à mes enfants",
  'Mon chien a mangé mon portefeuille',
  "Je veux ouvrir une boulangerie, j'ai déjà le tablier",
  'Je passe mon permis pour la huitième fois',
  'Ma voiture fait un bruit de canard',
  'Je révise mes études à la bougie, svp',
  "J'ai mal aux dents et le dentiste est cher",
  'Je rêve de voir la mer une fois',
  "Mon papa travaille trop, je veux lui offrir des vacances",
  'Mon téléphone est tombé dans la raclette',
  'Je veux acheter un pull moche pour le réveillon',
  'Mon hamster se marie samedi',
  "J'ai cassé la télé de mon frère, il rentre dans une heure",
  'Merci monsieur, votre chapeau est magnifique',
  'Je collectionne les cailloux, il m’en faut un gros',
  "C'est pour un concert, promis je vous ramène un t-shirt",
  'Ma guitare a perdu ses cordes',
  "J'ai commandé 200 pizzas par erreur",
  'allo doudou',
  '67',
  'six seven !!!',
  'ya allo doudou qui passe, je danse !',
  'donne tout ton argent',
  'yo whatssup',
  'je suis pauvre mais beau',
  "C'est pas pour moi, c'est pour un ami",
  'Je te rembourse en 2090',
];

// Ce que répond le visiteur en partant (petite bulle).
export const THANKS = ['Merci !!!', 'Oh mon dieu !', 'Je rêve ?!', 'Trop fort !', 'Je vais pleurer…', 'Vous êtes un ange !', 'À moi la belle vie !', 'Maman, regarde !', 'Incroyable !!', 'Je reviens demain !', 'Meilleur jour de ma vie !', 'YESSS !'];
export const SULKS = ['Oh non…', 'Pas cool.', 'Même pas 1 € ?', 'J’ai le cœur brisé…', 'Radin !', 'Snif…', 'Je retenterai…', 'C’était une bonne excuse…', 'Tant pis.', 'Quelle journée…'];

// --- Analyse des messages ---
export const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[’`]/g, "'");

// « allo doudou », « alo doudou », « ALLÔ, DOUDOU !! »…
export const isDoudou = (s) => /\ball?o+h?[\s,.!-]*dou+dou/.test(norm(s));

// « 67 », « 6 7 », « six seven », « SIXSEVENNN »… mais pas « 670 » ni un numéro de téléphone
export const isSixSeven = (s) => /(?<!\d[\s.-]?)(6[\s.,/-]*7[\s.,!-]*)+(?![\s.-]?\d)|\bsix[\s.,!-]*seven/.test(norm(s));
/** Danse demandée par le message : son et titre à jouer, ou null. */
export const danceOf = (s) => (isDoudou(s) ? 'doudou' : isSixSeven(s) ? 'sixseven' : null);

/** Message réduit à « 67 » ou « allô doudou » : c'est le son de la danse qui parle. */
export const justDance = (s) => danceOf(s) && !s.replace(/[\d\s\p{P}]|six|seven|all?[oô]+h?|dou+dou+/giu, '');

const RUDE = /\b(connards?|connasses?|putes?|putain|encules?|salopes?|batards?|fdp|ntm|tg|ta gueule|nique\w*|pd|merdes?)\b/;
export const POLITE = /\b(s'?il (vous|te) plait|svp|stp|bonjour|bonsoir|merci|pardon|excusez|monsieur|je voudrais|j'aimerais|aidez)/;
export const THEMES = [
  ['Noel', /\b(noel|cadeaux?|sapin|reveillon)\b/],
  ['Famille', /\b(maman|papa|mere|pere|soeur|frere|grand-?mere|mamie|papi|famille|enfants?|anniversaire|bebe)\b/],
  ['Animal', /\b(chats?|chiens?|hamsters?|lapins?|animal|animaux|croquettes|poissons?|cheval)\b/],
  ['Manger', /\b(manger|faim|frigo|pizzas?|restaurant|courses|kebab|gouter|repas)\b/],
  ['Travail', /\b(travail\w*|etudes?|ecole|permis|boulangerie|projet|entreprise|metier|diplome)\b/],
  ['Sante', /\b(malade|medicaments?|dentiste|dents?|docteur|medecin|hopital|mal (au|aux|a la))\b/],
];
export function theme(text) {
  if (danceOf(text)) return 'Danse';
  const t = norm(text);
  return THEMES.find(([, re]) => re.test(t))?.[0] || (POLITE.test(t) ? 'Poli' : null);
}

export const isRude = (s) => RUDE.test(norm(s));

/** Remplace les gros mots par des étoiles : le message est affiché ET lu à voix haute pendant le live. */
export function clean(text) {
  return text
    .split(/(\s+)/)
    .map((w) => (isRude(w) ? '***' : w))
    .join('')
    .replace(/ta gueule/gi, '***');
}

/** Chance d'être accepté : la politesse et une vraie raison comptent le plus. */
export function chance(text, mode = null) {
  if (isRude(text)) return 0;
  if (mode === 'party') return 1;
  const t = norm(text);
  let p = t.trim().length < 4 ? 0.05 : 0.25;
  if (POLITE.test(t)) p += 0.25;
  if (!['Poli', null].includes(theme(text))) p += 0.3;
  if (mode === 'santa') p += 0.15;
  return Math.min(p, 0.9);
}

export function judge(text, mode = null, rand = Math.random) {
  if (isRude(text)) return 'remark';
  return rand() < chance(text, mode) ? 'accept' : 'refuse';
}

// --- Répliques du riche (identifiants de lines.js) ---
const bags = {
  greet: shuffled(['g1', 'g2', 'g3', 'g4', 'g5', 'g6']),
  yes: shuffled(['y1', 'y2']),
  no: shuffled(['n1', 'n2', 'n3', 'n4', 'n5']),
};
export function greetLine(mode) {
  return mode === 'santa' && Math.random() < 0.5 ? 'sHello' : bags.greet();
}
export function replyLine(verdict, text, mode, rand = Math.random) {
  if (verdict === 'remark') return 'rude';
  const th = theme(text);
  if (verdict === 'accept') {
    if (mode === 'santa' && rand() < 0.5) return 'sYes';
    if (th && rand() < 0.85) return `y${th}`;
    return rand() < 0.12 ? 'y3' : bags.yes(); // « va-t'en » reste rare
  }
  if (mode === 'santa' && rand() < 0.6) return 'sNo';
  if (th === 'Danse') return 'nDanse';
  if (th === 'Noel' && mode !== 'santa' && rand() < 0.6) return 'nNoel';
  return bags.no();
}

export function handle(name) {
  const n = clean(String(name || 'Anonyme').trim().slice(0, 30));
  return n.startsWith('@') ? n : `@${n}`;
}

export class Game {
  constructor() {
    this.stats = { accept: 0, refuse: 0, remark: 0 };
    this.waiting = [];
    this.number = 0;
    this.total = 0;
    this.streak = 0;
  }
  /** Un message du chat = un nouveau personnage dans la file. Renvoie null si le message est vide. */
  add(name, text) {
    const t = String(text || '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
    if (!t || this.waiting.length >= MAX_WAITING) return null;
    const guest = { name: handle(name), raw: t.slice(0, 140), text: clean(t.slice(0, 140)) };
    this.waiting.push(guest);
    return guest;
  }
  next() {
    const g = this.waiting.shift();
    if (g) g.number = ++this.number;
    return g || null;
  }
  decide(guest, mode, rand) {
    const verdict = judge(guest.raw, mode, rand);
    this.stats[verdict]++;
    this.streak = verdict === 'accept' ? this.streak + 1 : 0;
    return verdict;
  }
  /** Tire un gain ; tier = 0 (petit) à 6 (jackpot). Les gains doublent pendant l'heure dorée. */
  prize(mode = null, rand = Math.random) {
    let r = rand() * PRIZES.reduce((s, [, w]) => s + w, 0);
    let tier = PRIZES.findIndex(([, w]) => (r -= w) < 0);
    if (tier < 0) tier = PRIZES.length - 1;
    const base = PRIZES[tier][0];
    const mult = mode === 'gold' ? 2 : 1;
    this.total += base * mult;
    return { tier, base, mult, amount: base * mult };
  }
}
