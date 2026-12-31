// Logique de la douane, sans 3D ni son : jugement des raisons, prison, Super Chats.
import { breaksRule } from './episode.js';
import { USES_RULE, outside } from './scenarios.js';
import { Game, POLITE, THEMES, danceOf, isBot, isRude, norm, shuffled } from '../game.js';

export const DEMO_REASONS = [
  'Bonjour, je viens voir ma grand-mère',
  "Salut, laisse-moi passer s'il te plaît",
  'Je veux ouvrir une boulangerie dans cette ville',
  'Je pars en vacances avec ma famille',
  "J'ai un nouveau travail ici, merci !",
  'Je ramène des croissants pour tout le monde',
  'Je viens pour le match de foot',
  "Je suis perdu, c'est où la plage ?",
  'Bonsoir monsieur le douanier, tout est en règle',
  "J'ai rien à déclarer… enfin presque",
  'Je transporte de la contrebande de bonbons',
  'Ouvre la barrière vite !',
  'Je déménage, mon camion arrive après',
  'Je viens faire mes courses',
  'Coucou le live !',
  "C'est mon anniversaire aujourd'hui",
  "J'apporte un sapin de Noël géant pour la place",
  'Mon chien veut voir la mer',
  "J'ai rendez-vous chez le dentiste, svp",
  'Je viens réparer la lune',
  "J'ai suivi le GPS, il m'a amené ici",
  'Je livre 200 pizzas, elles refroidissent',
  'Je cherche mon chat, il conduit une voiture rouge',
  "Bonjour, j'aimerais devenir pompier chez vous",
  'Je viens apprendre le vélo aux enfants',
  "J'ai oublié pourquoi je viens",
  'Laisse passer, je connais le maire',
  'Je fuis ma belle-mère',
  'Je viens chanter pour les malades de l’hôpital',
  'Je suis en retard à mon mariage, pitié',
  'allo doudou',
  '67',
  'six seven !!!',
  'ya allo doudou à la radio, je danse !',
  'yo whatssup',
  'Je viens jouer à Roblox chez mon cousin',
  "Vite, j'ai une envie pressante !",
  "J'ai un contrôle de maths, je suis en retard à l'école",
  'Je suis un youtubeur très célèbre',
  "J'ai gagné un million, je viens le dépenser",
  "J'ai un rendez-vous amoureux avec mon crush",
  'Ma voiture n’a plus de freins, ouvrez !',
  'Je viens rendre un livre emprunté en 1998',
  'Il paraît que vos kebabs sont incroyables',
  'Je participe au concours de la plus grosse pastèque',
  'Mon perroquet a dit que c’était ouvert',
  "Je viens voir le match du PSG s'il vous plaît",
  'Je suis agent secret, mais chut',
  'Je cherche la chaussette que j’ai perdue',
  'Bonsoir, je rapporte votre casquette, monsieur',
  'Je fais le tour du monde en marche arrière',
  'Mamie a fait trop de crêpes, je partage',
  'Je dois nourrir 14 hamsters',
  'Je viens faire du ski, il y a de la neige ?',
  'Promis, je reste cinq minutes',
];
export const THANKS = ['Merci !!!', 'YESSS !', 'À moi la ville !', 'Trop fort !', 'Je rêve ?!', 'Vous êtes un ange !', 'Vroum vroum !', 'Je savais que ça marcherait !', 'Bisous la douane !', 'Oh la chance !', 'Klaxon de la victoire !', 'Vive le douanier !', 'La ville, me voilà !', 'Trop facile !', 'Je pleure de joie !', 'Salut les refusés !', 'Meilleur live du monde !', 'Je vous ramène un souvenir !', 'Je reviens demain !'];
export const SULKS = ['Oh non…', 'Pas cool.', 'Snif…', 'Je reviendrai…', 'Tant pis.', 'Quelle journée…', 'C’est un scandale !', 'J’avais pourtant dit bonjour…', 'Je le dirai à ma mère !', 'Ma voiture est vexée.', 'Encore raté…', 'Je refais la queue !', 'Même le chat est triste.', 'Mon GPS m’avait prévenu.', 'Je vais écrire au maire !', 'Vous n’avez pas de cœur !', 'Je tente ma chance ailleurs…', 'On se reverra !'];

// --- Jugement ---
const SMUGGLING = /\b(contrebande|drogues?|cocaine|armes?|pistolets?|bombes?|faux (papiers|billets|passeport)|argent vole|voleu?r|braquage|cambriol\w*)\b/;
const LOCAL = [
  ['Toilettes', /\b(toilettes?|pipi|caca|wc|envie pressante)\b/],
  ['Jeu', /\b(roblox|fortnite|minecraft|fifa|gta|brawl stars|pokemon|jeux? videos?|jouer|manette|console|gamer|playstation|switch|xbox)\b/],
  ['Ecole', /\b(ecole|college|lycee|devoirs|maths?|prof\w*|brevet|bac|eleves?|en classe)\b/],
  ['Star', /\b(stars?|youtubeu\w*|tiktok\w*|influenceu\w*|celebres?|mbappe|ronaldo|messi|chanteu\w*|acteur|actrice)\b/],
  ['Argent', /\b(argent|riche|euros?|banque|millions?|milliards?|milliardaire|fric|thunes?|loto)\b/],
  ['Fete', /\b(fetes?|anniversaire|soiree|mariage|danser|musique|concert|chanter|boum)\b/],
  ['Sport', /\b(foot\w*|match|sport|ballon|velo|course a pied|basket|piscine|psg|om)\b/],
  ['Amour', /\b(amour\w*|copine|copain|femme|mari|fiance\w*|rendez-vous amoureux|crush|bisous?)\b/],
  ['Vacances', /\b(vacances|plage|mer|camping|ski|montagne|voyage|hotel|touriste|visiter)\b/],
  ['Travail', /\b(metier|embauche|boulot|livre|livraison|camion|reparer|devenir)\b/],
  ['Manger', /\b(croissants?|gateaux?|pain|bonbons?)\b/],
];
export function theme(text) {
  if (danceOf(text)) return 'Danse';
  const t = norm(text);
  return [...LOCAL, ...THEMES].find(([, re]) => re.test(t))?.[0] || (POLITE.test(t) ? 'Poli' : null);
}
export const isSmuggling = (s) => SMUGGLING.test(norm(s));

/** Chance de passer : la politesse et une vraie raison comptent le plus. */
export function chance(text, mode = null, { mood = 'normal', rule = 'none' } = {}) {
  if (mood === 'crazy') return 0.5;
  const t = norm(text);
  let p = t.trim().length < 4 ? 0.05 : 0.25;
  if (POLITE.test(t)) p += 0.25;
  if (!['Poli', null].includes(theme(text))) p += 0.3;
  if (mode === 'santa' || mode === 'disco') p += 0.15;
  if (rule !== 'none' && !breaksRule(rule, text)) p += 0.25; // règle du live respectée : un bonus, jamais une obligation
  p += { kind: 0.25, strict: -0.1 }[mood] || 0;
  return Math.max(0.05, Math.min(p, 0.9));
}
/** « accept », « refuse » ou « jail ». Un Super Chat ou la frontière ouverte font passer d'office, sauf insulte. */
export function judge(text, mode = null, rand = Math.random, vip = false, choices = {}) {
  if (isRude(text)) return 'jail';
  if (vip || mode === 'open') return 'accept';
  if (isSmuggling(text)) return 'jail';
  if (mode === 'disco' && danceOf(text)) return 'accept';
  return rand() < chance(text, mode, choices) ? 'accept' : 'refuse';
}

/** Super Chat : 1 = coupe-file, 2 = tsunami (dès 5), 3 = chef de la douane (dès 10). */
export function giftLevel(paid) {
  if (!paid) return 0;
  const s = String(paid);
  // Seules ces monnaies valent à peu près un euro : ailleurs, 500 peut valoir trois fois rien
  if (!/[€$£]|EUR|CHF/.test(s)) return 1;
  // Les espaces et points des milliers sautent, la virgule des centimes devient un point
  const n = parseFloat((s.match(/\d[\d\s.,]*/)?.[0] || '0').replace(/\s/g, '').replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return n >= 10 ? 3 : n >= 5 ? 2 : 1;
}

// --- Répliques (identifiants de lines.js) ---
const bags = {
  greet: shuffled(['dg1', 'dg2', 'dg3', 'dg4', 'dg5', 'dg6', 'dg7', 'dg8', 'dg9', 'dg10', 'dg11', 'dg12', 'dg13', 'dg14', 'dg15', 'dg16', 'dg18']),
  yes: shuffled(['dy1', 'dy2', 'dy4', 'dy5', 'dy6', 'dy7', 'dy8', 'dy9', 'dy10', 'dy11']),
  no: shuffled(['dn1', 'dn2', 'dn3', 'dn4', 'dn5', 'dn6', 'dn7', 'dn8', 'dn9', 'dn10', 'dn11', 'dn12']),
  alien: shuffled(['daGreet1', 'daGreet2', 'daGreet1', 'daGreet2', 'dg14']),
};
// Thèmes qui ont leur propre phrase enregistrée
const SPOKEN = ['Danse', 'Noel', 'Famille', 'Animal', 'Manger', 'Travail', 'Sante', 'Vacances', 'Poli', 'Jeu', 'Ecole', 'Argent', 'Star', 'Toilettes', 'Fete', 'Sport', 'Amour'];
/** `waiting` : longueur de la file, qu'il commente quand elle est longue. */
export function greetLine(mode, waiting = 0) {
  if (mode === 'alien') return bags.alien();
  if (mode === 'santa' && Math.random() < 0.5) return 'sHello';
  return waiting > 8 && Math.random() < 0.12 ? 'dg17' : bags.greet();
}
export function replyLine(verdict, text, mode, rand = Math.random) {
  if (verdict === 'jail') return isRude(text) ? 'dpRude' : 'dpContrebande';
  if (mode === 'alien') return verdict === 'accept' ? 'daYes' : 'daNo';
  const th = theme(text);
  if (verdict === 'accept') {
    if (mode === 'santa' && rand() < 0.5) return 'sYes';
    if (SPOKEN.includes(th) && rand() < 0.6) return `dy${th}`;
    return rand() < 0.1 ? 'dy3' : bags.yes();
  }
  if (mode === 'santa' && rand() < 0.5) return 'sNo';
  return th === 'Danse' ? 'dnDanse' : bags.no();
}

export class Border extends Game {
  constructor() {
    super();
    this.stats = { accept: 0, refuse: 0, jail: 0 };
    this.choices = {}; // humeur et règle du live
    this.scene = null; // scénario du live, voir scenarios.js
    this.wishes = null; // surprises réclamées par le chat
  }
  /** Un message = une voiture. Un Super Chat passe devant ceux qui n'ont rien payé. */
  add(name, text, paid = null) {
    if (isBot(name)) return null;
    this.wishes?.hear(name, String(text || ''));
    const vote = this.scene?.hear(name, String(text || ''));
    if (vote && !paid) return null;
    const level = giftLevel(paid);
    const guest = super.add(name, text || (level ? 'Super Chat !' : ''));
    if (!guest) return null;
    guest.level = level;
    if (level) {
      this.waiting.pop();
      const at = this.waiting.findIndex((g) => !g.level);
      this.waiting.splice(at < 0 ? this.waiting.length : at, 0, guest);
    }
    return guest;
  }
  decide(guest, mode, rand) {
    const { scene } = this;
    const choices = scene && !USES_RULE.includes(scene.id) ? { ...this.choices, rule: 'none' } : this.choices;
    let verdict = judge(guest.raw, mode, rand, guest.level > 0, choices);
    if (scene && !outside(guest, mode)) verdict = scene.verdict(guest, verdict);
    this.stats[verdict]++;
    this.streak = verdict === 'accept' ? this.streak + 1 : 0;
    return verdict;
  }
}
