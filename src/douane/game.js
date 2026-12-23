// Logique de la douane, sans 3D ni son : jugement des raisons, prison, Super Chats.
import { Game, POLITE, THEMES, danceOf, isRude, norm, shuffled } from '../game.js';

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
];
export const THANKS = ['Merci !!!', 'YESSS !', 'À moi la ville !', 'Trop fort !', 'Je rêve ?!', 'Vous êtes un ange !', 'Vroum vroum !'];
export const SULKS = ['Oh non…', 'Pas cool.', 'Snif…', 'Je reviendrai…', 'Tant pis.', 'Quelle journée…'];

// --- Jugement ---
const SMUGGLING = /\b(contrebande|drogues?|cocaine|armes?|pistolets?|bombes?|faux (papiers|billets|passeport)|argent vole|voleu?r|braquage|cambriol\w*)\b/;
const LOCAL = [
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
export function chance(text, mode = null) {
  const t = norm(text);
  let p = t.trim().length < 4 ? 0.05 : 0.25;
  if (POLITE.test(t)) p += 0.25;
  if (!['Poli', null].includes(theme(text))) p += 0.3;
  if (mode === 'santa') p += 0.15;
  return Math.min(p, 0.9);
}
/** « accept », « refuse » ou « jail ». Un Super Chat ou la frontière ouverte font passer d'office, sauf insulte. */
export function judge(text, mode = null, rand = Math.random, vip = false) {
  if (isRude(text)) return 'jail';
  if (vip || mode === 'open') return 'accept';
  if (isSmuggling(text)) return 'jail';
  return rand() < chance(text, mode) ? 'accept' : 'refuse';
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
  greet: shuffled(['dg7', 'dg8', 'dg7', 'dg1', 'dg2', 'dg7', 'dg4', 'dg5', 'dg6', 'dg3']),
  yes: shuffled(['dy4', 'dy1', 'dy5', 'dy2']),
  no: shuffled(['dn1', 'dn2', 'dn3', 'dn4', 'dn5', 'dn6']),
};
// Thèmes qui ont leur propre phrase enregistrée
const SPOKEN = ['Danse', 'Noel', 'Famille', 'Animal', 'Manger', 'Travail', 'Sante', 'Vacances', 'Poli'];
export const greetLine = (mode) => (mode === 'santa' && Math.random() < 0.5 ? 'sHello' : bags.greet());
export function replyLine(verdict, text, mode, rand = Math.random) {
  if (verdict === 'jail') return isRude(text) ? 'dpRude' : 'dpContrebande';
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
  }
  /** Un message = une voiture. Un Super Chat passe devant ceux qui n'ont rien payé. */
  add(name, text, paid = null) {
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
    const verdict = judge(guest.raw, mode, rand, guest.level > 0);
    this.stats[verdict]++;
    this.streak = verdict === 'accept' ? this.streak + 1 : 0;
    return verdict;
  }
}
