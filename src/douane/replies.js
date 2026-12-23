// Ce que le douanier écrit dans sa boîte : il reprend la raison du conducteur, puis répond.
// Sa voix dit en même temps une phrase enregistrée plus courte (lines.js), comme dans la vidéo.
import { clean, isRude, shuffled } from '../game.js';
import { theme } from './game.js';

const YES = {
  Fete: ['On sort les confettis. Entrez !', 'Gardez-moi une part de gâteau. Entrez !', 'La ville adore danser. Passez !'],
  Noel: ['Les rennes sont déjà garés. Entrez !', 'J’ai été sage, moi aussi. Passez !', 'Il manquait justement une étoile. Entrez !'],
  Famille: ['Faites-lui un bisou de la douane. Passez !', 'La famille, c’est sacré. Entrez !', 'J’ai une larme sous la casquette. Passez !'],
  Animal: ['Il a l’air plus sérieux que vous. Entrez !', 'Une caresse et la barrière se lève. Passez !', 'Ici, les animaux ont la priorité. Entrez !'],
  Manger: ['Mon ventre a déjà signé. Entrez !', 'Laissez-en un peu au guichet. Passez !', 'La ville a faim. Entrez vite !'],
  Travail: ['Enfin quelqu’un qui bosse. Entrez !', 'La ville avait besoin de vous. Passez !', 'Au boulot ! La barrière est levée !'],
  Sante: ['Pas une minute à perdre. Passez !', 'Respirez, c’est ouvert. Entrez !', 'Le docteur vous attend. Filez !'],
  Vacances: ['La plage est tout droit. Entrez !', 'Rapportez-moi un coquillage. Passez !', 'Sortez les lunettes de soleil. Entrez !'],
  Sport: ['Marquez un but pour la douane. Entrez !', 'Le stade est au bout de la rue. Passez !', 'Pas de hors-jeu ici. Entrez !'],
  Amour: ['Mon cœur de douanier a fondu. Entrez !', 'Il me faut un mouchoir. Passez !', 'L’amour n’a pas de barrière. Entrez !'],
  Danse: ['Même ma barrière bouge. Entrez !', 'Le guichet entier a dansé. Passez !', 'Quel rythme ! Entrez !'],
  Poli: ['Que c’est bien demandé. Entrez !', 'La politesse ouvre les barrières. Passez !', 'Vous, je vous aime bien. Entrez !'],
  autre: ['Ça me va. Entrez !', 'Pourquoi pas. Passez avant que je change d’avis !', 'Bizarre, mais ça me plaît. Entrez !', 'Tampon vert pour vous. Passez !', 'Je n’ai rien compris, mais entrez !'],
};
const NO = {
  Fete: ['La musique est trop forte. Refusé !', 'Vous n’avez pas apporté de chips. Refusé !'],
  Noel: ['Le Père Noël ne vous a pas sur sa liste. Refusé !', 'Revenez avec un traîneau. Refusé !'],
  Famille: ['J’ai appelé, personne ne répond. Refusé !', 'Personne ne vous attend ici. Refusé !'],
  Animal: ['Lui peut entrer, pas vous. Refusé !', 'Il n’a pas de passeport. Refusé !'],
  Manger: ['Il n’en reste plus une miette. Refusé !', 'Je suis au régime. Refusé !'],
  Travail: ['Le poste est déjà pris. Refusé !', 'Où est votre CV ? Refusé !'],
  Sante: ['Vous avez l’air en pleine forme. Refusé !', 'La salle d’attente est pleine. Refusé !'],
  Vacances: ['La plage est fermée. Refusé !', 'Il pleut toute la semaine. Refusé !'],
  Sport: ['Carton rouge. Refusé !', 'Vous êtes déjà essoufflé. Refusé !'],
  Amour: ['On m’a dit de ne pas ouvrir. Refusé !', 'Et les fleurs, elles sont où ? Refusé !'],
  Danse: ['Pas de billet de concert. Refusé !', 'Je préfère la valse. Refusé !'],
  Poli: ['Gentil, mais il manque une raison. Refusé !', 'Les bonnes manières ne suffisent pas. Refusé !'],
  autre: ['Ça sonne faux. Refusé !', 'J’ai déjà entendu mieux. Refusé !', 'Ma barrière dit non. Refusé !', 'Même mon tampon rigole. Refusé !', 'Et moi je suis astronaute. Refusé !'],
};
const JAIL = ['Mes menottes adorent. En prison !', 'Le coffre, tout de suite. En prison !', 'Vous l’avez dit tout haut ! En prison !'];

const bags = {};
const draw = (key, list) => (bags[key] ||= shuffled(list))();

const START = /^(bonjour|bonsoir|salut|coucou|hello|wesh|yo|stp|svp|merci|monsieur|madame|le douanier|s['’]il (vous|te) pla[iî]t|alors|euh+|bah|ben)(?![\p{L}'’])[\s,.!…-]*/iu;
const INTENT = /^(je (veux|viens|voudrais|vais|dois|peux)|j['’](aimerais|arrive)|c['’]?est|pour)(?![\p{L}'’])\s*(juste )?(pour )?/iu;
/** « Bonjour, je veux faire la fête !!! » -> « Faire la fête ? » ; vide si rien ne reste à citer. */
export function echo(text) {
  let t = clean(String(text)).replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '').replace(/\s+/g, ' ').trim();
  for (let was; was !== t; ) {
    was = t;
    t = t.replace(START, '');
  }
  t = t.split(/[,;:.!?…]/)[0].trim();
  const short = t.replace(INTENT, '');
  // « ma grand-mère » devient « votre grand-mère », sauf si le conducteur est cité mot pour mot (« J'ai mach ? »)
  const quote = /^(je |j['’])/i.test(short);
  if (!quote) t = short.replace(/(^|\s)(mon|ma)(?=\s)/gi, '$1votre').replace(/(^|\s)mes(?=\s)/gi, '$1vos');
  t = t.replace(/\s+(s['’]il (vous|te) pla[iî]t|svp|stp)$/i, '');
  if (t.length > 44) t = t.slice(0, 44).replace(/\s+\S*$/, '').replace(/(\s+(votre|vos|une?|des?|du|les?|la|et|à|au|aux))+$/i, '') + '…';
  if (!/[\p{L}\d]{2}/u.test(t)) return '';
  return `${t[0].toUpperCase()}${t.slice(1)} ? `;
}
/** Réponse écrite du douanier. */
export function reply(verdict, text) {
  if (verdict === 'jail') return isRude(text) ? 'On n’insulte pas un douanier. En prison !' : echo(text) + draw('jail', JAIL);
  const th = theme(text) || 'autre';
  const list = verdict === 'accept' ? YES : NO;
  return echo(text) + draw(verdict + th, list[th]);
}
export const THEMED = Object.keys(YES).filter((k) => k !== 'autre');
