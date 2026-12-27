// Assemble la douane : chat -> file de voitures -> douanier -> tampon.
import '@fontsource/montserrat/latin-900.css';
import '../styles.css';
import './douane.css';
import { DEMO_NAMES, danceOf, handle, isRude, justDance, shuffled } from '../game.js';
import { Border, DEMO_REASONS, THANKS, SULKS, greetLine, isSmuggling, replyLine, town } from './game.js';
import { Presence, Vote, badge, bonus, numberOf, secretOf, stay, yesNo } from './chat.js';
import * as slot from './slot.js';
import { guestLook } from './heroes.js';
import { sheep } from './sheep.js';
import { reply } from './replies.js';
import { VOICE, CASTS, clips, variant } from './lines.js';
import { World, LANE } from './scene.js';
import { Car, LENGTH, curve, giantStamp } from './car.js';
import { configure, sfx, dance, say, prepare, guestSpeak, guestVoice, reaction, music, musicVolume, musicState } from '../audio.js';
import { initFx, updateFx, burst, rain, puff, particles, calm } from '../fx.js';
import { $, SPEED, sleep, clock, setText, bump, flash, slam, shout, DANCES, banner, hideBanner, during, fitStage } from '../stage.js';
import { setupLive } from '../live.js';

configure({ voice: VOICE, casts: CASTS, clips, root: '../', sounds: ['carin', 'carout', 'barrier', 'cage', 'wave', 'crush', 'chase', 'ufo', 'sheep', 'alien'] });
const SANTA_WAIT = 25 * 60;
const DEPUTY_WAIT = 10 * 60; // toutes les 10 minutes, une personne de la file devient douanier
const MODES = {
  santa: { time: 3 * 60, title: '🎅 LE PÈRE NOËL !', label: '🎅 LE PÈRE NOËL REPART DANS', color: 'red', voice: 'sHello' },
  open: { time: 60, title: '🎉 FRONTIÈRE OUVERTE !', label: '🎉 TOUT LE MONDE PASSE', color: 'green', voice: 'deOpen' },
  alien: { time: 80, title: '👽 INVASION ALIEN !', label: '👽 L’ALIEN REPART DANS', color: 'slimy', voice: 'daHello' },
  disco: { time: 70, title: '🪩 SOIRÉE DISCO !', label: '🪩 DANSE = TU PASSES', color: 'pink', voice: 'deDisco' },
  deputy: { time: 3 * 60, title: '👮 NOUVEAU DOUANIER !', label: '👮 SON SERVICE FINIT DANS', color: 'gold', voice: 'deDeputy' },
};
const eventGap = () => 80 + Math.random() * 50;
const VISIBLE = 4; // voitures modélisées derrière celle qui est contrôlée
const GAP = LENGTH + 0.9;
const TSUNAMI = 5; // voitures emportées par la petite vague des Super Chats
const VOTE_TIME = 10; // secondes pour écrire oui ou non
const LATE = 15; // un live a du retard : les « oui » et « non » tardifs ne deviennent pas des voitures

await document.fonts.load('900 20px Montserrat').catch(() => {});
const world = new World($('view'));
const game = new Border();
let time = 0;
const cars = new Set(); // { car: Car, tag: HTMLElement }
let front = null;
let beat = null;
let mode = null; // null ou une clé de MODES
let modeLeft = 0;
let nextSanta = SANTA_WAIT;
let nextDeputy = DEPUTY_WAIT;
let nextEvent = 60;
const drawSurprise = shuffled(['alien', 'sheep', 'disco', 'chase', 'open']);
let opening = ['alien', 'sheep']; // les nouveautés d'abord
const nextSurprise = () => opening.shift() || drawSurprise();
const now = () => Date.now() / 1000;
let presence = new Presence();
let vote = null; // vote du chat en cours
let lateUntil = 0; // jusqu'à cette heure, « oui » et « non » sont encore des votes
let nextVote = 3; // voitures avant le prochain vote
let deputy = null; // { name, rate, answer, misses } : spectateur qui tient la douane
let quiz = null; // { n, open } : combien de moutons ?
let level = 0; // niveau de la ville déjà fêté
const nextThanks = shuffled(THANKS);
const nextSulk = shuffled(SULKS);
const nextExit = shuffled(['shrink', 'ice', 'rocket', 'spin', 'stamp', 'balloon']);
const nextName = shuffled(DEMO_NAMES);
const nextReason = shuffled(DEMO_REASONS);

// --- Affichage ---
function refresh() {
  bump('n-accept', game.stats.accept);
  bump('n-refuse', game.stats.refuse);
  bump('n-jail', game.stats.jail);
  bump('n-wait', game.waiting.length);
  const [a, b] = $('nexts').querySelectorAll('span');
  $('nexts').hidden = !game.waiting.length;
  setText(a, game.waiting[0]?.name || '');
  setText(b, game.waiting[1]?.name || '');
  setText($('nexts').querySelector('b'), game.waiting.length > 2 ? `+${game.waiting.length - 2}` : '');
  $('streak').hidden = game.streak < 2;
  setText($('streak'), `🔥 SÉRIE ×${game.streak}`);
  const t = town(game.stats.accept);
  setText($('goal').querySelector('b'), t.name);
  setText($('goal').querySelector('span'), t.next ? `${game.stats.accept} / ${t.next}` : `${game.stats.accept}`);
  $('goal').style.setProperty('--k', t.next ? (game.stats.accept - t.from) / (t.next - t.from) : 1);
}
/** Boîte de dialogue en bas : blanche pour le conducteur, bleue pour le douanier. */
function talk(text, who = '', name = '') {
  const el = $('talk');
  el.hidden = true;
  $('santa').hidden = !!text;
  if (!text) return;
  el.className = who;
  setText(el.querySelector('small'), name);
  setText(el.querySelector('span'), text);
  el.classList.toggle('long', text.length > 60);
  void el.offsetWidth; // relance l'animation
  el.hidden = false;
}
const STAMPS = { accept: 'ACCEPTÉ', refuse: 'REFUSÉ', jail: 'PRISON' };
function stamp(verdict) {
  const el = $('ink');
  el.hidden = true;
  if (!verdict) return;
  el.className = verdict;
  el.textContent = STAMPS[verdict];
  void el.offsetWidth;
  el.hidden = false;
  sfx.stamp();
}
function card(guest) {
  if (guest) world.portrait($('portrait'), guest.car.car.driver.look);
  else $('portrait').getContext('2d').clearRect(0, 0, 160, 160);
  setText($('card-n'), guest ? `N° ${String(guest.number).padStart(4, '0')}` : '');
  setText($('card-name'), guest ? `${guest.name} ${guest.badge}` : 'En attente…');
  setText($('card-text'), guest ? `« ${guest.text} »` : 'Écris dans le chat pour passer !');
}
function shake(v) {
  if (!calm) world.shake = v;
}

// --- Voitures ---
function spawn(options, name = '', z = null) {
  const car = new Car(options);
  const tag = document.createElement('span');
  tag.className = 'tag';
  tag.textContent = name;
  tag.hidden = !name;
  $('labels').append(tag);
  const last = Math.min(0, ...[...cars].filter((p) => p.car.root.position.x > -1).map((p) => p.car.root.position.z));
  car.root.position.set(0, 0, z ?? Math.min(-46, last - GAP));
  world.scene.add(car.root);
  const p = { car, tag };
  cars.add(p);
  return p;
}
function remove(p) {
  world.scene.remove(p.car.root);
  p.tag.remove();
  cars.delete(p);
}
const leave = (p, points, options) => p.car.drive(points, { stop: false, ...options }).then(() => remove(p));
/** Demi-tour : la voiture prend l'autre voie et repart d'où elle vient. */
const U_TURN = [...curve([[0, 0], [-0.7, 0.9], [-2, 1.1], [LANE, -0.4], [LANE, -4]]), [LANE, -60]];

/** Choisit la voix du conducteur et demande la lecture de son message à l'avance. */
function getReady(guest) {
  if (guest.voice) return;
  const { look } = guest.car.car.driver;
  guest.voice = guestVoice(!!look.woman, look.odd);
  guest.audio = justDance(guest.raw) ? 'silence' : prepare(guest.text, guest.voice);
}
const newCar = (guest) => {
  const p = spawn({}, guest.name);
  if (guest.level || guest.first) p.tag.classList.add('vip');
  return p;
};
/** Fait avancer la file : chaque voiture roule jusqu'à sa place. */
function lineUp() {
  game.waiting.slice(0, VISIBLE).forEach((g, i) => {
    const fresh = !g.car;
    g.car ||= newCar(g);
    if (i === 0) getReady(g); // une seule voix d'avance : le serveur gratuit est petit
    if (g.car.slot === i) return;
    g.car.slot = i;
    const z = -GAP * (i + 1);
    // Un coupe-file se glisse dans la file : les autres reculent d'une place
    if (fresh && (g.level || g.first) && game.waiting[i + 1]?.car) g.car.car.root.position.set(-1.6, 0, z - 2);
    g.car.car.drive([[0, z]]);
  });
  // Voitures repoussées trop loin par un coupe-file : elles reviendront à leur tour
  game.waiting.slice(VISIBLE).forEach((g) => {
    if (!g.car) return;
    remove(g.car);
    g.car = null;
    g.voice = null;
  });
}

// --- Réglages gardés d'un live à l'autre ---
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, v) { try { localStorage.setItem(key, v); } catch { /* stockage bloqué */ } },
};
const secretWord = () => $('secret').value.trim();
const flood = () => Math.min(450, Math.max(20, Number($('flood').value) || 300)); // personnes en attente pour le tsunami géant

let lastPop = 0;
const usedSecret = new Map(); // pseudo -> dernière utilisation : pas plus d'une fois toutes les 2 minutes
/** Chaque message du chat = une voiture qui se présente à la douane, sauf les votes, réponses et commandes. */
function onMessage({ name: who, text, paid, fake = false }) {
  const name = handle(who);
  if (!fake && !paid && !String(text || '').trim()) return;
  if (!fake && name !== '@Toi') presence.dropFakes();
  presence.seen(name, now(), fake);
  if (!paid && answered(name, String(text || ''))) return;
  const rest = secretOf(text, secretWord()); // le mot secret n'est jamais affiché ni lu
  const first = rest !== null && now() - (usedSecret.get(name) || 0) > 120 / SPEED;
  if (first) usedSecret.set(name, now());
  const guest = game.add(who, rest ?? text ?? '', paid, first) || (rest !== null && game.add(who, 'Je connais le mot secret !', paid, first));
  if (!guest) return;
  guest.fake = fake;
  guest.secret = first;
  if (performance.now() - lastPop > 250) sfx.pop();
  lastPop = performance.now();
  if (!sweeping) lineUp();
  refresh();
}
/** Vote, ordre du spectateur douanier, réponse au jeu ou commande : vrai si le message n'est pas une voiture. */
function answered(name, text) {
  if (/^!(moi|temps|top)\b/i.test(text.trim())) {
    const place = game.waiting.findIndex((g) => g.name === name) + 1;
    slot.note(`${name} : ${stay(presence.timeOf(name, now()))} SUR LE LIVE, N° ${presence.rank(name, now())}${place ? `, ${place}${place === 1 ? 'er' : 'e'} DE LA FILE` : ''}`, 6);
    return true;
  }
  if (quiz) {
    const n = numberOf(text);
    if (n !== null) {
      if (n === quiz.n && quiz.open) sheepWin(name);
      return true;
    }
  }
  const yes = yesNo(text);
  if (yes === null) return false;
  if (deputy?.name === name && mode === 'deputy') {
    deputy.answer = yes;
    return true;
  }
  if (vote) {
    vote.add(name, yes);
    slot.votes(vote.yes, vote.no);
    return true;
  }
  return time < lateUntil;
}

// --- Grands titres ---
function showWin(title, text, cls) {
  $('win').className = cls;
  $('win').style.setProperty('--size', `${Math.min(15, 112 / Math.max(6, text.length))}cqw`);
  setText($('win').querySelector('small'), title);
  setText($('win').querySelector('b'), text);
  $('win').hidden = false;
}
function react(p, text) {
  p.tag.querySelector('.react')?.remove();
  const el = document.createElement('i');
  el.className = 'react';
  el.textContent = text;
  p.tag.append(el);
}

// --- Déroulé d'un contrôle ---
/** Le douanier parle ; `text` remplace dans sa boîte ce que dit sa voix. */
async function officerSay(line, text) {
  const id = variant(line);
  const o = world.officer;
  world.shot = 'officer';
  const who = { santa: 'PÈRE NOËL', alien: '👽 ALIEN', deputy: `👮 ${deputy?.name}` }[mode] || 'DOUANIER';
  talk(text ?? VOICE[id], 'officer', who);
  o.talking = true;
  await say(id, mode === 'alien' ? { robot: !id.startsWith('s'), rate: 1.12 } : mode === 'deputy' ? { rate: deputy.rate } : {});
  o.talking = false;
}
/** Même danse et même son que dans la vidéo : le conducteur, le douanier et toute la file. */
async function doDance(id) {
  if (DANCES[id]) shout(...DANCES[id]);
  world.shot = 'wide';
  beat = 0;
  await sleep(dance(id));
  beat = null;
  shout('');
}
async function gate(open) {
  if (world.open === open) return;
  world.open = open;
  if (!world.keepOpen) sfx.play('barrier', { vol: 0.8 });
}

// --- Départs des refusés : chacun son sort ---
const cloud = (car, kind, n, y = 0.3, down = 0) => {
  const { x, z } = car.root.position;
  puff(kind, n, ...world.project(x + (Math.random() - 0.5) * 1.6, y + car.alt, z + 1.4), down);
};
const EXITS = {
  async shrink({ car }) {
    shout('RÉTRÉCI !', 'violet');
    sfx.shrink();
    burst('confetti', 14, 0.4, 0.5);
    // Rétrécit par à-coups, comme dans un dessin animé
    await during(1.1, (k) => (car.size = 1 - 0.76 * k + Math.sin(k * 28) * 0.06 * (1 - k)));
    await sleep(0.45);
    return { speed: 5 };
  },
  async ice({ car }) {
    shout('CONGELÉ !', 'icy');
    sfx.ice();
    car.freeze();
    cloud(car, 'frost', 30, 1.2);
    await during(0.45, (k) => car.block.scale.set(1, k, 1));
    car.block.scale.setScalar(1);
    await sleep(0.8);
    return { speed: 6 };
  },
  async rocket({ car }) {
    shout('DÉCOLLAGE !', 'hot');
    sfx.rocket();
    car.addRocket();
    shake(0.5);
    await during(0.7, (k) => {
      car.rock = 0.05;
      car.pitch = -0.5 * k;
      cloud(car, 'smoke', 2);
    });
    await during(1.6, (k) => {
      car.alt = 15 * k * k;
      car.pitch = -0.5 - 0.8 * k;
      cloud(car, 'fire', 2, 0, 0.35);
      cloud(car, 'smoke', 1, -0.3, 0.2);
    });
    return null; // déjà partie
  },
  async spin({ car }) {
    shout('TOUPIE !', 'lime');
    sfx.spin();
    await during(0.9, (k) => {
      car.spin = 0.4 + k * 1.8;
      cloud(car, 'smoke', 1, 0.05);
    });
    return { speed: 8 };
  },
  async stamp({ car }) {
    shout('TAMPONNÉ !', 'crimson');
    const s = giantStamp();
    world.scene.add(s);
    s.position.set(0, 12, 0);
    await during(0.35, (k) => (s.position.y = 12 - 9.6 * k * k));
    sfx.play('crush', { vol: 1.1 }) || sfx.boom();
    shake(0.9);
    await during(0.12, (k) => {
      s.position.y = 2.4 - 1.95 * k;
      car.squash = 1 - 0.84 * k;
    });
    cloud(car, 'smoke', 24, 0.2);
    await sleep(0.55);
    await during(0.6, (k) => (s.position.y = 0.45 + 12 * k * k));
    world.scene.remove(s);
    await sleep(0.25);
    return { speed: 5 };
  },
  async balloon({ car }) {
    shout('BON VOL !', 'pinky');
    sfx.whoosh();
    car.addBalloons();
    await during(0.35, (k) => car.balloons.scale.setScalar(k));
    await during(2.6, (k) => {
      car.alt = 13 * k ** 2.2;
      car.pitch = Math.sin(k * 14) * 0.08;
      car.root.position.x = Math.sin(k * 7) * 0.9;
    });
    return null;
  },
  /** L'alien envoie sa soucoupe chercher la voiture. */
  async ufo({ car }) {
    const { ufo, beam } = world;
    shout('ENLEVÉ !', 'lime');
    sfx.play('ufo') || sfx.whoosh();
    world.busyUfo = ufo.visible = true;
    const home = ufo.position.clone();
    const above = home.clone().set(0, 6.3, 0.2);
    car.driver.pose = 'beg';
    await during(0.8, (k) => ufo.position.lerpVectors(home, above, k * (2 - k)));
    beam.visible = true;
    await during(1.7, (k) => {
      car.alt = 5.4 * k * k;
      car.spin = k * 1.3;
      car.size = 1 - 0.8 * k * k;
    });
    beam.visible = false;
    car.root.visible = false;
    await during(0.7, (k) => ufo.position.lerpVectors(above, home, k * k));
    world.busyUfo = false;
    ufo.visible = mode === 'alien';
    return null;
  },
};
async function jail(p) {
  const { car } = p;
  shout('EN PRISON !', 'steel');
  sfx.siren();
  car.addCage();
  await during(0.4, (k) => (car.cage.position.y = 10 * (1 - k * k)));
  sfx.play('cage', { vol: 1.1 }) || sfx.boom();
  shake(0.8);
  world.alarm = true;
  car.driver.pose = 'beg';
  await sleep(1.5);
  // La cage repart dans le ciel avec la voiture
  await during(1.4, (k) => {
    car.root.position.y = 13 * k * k;
    car.rock = 0.06;
  });
  world.alarm = false;
  world.setMode(mode);
  remove(p);
}

async function serve(guest) {
  front = guest.car ||= newCar(guest);
  const { car, tag } = front;
  const { driver } = car;
  getReady(guest);
  guest.badge = badge(presence.timeOf(guest.name, now()));
  guest.bonus = bonus(presence.timeOf(guest.name, now()));
  setText(tag, `${guest.badge} ${guest.name}`.trim());
  tag.classList.add('front');
  stamp(null);
  card(guest);
  $('win').hidden = true;
  sfx.play('carin', { vol: 0.6 });
  const arrive = car.drive([[0, 0]]);
  lineUp();
  refresh();
  gate(false);
  const perk = guest.secret ? 'deSecret' : guest.first ? 'dePass' : [null, 'dePass', 'deTsunami', 'deChief'][guest.level || 0];
  if (guest.level === 3) {
    world.setChief(guest.name);
    announce('👮 NOUVEAU CHEF !', 'gold');
    burst('confetti', 90);
  } else if (guest.secret) announce('🤫 MOT SECRET !', 'gold');
  else if (guest.level === 1 || guest.first) announce('🎟️ COUPE-FILE !', 'pink');
  await arrive;
  tag.classList.add('stopped'); // son pseudo est maintenant dans la boîte de dialogue
  await officerSay(perk && guest.level !== 2 ? perk : greetLine(mode, game.waiting.length));
  hideBanner();

  world.shot = 'driver';
  talk(guest.text, 'driver', `${guest.name} ${guest.badge}`);
  driver.talking = true;
  if (guest.audio === 'silence') await sleep(0.5);
  else await guestSpeak(guest.text, guest.voice, guest.audio);
  driver.talking = false;
  const moves = danceOf(guest.raw);
  if (moves) await doDance(moves);
  await sleep(0.2);
  talk(null);
  world.shot = 'officer';
  if (doubtful(guest)) {
    if (mode === 'deputy') await askDeputy(guest);
    else if (--nextVote <= 0 && presence.active(now()) >= 2) await askChat(guest);
  }
  await sleep(0.7);

  const verdict = game.decide(guest, mode);
  world.officer.pose = 'give'; // le bras s'abat avec le tampon
  stamp(verdict);
  setTimeout(() => (world.officer.pose = 'idle'), 700 / SPEED);
  if (verdict === 'accept') await accepted(guest);
  else {
    refresh();
    sfx.buzz();
    driver.mood = 'sad';
    if (verdict === 'refuse') sfx.aww();
    const text = guest.said || answer(verdict, guest.raw);
    await Promise.all([officerSay(guest.line || replyLine(verdict, guest.raw, mode), text), sleep(1.6)]);
    world.shot = 'wide';
    if (verdict === 'jail') {
      talk(null);
      stamp(null);
      await jail(front);
    } else await refused(guest, text);
    await sleep(0.4);
    shout('');
  }
  talk(null);
  stamp(null);
  front = null;
  world.shot = 'wide';
  if (verdict === 'accept' && guest.level >= 2) await tsunami();
}
const answer = (verdict, raw) => (mode === 'alien' ? 'Bip ! ' : '') + reply(verdict, raw);
/** Seules les vraies hésitations se votent : ni Super Chat, ni insulte, ni contrebande, ni danse. */
const doubtful = (g) => !g.level && !g.first && !slot.state().held && !isRude(g.raw) && !isSmuggling(g.raw) && !danceOf(g.raw) && mode !== 'open';
const demoOn = () => $('demo').checked;
/** Le chat décide : dix secondes pour écrire oui ou non, puis le temps que les derniers votes arrivent. */
async function askChat(guest) {
  nextVote = 5 + Math.floor(Math.random() * 4);
  vote = new Vote();
  lateUntil = Infinity;
  const mood = Math.random(); // démo : l'humeur du faux chat
  const crowd = (n) => { for (let i = 0; demoOn() && i < n; i++) answered(nextName(), Math.random() < mood ? 'oui' : 'non'); };
  slot.ask('IL PASSE ?', 'ÉCRIS OUI OU NON DANS LE CHAT', { bars: true });
  sfx.fanfare(1);
  slot.count(VOTE_TIME);
  const asked = officerSay('dvAsk').then(() => {
    world.shot = 'wide';
    talk(guest.text, 'driver', guest.name); // sa raison reste affichée pendant le vote
  });
  for (let s = VOTE_TIME; s > 0; s--) {
    slot.count(s);
    if (s <= 3) sfx.tick(1 - s / 4);
    await sleep(1);
    crowd(1 + Math.random() * 2);
  }
  await asked;
  slot.count('');
  slot.hint('ON COMPTE LES VOTES…');
  // Le chat arrive avec quelques secondes de retard : on attend que plus personne ne vote
  for (let waited = 0, calmFor = 0, n = vote.count; !demoOn() && waited < 10 && (calmFor < 3 || !n); waited += 0.5) {
    await sleep(0.5);
    calmFor = vote.count === n ? calmFor + 0.5 : 0;
    n = vote.count;
  }
  const { result, yes, no } = vote;
  vote = null;
  lateUntil = time + LATE;
  talk(null);
  if (result) {
    guest.forced = result;
    guest.line = result === 'accept' ? 'dvYes' : 'dvNo';
    guest.said = result === 'accept' ? `Le chat a dit oui, ${yes} à ${no} ! Passez !` : `Le chat a dit non, ${no} à ${yes} ! Refusé !`;
    slot.hint(result === 'accept' ? `LE CHAT DIT OUI, ${yes} À ${no} !` : `LE CHAT DIT NON, ${no} À ${yes} !`);
  } else {
    slot.hint(yes ? 'ÉGALITÉ ! LE DOUANIER DÉCIDE' : 'AUCUN VOTE, LE DOUANIER DÉCIDE');
    await officerSay('dvTie', yes ? 'Égalité ! Bon, c’est moi qui décide.' : undefined);
  }
  setTimeout(slot.close, 2500 / SPEED);
}
/** Le spectateur douanier écrit oui ou non ; après deux silences, on ne l'attend plus. */
async function askDeputy(guest) {
  if (deputy.misses >= 2) return;
  deputy.answer = null;
  slot.ask('👮 À TOI DE DÉCIDER !', `${deputy.name}, ÉCRIS OUI OU NON`);
  world.shot = 'wide';
  const said = say('ddAsk');
  for (let s = 14; s > 0 && deputy.answer === null; s--) {
    slot.count(s);
    await sleep(1);
    if (deputy.fake && s < 13) deputy.answer = Math.random() < 0.6;
  }
  await said;
  slot.close();
  if (deputy.answer === null) deputy.misses++;
  else {
    deputy.misses = 0;
    guest.forced = deputy.answer ? 'accept' : 'refuse';
  }
}
/** Accepté : la barrière se lève aussitôt, confettis, et la voiture entre en ville. */
async function accepted(guest) {
  const p = front;
  const { driver } = p.car;
  sfx.ding();
  await sleep(0.3);
  gate(true);
  driver.mood = 'happy';
  driver.pose = 'cheer';
  sfx.fanfare(1);
  burst('confetti', 60, 0.5, 0.3);
  rain('confetti', 2);
  const line = officerSay(guest.line || replyLine('accept', guest.raw, mode), guest.said || answer('accept', guest.raw));
  world.shot = 'wide';
  await Promise.all([line, sleep(2.4)]);
  const cry = reaction(guest.voice, true);
  react(p, cry?.text || nextThanks());
  sfx.play('carout', { vol: 0.6 });
  leave(p, [[0, 14]], { speed: 10, accel: 7 });
  await sleep(1);
  refresh();
  await sleep(0.4);
}
async function refused(guest, text) {
  const p = front;
  const id = mode === 'alien' ? 'ufo' : nextExit();
  // Sa voix annonce le sort pendant qu'il se produit ; sa réponse reste affichée
  const line = officerSay(`dx${id[0].toUpperCase()}${id.slice(1)}`, text);
  world.shot = 'wide';
  const [out] = await Promise.all([EXITS[id](p), line]);
  talk(null);
  if (!out) return remove(p);
  const cry = reaction(guest.voice, false);
  react(p, cry?.text || nextSulk());
  leave(p, U_TURN, { accel: 6, ...out });
  await sleep(1.5);
}

// --- Événements ---
function announce(title, cls) {
  banner(title, cls);
  sfx.whoosh();
  flash(0.6);
  shake(0.5);
}
async function startMode(id) {
  const m = MODES[id];
  if (id === 'deputy' && !(await hire())) return;
  if (id === 'alien') {
    // Le douanier grésille, disparaît dans un nuage vert… et c'est un alien qui en sort
    world.shot = 'officer';
    sfx.play('alien') || sfx.shrink();
    const at = world.guard.root.position;
    await during(1.2, (k) => {
      world.guard.root.position.x = 2.48 + Math.sin(k * 90) * 0.07;
      world.guard.root.scale.y = 1 + Math.sin(k * 40) * 0.12;
      puff('slime', 2, ...world.project(at.x + Math.random() - 0.5, at.y + 1 + Math.random(), at.z + 0.6), 0);
    });
    world.guard.root.position.x = 2.48;
    world.guard.root.scale.y = 1;
  }
  if (id !== 'deputy') announce(m.title, m.color);
  mode = id;
  modeLeft = m.time;
  world.setMode(id);
  if (id === 'deputy') {
    sfx.whoosh();
    flash(0.6);
    showWin('NOUVEAU DOUANIER !', deputy.name, 'landed t6');
    slam($('win').querySelector('b'));
  }
  if (id === 'open') sfx.play('barrier', { vol: 0.8 });
  sfx.fanfare(5);
  burst('confetti', 120);
  rain('confetti', 3);
  await Promise.all([id === 'deputy' ? sleep(2) : officerSay(m.voice), sleep(2.4)]);
  if (id === 'open' || id === 'disco') await doDance();
  $('win').hidden = true;
  hideBanner();
  talk(null);
}
/** Une personne de la file, au hasard, devient douanier. Faux si personne n'attend. */
async function hire() {
  const list = game.waiting.filter((g) => !g.level && !g.first);
  const guest = list[Math.floor(Math.random() * list.length)];
  if (!guest) return false;
  game.waiting.splice(game.waiting.indexOf(guest), 1);
  const look = guest.car?.car.driver.look || guestLook();
  if (guest.car) remove(guest.car);
  lineUp();
  refresh();
  deputy = { name: guest.name, fake: guest.fake, misses: 0, answer: null, rate: look.woman ? 1.2 : [0.88, 1.1][Math.floor(Math.random() * 2)] };
  world.setDeputy(look);
  await officerSay('deDeputy', `${guest.name} prend ma place !`);
  return true;
}
/** Fin d'un événement : l'invité salue, le douanier revient. */
async function endMode() {
  const was = mode;
  if (was === 'alien') await officerSay('daBye');
  mode = null;
  world.setMode(null);
  if (was === 'alien') puff('slime', 30, ...world.project(2.48, 1.6, 0.4), 0);
  if (was === 'deputy') {
    game.stats.accept++; // son service fini, il s'installe en ville
    await officerSay('deDeputyEnd', `Merci ${deputy.name} ! Je reprends mon poste.`);
    deputy = null;
  }
  refresh();
  talk(null);
  nextEvent = eventGap();
}
let sweeping = false;
let laneTaken = false; // des moutons sur l'autre voie
const laneBusy = () => laneTaken || [...cars].some((p) => p.car.root.position.x < -0.5);
/** La vague emporte les voitures qui attendent et les fait entrer en ville ; `giant` : toute la file, avec tous les pseudos. */
async function tsunami(giant = false) {
  const lucky = giant ? [...game.waiting] : game.waiting.slice(0, Math.min(TSUNAMI, VISIBLE)).filter((g) => g.car);
  if (!lucky.length) return;
  announce(giant ? '🌊 TSUNAMI GÉANT ! 🌊' : '🌊 TSUNAMI ! 🌊', 'sea');
  sweeping = true;
  sfx.play('wave') || sfx.whoosh();
  if (giant) sfx.siren();
  const { wave } = world;
  wave.visible = true;
  wave.scale.setScalar(giant ? 1.7 : 1);
  wave.position.z = -50;
  gate(true);
  const line = officerSay(giant ? 'deMega' : 'deTsunami');
  world.officer.pose = 'cheer';
  world.shot = 'wide';
  const floating = lucky.filter((g) => g.car);
  await during(giant ? 4.4 : 3.4, (k) => {
    wave.position.z = -50 + 66 * k;
    if (k > 0.3) hideBanner();
    if (giant) shake(0.25);
    for (const { car: p } of floating) {
      const { car } = p;
      if (car.root.position.z > wave.position.z + 1.5) continue;
      // Prise par la vague : la voiture surfe devant, ballottée
      car.path = [];
      car.root.position.z = wave.position.z + 1.6 + (p.slot % 2);
      car.root.position.x = [0, -1.5, 0.3, -2][p.slot % 4];
      car.alt = 1.5 + Math.sin(time * 7 + p.slot) * 0.3;
      car.rock = 0.16;
      car.driver.pose = 'cheer';
    }
    if (Math.random() < 0.4) puff('frost', giant ? 6 : 2, Math.random() * 100, 30 + k * 50);
  });
  await line;
  wave.visible = false;
  world.officer.pose = 'idle';
  talk(null);
  flash(1);
  shake(0.7);
  for (const g of floating) if (cars.has(g.car)) remove(g.car);
  const gone = new Set(lucky);
  game.waiting = game.waiting.filter((g) => !gone.has(g));
  game.stats.accept += lucky.length;
  sweeping = false;
  lineUp();
  refresh();
  showWin('TOUS ACCEPTÉS !', `+${lucky.length} HABITANTS`, `landed ${giant ? 't6' : 't3'}`);
  slam($('win').querySelector('b'));
  sfx.fanfare(giant ? 6 : 4);
  burst('confetti', giant ? 200 : 90);
  if (giant) {
    // Générique : chacun voit passer son pseudo
    rain('confetti', 6);
    const wall = $('names');
    wall.replaceChildren(...lucky.map((g) => Object.assign(document.createElement('span'), { textContent: g.name })));
    wall.hidden = false;
    const go = wall.animate([{ transform: 'translateY(100cqh)' }, { transform: 'translateY(-100%)' }], { duration: (7000 + lucky.length * 25) / SPEED });
    await Promise.all([go.finished, sleep(2).then(() => officerSay('deMega2'))]);
    wall.hidden = true;
    wall.replaceChildren();
    talk(null);
  } else await sleep(1.8);
  $('win').hidden = true;
  gate(false);
}
/** La ville change de taille : fête, puis frontière ouverte si rien d'autre n'est en cours. */
async function levelUp(t) {
  level = t.level;
  announce(`🏙️ ${t.name} !`, 'gold');
  sfx.fanfare(5);
  burst('confetti', 140);
  rain('confetti', 4);
  showWin('LA VILLE GRANDIT', `${game.stats.accept} HABITANTS`, 'landed t6');
  slam($('win').querySelector('b'));
  await Promise.all([officerSay('deLevel'), sleep(2.6)]);
  $('win').hidden = true;
  hideBanner();
  talk(null);
  if (!mode) await startMode('open');
}
/** Des moutons traversent : le premier qui écrit le bon nombre gagne un coupe-file. */
async function flock() {
  while (laneBusy()) await sleep(0.3);
  laneTaken = true;
  const n = 5 + Math.floor(Math.random() * 9);
  quiz = { n, open: true };
  announce('🐑 COMPTE LES MOUTONS !', 'green');
  slot.ask('🐑 COMBIEN DE MOUTONS ?', 'ÉCRIS LE NOMBRE DANS LE CHAT');
  sfx.play('sheep', { vol: 0.9 });
  const talked = officerSay('deSheep').then(() => {
    talk(null);
    world.shot = 'wide';
  });
  const herd = Array.from({ length: n }, (_, i) => {
    const s = sheep();
    s.position.set(LANE, 0, -26 - i * 2.1 - Math.random() * 0.5);
    world.scene.add(s);
    return s;
  });
  const far = 26 + n * 2.6 + 12;
  let bleat = 0.4;
  await during(far / 6.5, (k) => {
    if (k > 0.12) hideBanner();
    if (k > bleat) {
      bleat += 0.3;
      sfx.play('sheep', { vol: 0.6 });
    }
    herd.forEach((s, i) => {
      if (s.start === undefined) s.start = s.position.z;
      s.position.z = s.start + far * k;
      s.position.y = Math.abs(Math.sin(time * 7 + i * 1.3)) * 0.55;
      s.rotation.x = Math.cos(time * 7 + i * 1.3) * 0.14;
    });
  });
  herd.forEach((s) => world.scene.remove(s));
  laneTaken = false;
  await talked;
  // Le jeu reste ouvert pendant que les voitures reprennent : le chat a du retard
  const mine = quiz;
  if (demoOn()) setTimeout(() => quiz === mine && mine.open && sheepWin(nextName(), true), 4000 / SPEED);
  setTimeout(() => {
    if (quiz === mine && mine.open) endQuiz(`🐑 IL Y AVAIT ${n} MOUTONS !`);
  }, 18000 / SPEED);
}
function endQuiz(text) {
  if (quiz) quiz.open = false;
  slot.close();
  slot.note(text, 6);
  setTimeout(() => (quiz = null), (LATE * 1000) / SPEED); // les réponses en retard ne deviennent pas des voitures
}
let praise = false;
function sheepWin(name, fake = false) {
  endQuiz(`🐑 BRAVO ${name} : ${quiz.n} MOUTONS !`);
  praise = true;
  sfx.fanfare(3);
  burst('confetti', 60);
  const guest = game.add(name, 'J’ai bien compté les moutons !', null, true);
  if (!guest) return;
  guest.fake = fake;
  if (!sweeping) lineUp();
  refresh();
}
/** Course-poursuite : un voleur force la frontière, la police le rattrape. */
async function chase() {
  // La voie de gauche doit être libre : une voiture refusée y repart peut-être encore
  while (laneBusy()) await sleep(0.3);
  const make = (options) => {
    const p = spawn(options, '', -52);
    p.car.root.position.x = LANE;
    return p;
  };
  announce('🚨 COURSE-POURSUITE !', 'red');
  world.alarm = true;
  sfx.siren();
  await sleep(0.6);
  sfx.play('chase', { vol: 0.9 });
  const run = (options) => {
    const p = make(options);
    p.car.rock = 0.05;
    return leave(p, [[LANE, -30], [LANE + 0.5, -20], [LANE - 0.2, -10], [LANE + 0.6, 0], [LANE + 1, 14]], { speed: 21, accel: 40 });
  };
  const thief = run({ kind: 'robber', color: 0x23252b, look: { skin: '#e8b48a', shirt: '#f1f3f5', pants: '#16161c', shoes: '#16161c' } });
  const line = officerSay('deChase');
  await sleep(1.1);
  const cop = run({ kind: 'cop', color: 0xffffff, look: { skin: '#8d5524', shirt: '#2b4ec4', pants: '#14245c', shoes: '#111111' } });
  await Promise.all([thief, cop, line]);
  world.alarm = false;
  world.setMode(mode);
  hideBanner();
  talk(null);
  game.stats.jail++;
  refresh();
  showWin('BRAVO LA POLICE !', 'VOLEUR ATTRAPÉ', 'landed t4');
  slam($('win').querySelector('b'));
  sfx.play('cage', { vol: 1 });
  sfx.fanfare(4);
  burst('confetti', 90);
  await sleep(1.8);
  $('win').hidden = true;
}
const surprise = (id) => ({ tsunami, giant: () => tsunami(true), chase, sheep: flock })[id]?.() ?? startMode(id);
async function maybeEvent() {
  if (praise) {
    praise = false;
    await officerSay('deSheepWin');
    talk(null);
  }
  if (game.waiting.length >= flood()) await tsunami(true);
  const t = town(game.stats.accept);
  if (t.level > level) await levelUp(t);
  if (mode) {
    if (modeLeft > 0) return;
    await endMode();
  }
  if (slot.state().held) return; // un jeu est encore affiché
  if (nextDeputy <= 0 && game.waiting.length) {
    nextDeputy = DEPUTY_WAIT;
    await startMode('deputy');
  } else if (nextSanta <= 0) {
    nextSanta = SANTA_WAIT;
    await startMode('santa');
  } else if (nextEvent <= 0) {
    nextEvent = eventGap();
    await surprise(nextSurprise());
  }
}
async function run() {
  music('audio/musique-douane.mp3', [4, 4 + 163.70966]); // passage qui se répète à l'identique
  traffic();
  for (;;) {
    await maybeEvent().catch((e) => {
      console.error(e);
      sweeping = laneTaken = false;
    });
    const guest = game.next();
    if (!guest) {
      await sleep(0.25);
      continue;
    }
    try {
      await serve(guest);
    } catch (e) {
      console.error(e); // une voiture en erreur ne doit pas arrêter le live
      if (guest.car && cars.has(guest.car) && guest.car === front) remove(front);
      front = null;
      vote = null;
      if (!quiz?.open) slot.close();
      world.alarm = false;
      world.setMode(mode);
    }
    await sleep(0.3);
  }
}
/** De temps en temps, un habitant quitte la ville par l'autre voie, tant qu'elle est libre. */
async function traffic() {
  for (;;) {
    await sleep(9 + Math.random() * 8);
    const busy = world.alarm || sweeping || laneBusy() || world.officer.pose === 'give' || $('ink').hidden === false || $('shout').hidden === false;
    if (busy || document.hidden) continue;
    const p = spawn({}, '', 13);
    p.car.root.position.x = LANE;
    p.car.root.rotation.y = p.car.heading = Math.PI;
    leave(p, [[LANE, -60]], { speed: 13, accel: 30 });
  }
}

// --- Comptes à rebours ---
const left = (s) => clock(Math.max(0, Math.ceil(s)));
/** Ce qui arrive bientôt, à tour de rôle : une bonne raison de rester. */
function teasers() {
  const list = [`👮 NOUVEAU DOUANIER DANS ${left(nextDeputy)}`, `🎁 SURPRISE DANS ${left(nextEvent)}`];
  if (game.waiting.length >= flood() / 4) list.push(`🌊 TSUNAMI GÉANT : ${game.waiting.length} / ${flood()}`);
  if (nextSanta < 5 * 60) list.push(`🎅 LE PÈRE NOËL DANS ${left(nextSanta)}`);
  return list;
}
let saveIn = 10;
function tickEvents(dt) {
  nextSanta -= dt;
  nextDeputy -= dt;
  if (mode) modeLeft -= dt;
  else nextEvent -= dt;
  const list = teasers();
  setText($('santa'), mode ? `${MODES[mode].label} ${left(modeLeft)}` : list[Math.floor(time / 7) % list.length]);
  $('santa').className = `pill ${mode ? MODES[mode].color : 'blue'}`;
  slot.tick(dt);
  if ((saveIn -= dt) < 0) {
    saveIn = 15;
    save();
  }
}

// --- Le classement et les compteurs survivent à une page rechargée pendant le live ---
let saved = null; // lien du live en cours
function save() {
  if (saved) store.set('douane', JSON.stringify({ source: saved, at: now(), stats: game.stats, number: game.number, people: presence.save(now()) }));
}
addEventListener('pagehide', save);
function onStart(source) {
  if (source === saved) return;
  const fresh = saved === null;
  if (!fresh) save();
  saved = source;
  if (!source) return;
  let old = null;
  try { old = JSON.parse(store.get('douane')); } catch { /* sauvegarde illisible */ }
  const same = old?.source === source && now() - old.at < 3 * 3600;
  // Nouveau live : les faux spectateurs et les chiffres de l'essai disparaissent
  presence = new Presence();
  for (const g of game.waiting) if (g.fake && g.car) remove(g.car);
  game.waiting = game.waiting.filter((g) => !g.fake);
  game.stats = { ...game.stats, accept: 0, refuse: 0, jail: 0, ...(same && old.stats) };
  if (same) {
    presence.load(old.people);
    game.number = old.number;
  }
  game.streak = 0;
  level = town(game.stats.accept).level;
  lineUp();
  refresh();
}

// --- Boucle d'affichage ---
initFx($('fx'));
const watchSpeed = fitStage(world);
let last = performance.now();
function frame(at) {
  watchSpeed((at - last) / 1000);
  const dt = Math.min(0.1, ((at - last) / 1000) * SPEED);
  last = at;
  time += dt;
  if (beat !== null) beat += dt;
  if (live.started) tickEvents(dt);
  updateFx(dt);
  const groove = beat ?? (mode === 'disco' ? time : null);
  for (const p of cars) {
    p.car.update(dt, p === front ? beat : groove);
    const { z, y } = p.car.root.position;
    const [l, t] = world.project(p.car.x, p.car.top + y, z);
    p.tag.style.transform = `translate(${l}cqw, ${t}cqh) translate(-50%, -100%)`;
    // Au loin les pseudos se chevauchent : seuls les plus proches sont affichés
    p.tag.style.visibility = z < -GAP * 2.6 || z > 6 ? 'hidden' : '';
    p.tag.style.zIndex = Math.round(50 + z);
  }
  world.update(dt, time, world.officer.pose === 'idle' ? groove : beat);
  const boss = $('boss');
  boss.hidden = mode !== 'deputy';
  if (!boss.hidden) {
    setText(boss, `👮 ${deputy.name}`);
    const [l, t] = world.project(2.3, 3.5, -0.15);
    boss.style.transform = `translate(${l}cqw, ${t}cqh) translate(-60%, -100%)`;
  }
  requestAnimationFrame(frame);
}

// --- Réglages et chat ---
const live = setupLive({ run, onMessage, onStart, waiting: () => game.waiting.length, demo: () => ({ name: nextName(), text: nextReason(), fake: true }), api: '../' });
const nextTip = shuffled([
  '⏱️ ÉCRIS !MOI POUR VOIR TON TEMPS SUR LE LIVE',
  '👮 RESTE DANS LA FILE : TU PEUX DEVENIR DOUANIER',
  '🤫 UN MOT SECRET FAIT PASSER DEVANT TOUT LE MONDE',
  '⭐ PLUS TU RESTES, PLUS TU AS DE CHANCES DE PASSER',
  '🙏 DIS BONJOUR ET S’IL VOUS PLAÎT, ÇA AIDE !',
  '💃 ÉCRIS « 67 » OU « ALLÔ DOUDOU » POUR DANSER',
]);
const flooding = () => `🌊 À ${flood()} EN ATTENTE, UN TSUNAMI FAIT PASSER TOUT LE MONDE`;
slot.setup({
  tips: () => (Math.random() < 0.2 ? flooding() : nextTip()),
  pinned: () => $('pinned').checked,
  rank: () => presence.top(3, now()).filter((p) => p.time >= 60).map((p) => [p.name, stay(p.time)]),
});
const showGifts = () => ($('gifts').hidden = !$('showgifts').checked);
$('showgifts').addEventListener('change', showGifts);
// Options gardées d'un live à l'autre
for (const [id, key] of [['volume', 'musique'], ['secret', 'motsecret'], ['flood', 'tsunami']]) {
  $(id).value = store.get(key) ?? $(id).value;
  $(id).addEventListener('input', () => store.set(key, $(id).value));
}
$('pinned').checked = store.get('classement') === '1';
$('pinned').addEventListener('change', () => store.set('classement', $('pinned').checked ? '1' : ''));
const setVolume = () => musicVolume($('volume').value / 100);
$('volume').addEventListener('input', setVolume);
setVolume();

refresh();
card(null);
tickEvents(0);
requestAnimationFrame(frame);
window.game = {
  EXITS, game, world, cars, onMessage, slot, particles, musicState, surprise, startMode,
  get beat() { return beat; }, get front() { return front; }, get mode() { return mode; }, get deputy() { return deputy; }, get vote() { return vote; }, get quiz() { return quiz; }, get presence() { return presence; },
  endMode: () => (modeLeft = 0), voteNow: () => (nextVote = 1), skip: (s) => { nextDeputy -= s; nextSanta -= s; nextEvent -= s; },
};
