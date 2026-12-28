// « Épisode » : tous les choix qui rendent un live différent du précédent. Sans 3D ni page, pour être testé.
import { POLITE, norm } from '../game.js';

/** one : un seul choix ; many : plusieurs choix ; text : texte libre. Le premier choix est le jeu habituel. */
export const GROUPS = [
  { id: 'title', label: '✏️ Titre à l’écran', type: 'text', max: 24, hint: 'PASSE LA DOUANE' },
  { id: 'cta', label: '💬 Phrase sous le titre', type: 'text', max: 36, hint: 'Écris ta raison dans le chat !' },
  { id: 'officer', label: '👮 Le douanier', type: 'one', list: { cop: 'Policier', pirate: 'Pirate', sherif: 'Shérif', roi: 'Roi', robot: 'Robot', chef: 'Cuisinier', astronaute: 'Astronaute', chevalier: 'Chevalier', magicien: 'Magicien', ninja: 'Ninja', clown: 'Clown', viking: 'Viking' } },
  { id: 'mood', label: '😠 Son humeur', type: 'one', list: { normal: 'Normale', kind: 'Gentil', strict: 'Sévère', crazy: 'Imprévisible' } },
  { id: 'rule', label: '📜 La règle du live', type: 'one', list: { none: 'Aucune', polite: 'Être poli', question: 'Poser une question', long: 'Longue excuse', emoji: 'Mettre un emoji', caps: 'Tout en majuscules' } },
  { id: 'sky', label: '🌤️ Le ciel', type: 'one', list: { day: 'Jour', sunset: 'Coucher de soleil', night: 'Nuit', storm: 'Orage', pink: 'Rose', red: 'Rouge' } },
  { id: 'weather', label: '🌧️ La météo', type: 'one', list: { none: 'Beau temps', rain: 'Pluie', snow: 'Neige', petals: 'Pétales', embers: 'Braises', stars: 'Étoiles' } },
  { id: 'ground', label: '🌍 Le lieu', type: 'one', list: { city: 'Ville', desert: 'Désert', snow: 'Montagne', autumn: 'Automne', candy: 'Bonbon', moon: 'Lune' } },
  { id: 'booth', label: '🎨 Couleur de la douane', type: 'one', list: { blue: 'Bleu', red: 'Rouge', green: 'Vert', purple: 'Violet', pink: 'Rose', orange: 'Orange', black: 'Noir' } },
  { id: 'cars', label: '🚗 Les voitures', type: 'one', list: { mix: 'Mélange', gold: 'Dorées', red: 'Rouges', pink: 'Roses', blue: 'Bleues', white: 'Blanches', black: 'Noires' } },
  { id: 'drivers', label: '🧑 Les conducteurs', type: 'one', list: { normal: 'Normaux', costumes: 'Déguisés' } },
  { id: 'events', label: '🎉 Les surprises', type: 'many', list: { santa: 'Père Noël', alien: 'Alien', sheep: 'Moutons', disco: 'Disco', open: 'Frontière ouverte', tsunami: 'Tsunami', chase: 'Course-poursuite' } },
  { id: 'pace', label: '⏱️ Surprises toutes les…', type: 'one', list: { normal: '2 min environ', rare: '5 min environ', often: '1 min environ', crazy: '30 s environ' } },
  { id: 'exits', label: '💥 Ce qui arrive aux refusés', type: 'many', min: 1, list: { shrink: 'Rétréci', ice: 'Congelé', rocket: 'Fusée', spin: 'Toupie', stamp: 'Tamponné' } },
  { id: 'goal', label: '🎯 Objectif du live', type: 'one', list: { none: 'Aucun', accept50: '50 habitants', accept200: '200 habitants', accept500: '500 habitants', accept1000: '1000 habitants', refuse100: '100 refusés', jail25: '25 prisonniers' } },
  { id: 'length', label: '🏁 Fin du live', type: 'one', list: { none: 'Pas de fin', m30: '30 min', m60: '1 h', m90: '1 h 30', m120: '2 h' } },
  { id: 'music', label: '🎵 La musique', type: 'one', list: { normal: 'Normale', slow: 'Lente', fast: 'Rapide' } },
  { id: 'image', label: '🎞️ L’image', type: 'one', list: { normal: 'Normale', vivid: 'Très colorée', old: 'Vieux film', bw: 'Noir et blanc' } },
];
const first = (g) => (g.type === 'text' ? '' : g.type === 'many' ? Object.keys(g.list) : g.list.none ? 'none' : Object.keys(g.list)[0]);
export const defaults = () => Object.fromEntries(GROUPS.map((g) => [g.id, first(g)]));

/** Thèmes tout prêts : ce qui n'est pas cité reprend le réglage habituel. */
export const PRESETS = {
  classic: ['🛃', 'Classique', {}],
  pirates: ['🏴‍☠️', 'Pirates', { title: 'DOUANE DES PIRATES', officer: 'pirate', sky: 'storm', weather: 'rain', booth: 'black', events: ['tsunami', 'chase'], mood: 'strict' }],
  western: ['🤠', 'Far West', { title: 'DOUANE DU FAR WEST', officer: 'sherif', sky: 'sunset', ground: 'desert', booth: 'orange', events: ['chase', 'sheep'], pace: 'often' }],
  royal: ['👑', 'Royaume', { title: 'LA DOUANE DU ROI', cta: 'Sois poli avec le roi !', officer: 'roi', weather: 'petals', booth: 'purple', cars: 'gold', rule: 'polite' }],
  space: ['🚀', 'Espace', { title: 'DOUANE SPATIALE', officer: 'astronaute', sky: 'night', weather: 'stars', ground: 'moon', booth: 'black', cars: 'white', events: ['alien'], exits: ['rocket'] }],
  winter: ['❄️', 'Grand froid', { title: 'DOUANE GLACÉE', officer: 'viking', weather: 'snow', ground: 'snow', cars: 'blue', exits: ['ice'], events: ['santa', 'tsunami', 'sheep'] }],
  candy: ['🍭', 'Bonbon', { title: 'DOUANE EN SUCRE', officer: 'clown', sky: 'pink', ground: 'candy', booth: 'pink', cars: 'pink', mood: 'kind', events: ['disco', 'sheep', 'open'], image: 'vivid' }],
  magic: ['🔮', 'Nuit magique', { title: 'DOUANE DE MINUIT', officer: 'magicien', sky: 'night', weather: 'stars', booth: 'purple', mood: 'crazy', exits: ['shrink', 'spin'], music: 'slow' }],
  future: ['🤖', 'Futur', { title: 'DOUANE 3000', officer: 'robot', sky: 'night', booth: 'black', cars: 'white', drivers: 'costumes', events: ['alien', 'disco'], music: 'fast' }],
  farm: ['🐑', 'La ferme', { title: 'DOUANE DE LA FERME', officer: 'sherif', ground: 'autumn', booth: 'green', cars: 'red', rule: 'question', events: ['sheep', 'open', 'santa'], pace: 'often' }],
  movie: ['🎬', 'Vieux film', { title: 'LA DOUANE, LE FILM', officer: 'chef', sky: 'storm', weather: 'rain', booth: 'black', cars: 'black', image: 'bw', music: 'slow', events: ['santa', 'chase', 'sheep'] }],
  chaos: ['🔥', 'Chaos', { title: 'DOUANE EN FOLIE', officer: 'ninja', sky: 'red', weather: 'embers', ground: 'desert', booth: 'red', cars: 'black', drivers: 'costumes', mood: 'crazy', pace: 'crazy', music: 'fast' }],
};
export const preset = (id) => repair({ ...defaults(), ...PRESETS[id][2] });

/** Mélange au hasard ; ne touche ni aux textes, ni à l'objectif, ni à la durée. */
export function mix(ep, rand = Math.random) {
  const out = { ...ep };
  for (const g of GROUPS) {
    if (['title', 'cta', 'goal', 'length', 'image'].includes(g.id)) continue;
    const keys = Object.keys(g.list);
    if (g.type === 'one') out[g.id] = keys[Math.floor(rand() * keys.length)];
    else {
      const some = keys.filter(() => rand() < 0.6);
      out[g.id] = some.length ? some : keys;
    }
  }
  return out;
}
/** Mode aléatoire : un autre thème que `last`, avec une règle, une humeur et des couleurs tirées au sort. */
export function randomLive(ep, last, rand = Math.random) {
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const theme = pick(Object.keys(PRESETS).filter((id) => id !== 'classic' && id !== last));
  const m = mix(ep, rand);
  const out = { ...preset(theme), goal: ep.goal, length: ep.length };
  for (const id of ['rule', 'mood', 'booth', 'cars', 'drivers', 'music']) out[id] = m[id];
  if (out.rule !== 'none') out.cta = ''; // la phrase affichée est celle de la règle
  return { theme, ep: repair(out) };
}
/** Réglages relus du téléphone : tout ce qui n'existe pas ou plus reprend la valeur habituelle. */
export function repair(saved) {
  const ep = defaults();
  for (const g of GROUPS) {
    const v = saved?.[g.id];
    if (g.type === 'text') { if (typeof v === 'string') ep[g.id] = v.slice(0, g.max); }
    else if (g.type === 'many') { const known = Array.isArray(v) ? Object.keys(g.list).filter((k) => v.includes(k)) : []; if (known.length || (Array.isArray(v) && !g.min)) ep[g.id] = known; }
    else if (Object.hasOwn(g.list, v ?? '')) ep[g.id] = String(v);
  }
  return ep;
}

// --- Règle du live : la phrase affichée, ce qu'il faut écrire, la réponse à ceux qui l'oublient, et le même message corrigé (démo) ---
export const RULES = {
  polite: { cta: 'SOIS POLI OU TU NE PASSES PAS !', ok: (s) => POLITE.test(norm(s)), no: 'Et la politesse ? Refusé !', fix: (s) => `${s}, svp` },
  question: { cta: 'POSE UNE QUESTION AU DOUANIER !', ok: (s) => s.includes('?'), no: 'Je n’ai pas entendu de question. Refusé !', fix: (s) => `${s}, je peux passer ?` },
  long: { cta: 'RACONTE UNE LONGUE EXCUSE !', ok: (s) => s.trim().split(/\s+/).length >= 6, no: 'C’est trop court, racontez mieux. Refusé !', fix: (s) => `${s}, et c’est une très longue histoire` },
  emoji: { cta: 'METS UN EMOJI POUR PASSER !', ok: (s) => /\p{Extended_Pictographic}/u.test(s), no: 'Il manque un emoji. Refusé !', fix: (s) => `${s} 😊` },
  caps: { cta: 'ÉCRIS TOUT EN MAJUSCULES !', ok: (s) => /\p{L}{2}/u.test(s) && s === s.toUpperCase(), no: 'Plus fort, en majuscules ! Refusé !', fix: (s) => s.toUpperCase() },
};
export const breaksRule = (rule, text) => !!RULES[rule] && !RULES[rule].ok(text);

/** Objectif « accept200 » -> { stat, target, text }. */
export function goalOf(ep) {
  const [, stat, n] = /^([a-z]+?)(\d+)$/.exec(ep.goal) || [];
  return stat ? { stat, target: Number(n), text: GROUPS.find((g) => g.id === 'goal').list[ep.goal].toUpperCase() } : null;
}
