// Ce que le douanier écrit dans sa boîte : il reprend la raison du conducteur, puis répond.
// Sa voix dit en même temps une phrase enregistrée plus courte (lines.js), comme dans la vidéo.
import { clean, isRude, shuffled } from '../game.js';
import { theme } from './game.js';

const YES = {
  Fete: ['On sort les confettis. Entrez !', 'Gardez-moi une part de gâteau. Entrez !', 'La ville adore danser. Passez !', 'Mettez le son plus fort. Entrez !', 'Je garde la voiture, allez danser. Passez !', 'Il manquait un invité. Entrez !'],
  Noel: ['Les rennes sont déjà garés. Entrez !', 'J’ai été sage, moi aussi. Passez !', 'Il manquait justement une étoile. Entrez !', 'Le sapin clignote déjà. Entrez !', 'Gardez-moi un chocolat. Passez !', 'Attention aux lutins sur la route. Entrez !'],
  Famille: ['Faites-lui un bisou de la douane. Passez !', 'La famille, c’est sacré. Entrez !', 'J’ai une larme sous la casquette. Passez !', 'On n’attend plus que vous à table. Entrez !', 'Appelez-les, vous arrivez. Passez !', 'Un câlin vaut un tampon. Entrez !'],
  Animal: ['Il a l’air plus sérieux que vous. Entrez !', 'Une caresse et la barrière se lève. Passez !', 'Ici, les animaux ont la priorité. Entrez !', 'Attachez-lui sa ceinture. Passez !', 'C’est lui qui conduit mieux. Entrez !', 'Il m’a fait les yeux doux. Passez !'],
  Manger: ['Mon ventre a déjà signé. Entrez !', 'Laissez-en un peu au guichet. Passez !', 'La ville a faim. Entrez vite !', 'J’ai senti ça depuis hier. Entrez !', 'Deux parts pour la douane. Passez !', 'On ne laisse pas refroidir ça. Entrez !'],
  Travail: ['Enfin quelqu’un qui bosse. Entrez !', 'La ville avait besoin de vous. Passez !', 'Au boulot ! La barrière est levée !', 'Premier jour, premier tampon. Entrez !', 'Ne soyez pas en retard. Passez !', 'Le maire va être ravi. Entrez !'],
  Sante: ['Pas une minute à perdre. Passez !', 'Respirez, c’est ouvert. Entrez !', 'Le docteur vous attend. Filez !', 'Prenez soin de vous. Entrez !', 'La voie est libre jusqu’au docteur. Passez !', 'Bon courage ! Entrez !'],
  Vacances: ['La plage est tout droit. Entrez !', 'Rapportez-moi un coquillage. Passez !', 'Sortez les lunettes de soleil. Entrez !', 'Mettez de la crème solaire. Passez !', 'Envoyez-moi une carte postale. Entrez !', 'Je pars avec vous ? Bon… Passez !'],
  Sport: ['Marquez un but pour la douane. Entrez !', 'Le stade est au bout de la rue. Passez !', 'Pas de hors-jeu ici. Entrez !', 'Échauffez-vous bien. Entrez !', 'Je veux un autographe après. Passez !', 'Trois points pour vous. Entrez !'],
  Amour: ['Mon cœur de douanier a fondu. Entrez !', 'Il me faut un mouchoir. Passez !', 'L’amour n’a pas de barrière. Entrez !', 'Je tiens la chandelle. Passez !', 'Invitez-moi au mariage. Entrez !', 'Vite, avant qu’il ne soit trop tard. Passez !'],
  Danse: ['Même ma barrière bouge. Entrez !', 'Le guichet entier a dansé. Passez !', 'Quel rythme ! Entrez !', 'Je m’entraîne ce soir. Entrez !', 'Le meilleur danseur du jour. Passez !', 'Encore une fois, pour le chef. Entrez !'],
  Poli: ['Que c’est bien demandé. Entrez !', 'La politesse ouvre les barrières. Passez !', 'Vous, je vous aime bien. Entrez !', 'Ma maman vous adorerait. Entrez !', 'Prenez exemple, vous derrière. Passez !', 'On n’entend plus ça souvent. Entrez !'],
  Jeu: ['Niveau suivant débloqué. Entrez !', 'Le wifi est excellent ici. Passez !', 'Je prends la deuxième manette. Entrez !', 'Code de triche accepté. Passez !'],
  Ecole: ['La cloche sonne, courez. Passez !', 'Dix sur dix pour la réponse. Entrez !', 'La maîtresse vous attend. Filez !', 'Révisez bien vos tables. Entrez !'],
  Argent: ['Les commerçants vont vous aimer. Entrez !', 'Rangez ça, on nous regarde. Passez !', 'Offrez-vous un burger. Entrez !', 'Pas de pourboire, juste un sourire. Passez !'],
  Star: ['Ma nièce est votre première fan. Entrez !', 'Tapis rouge pour vous. Passez !', 'Un selfie et c’est bon. Entrez !', 'Les paparazzis sont à gauche. Passez !'],
  Toilettes: ['Vite, deuxième porte à droite. Passez !', 'Courez, ne me remerciez pas. Entrez !', 'Priorité absolue. Filez !', 'Il reste du papier, promis. Entrez !'],
  autre: ['Ça me va. Entrez !', 'Pourquoi pas. Passez avant que je change d’avis !', 'Bizarre, mais ça me plaît. Entrez !', 'Tampon vert pour vous. Passez !', 'Je n’ai rien compris, mais entrez !', 'J’ai connu pire aujourd’hui. Entrez !', 'Vous avez de la chance, je suis de bonne humeur. Passez !', 'Le tampon a glissé. Entrez !', 'Raison étrange, voiture propre. Passez !', 'Mon chef ne regarde pas. Entrez vite !', 'Je dirai que je n’ai rien vu. Passez !', 'Ça mérite une médaille. Entrez !', 'Vous m’avez fait sourire. Passez !', 'Il fallait oser. Entrez !', 'Bon, d’accord, mais juste une fois. Passez !'],
};
const NO = {
  Fete: ['La musique est trop forte. Refusé !', 'Vous n’avez pas apporté de chips. Refusé !', 'Les voisins ont déjà porté plainte. Refusé !', 'Je n’étais pas invité. Refusé !', 'La fête est finie depuis hier. Refusé !'],
  Noel: ['Le Père Noël ne vous a pas sur sa liste. Refusé !', 'Revenez avec un traîneau. Refusé !', 'Les rennes sont en grève. Refusé !', 'Le sapin a perdu ses épines. Refusé !', 'Noël, c’est 24 heures par an. Refusé !'],
  Famille: ['J’ai appelé, personne ne répond. Refusé !', 'Personne ne vous attend ici. Refusé !', 'Ils m’ont dit de faire comme si. Refusé !', 'Votre photo de famille est floue. Refusé !', 'Ils sont partis en week-end. Refusé !'],
  Animal: ['Lui peut entrer, pas vous. Refusé !', 'Il n’a pas de passeport. Refusé !', 'Il a mangé mon tampon. Refusé !', 'Je suis allergique aux poils. Refusé !', 'Il m’a regardé de travers. Refusé !'],
  Manger: ['Il n’en reste plus une miette. Refusé !', 'Je suis au régime. Refusé !', 'Ça manque de sel. Refusé !', 'J’ai déjà mangé, désolé. Refusé !', 'Vous ne m’avez rien laissé. Refusé !'],
  Travail: ['Le poste est déjà pris. Refusé !', 'Où est votre CV ? Refusé !', 'Le patron ne vous connaît pas. Refusé !', 'Aujourd’hui, c’est férié. Refusé !', 'Votre cravate est de travers. Refusé !'],
  Sante: ['Vous avez l’air en pleine forme. Refusé !', 'La salle d’attente est pleine. Refusé !', 'Une tisane et ça ira mieux. Refusé !', 'Le docteur est en vacances. Refusé !', 'Vous conduisez trop bien pour un malade. Refusé !'],
  Vacances: ['La plage est fermée. Refusé !', 'Il pleut toute la semaine. Refusé !', 'Et vos tongs, elles sont où ? Refusé !', 'L’hôtel est complet. Refusé !', 'Moi aussi, j’en voudrais. Refusé !'],
  Sport: ['Carton rouge. Refusé !', 'Vous êtes déjà essoufflé. Refusé !', 'Le match est reporté. Refusé !', 'L’arbitre, ici, c’est moi. Refusé !', 'Montrez-moi dix pompes d’abord. Refusé !'],
  Amour: ['On m’a dit de ne pas ouvrir. Refusé !', 'Et les fleurs, elles sont où ? Refusé !', 'Envoyez plutôt une lettre. Refusé !', 'Vous avez du persil entre les dents. Refusé !', 'Mon cœur est en panne. Refusé !'],
  Danse: ['Pas de billet de concert. Refusé !', 'Je préfère la valse. Refusé !', 'Vous m’avez marché sur le pied. Refusé !', 'Le jury dit quatre sur dix. Refusé !', 'Trop de style pour ma ville. Refusé !'],
  Poli: ['Gentil, mais il manque une raison. Refusé !', 'Les bonnes manières ne suffisent pas. Refusé !', 'Joli bonjour, au revoir. Refusé !', 'Merci à vous, et bonne route. Refusé !', 'Dites-moi plutôt pourquoi. Refusé !'],
  Jeu: ['Partie terminée. Refusé !', 'Vous n’avez plus de vies. Refusé !', 'Le serveur est complet. Refusé !', 'Finissez vos devoirs d’abord. Refusé !'],
  Ecole: ['C’est dimanche. Refusé !', 'Il manque un mot des parents. Refusé !', 'Zéro pointé. Refusé !', 'Vous copiez sur la voiture de devant. Refusé !'],
  Argent: ['Mon tampon n’est pas à vendre. Refusé !', 'Ces billets sentent le Monopoly. Refusé !', 'Donnez-en plutôt aux voisins. Refusé !', 'Je préfère les chocolats. Refusé !'],
  Star: ['Jamais entendu parler. Refusé !', 'Vos fans font trop de bruit. Refusé !', 'Votre photo est meilleure que vous. Refusé !', 'Seulement trois abonnés ? Refusé !'],
  Toilettes: ['Il fallait y penser avant. Refusé !', 'Elles sont en panne. Refusé !', 'Il y a un buisson derrière vous. Refusé !', 'Serrez les dents. Refusé !'],
  autre: ['Ça sonne faux. Refusé !', 'J’ai déjà entendu mieux. Refusé !', 'Ma barrière dit non. Refusé !', 'Même mon tampon rigole. Refusé !', 'Et moi je suis astronaute. Refusé !', 'Mon stylo a cessé d’écrire. Refusé !', 'Votre plaque ne me revient pas. Refusé !', 'Vous avez rougi en parlant. Refusé !', 'Mon petit doigt dit non. Refusé !', 'C’est l’heure de ma pause. Refusé !', 'Essayez la frontière d’à côté. Refusé !', 'J’ai lancé une pièce, perdu. Refusé !', 'Je n’ai pas compris la fin. Refusé !', 'Ça se voit que vous inventez. Refusé !', 'Demandez à mon chef, il dort. Refusé !'],
};
const JAIL = ['Mes menottes adorent. En prison !', 'Le coffre, tout de suite. En prison !', 'Vous l’avez dit tout haut ! En prison !', 'Mon chien a tout senti. En prison !', 'Au moins, vous êtes honnête. En prison !', 'La cellule trois est libre. En prison !', 'Je préviens la police tout de suite. En prison !'];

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
