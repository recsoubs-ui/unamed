// Assemble la douane : chat -> file de voitures -> douanier -> tampon.
import '@fontsource/montserrat/latin-900.css';
import '../styles.css';
import './douane.css';
import { danceOf, justDance, shuffled } from '../game.js';
import { Border, THANKS, SULKS, greetLine, replyLine } from './game.js';
import { reply } from './replies.js';
import { sheep } from './sheep.js';
import { VOICE, CASTS, clips, variant } from './lines.js';
import { World, LANE } from './scene.js';
import { Car, LENGTH, curve, giantStamp } from './car.js';
import { drawPortrait } from '../character.js';
import { configure, sfx, dance, say, prepare, guestSpeak, guestVoice, reaction, music, musicVolume, musicTempo, musicState, suspense, micState } from '../audio.js';
import { initFx, updateFx, burst, rain, puff, particles, calm } from '../fx.js';
import { $, SPEED, sleep, clock, setText, bump, flash, slam, shout, DANCES, banner, hideBanner, during, fitStage } from '../stage.js';
import { setupLive } from '../live.js';
import { setupMic } from '../mic.js';
import { setupChoices } from './choices.js';
import { GROUPS, RULES, breaksRule, defaults, goalOf, inSeason, pitch } from './episode.js';
import { USES_RULE, Wishes, createScene, outside } from './scenarios.js';
import { setupRegie } from './regie.js';
import { BOOTHS, CARS } from './themes.js';
import { COSTUMES } from './costumes.js';

configure({ voice: VOICE, casts: CASTS, clips, root: '../', sounds: ['carin', 'carout', 'barrier', 'cage', 'wave', 'crush', 'chase', 'ufo', 'sheep', 'alien'] });
const SANTA_WAIT = 10 * 60;
const MODES = {
  santa: { time: 5 * 60, title: '🎅 LE PÈRE NOËL !', label: '🎅 LE PÈRE NOËL REPART DANS', color: 'red', voice: 'sHello' },
  open: { time: 60, title: '🎉 FRONTIÈRE OUVERTE !', label: '🎉 TOUT LE MONDE PASSE', color: 'green', voice: 'deOpen' },
  alien: { time: 80, title: '👽 INVASION ALIEN !', label: '👽 L’ALIEN REPART DANS', color: 'slimy', voice: 'daHello' },
  disco: { time: 70, title: '🪩 SOIRÉE DISCO !', label: '🪩 DANSE = TU PASSES', color: 'pink', voice: 'deDisco' },
};
const PACES = { normal: [80, 50], rare: [270, 60], often: [45, 25], crazy: [22, 15], live: [490, 150] }; // attente entre deux surprises : [au moins, jusqu'à … de plus]
// « live » : 8 min 10 à 10 min 40, pour rester sous 12 min même si une voiture ou un vote est en cours
const eventGap = () => PACES[ep.pace][0] + Math.random() * PACES[ep.pace][1];
const VISIBLE = 5; // voitures modélisées derrière celle qui est contrôlée
const GAP = LENGTH + 0.9;
const TSUNAMI = 5; // voitures emportées par la petite vague
const FLOOD = 300; // personnes en attente qui déclenchent le tsunami géant

await document.fonts.load('900 20px Montserrat').catch(() => {});
const world = new World($('view'));
const game = new Border();
let ep = defaults(); // choix du panneau, voir episode.js
let time = 0;
const cars = new Set(); // { car: Car, tag: HTMLElement }
let front = null;
let beat = null;
let mode = null; // null ou une clé de MODES
let modeLeft = 0;
let nextSanta = SANTA_WAIT;
let nextEvent = eventGap();
let nextSurprise = null;
let goal = null; // { stat, target, text } tant qu'il n'est pas atteint
let scene = null; // scénario du live
let told = null; // son dernier résultat, affiché quelques secondes
let bannerKey = '';
let bannerUntil = 0;
let order = null; // surprise demandée par la régie
let lastEvent = null;
let endIn = Infinity; // secondes avant l'écran de fin
const nextThanks = shuffled(THANKS);
const nextSulk = shuffled(SULKS);
let nextExit = null;
const nextCostume = shuffled(Object.values(COSTUMES));
const any = (list) => list && list[Math.floor(Math.random() * list.length)];

// --- Affichage ---
function refresh() {
  bump('n-accept', game.stats.accept);
  bump('n-refuse', game.stats.refuse);
  bump('n-jail', game.stats.jail);
  bump('n-wait', game.waiting.length);
  $('nexts').hidden = !game.waiting.length;
  $('nexts').querySelectorAll('span').forEach((el, i) => setText(el, game.waiting[i]?.name || ''));
  $('streak').hidden = game.streak < 2;
  setText($('streak'), `🔥 SÉRIE ×${game.streak}`);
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
  drawPortrait($('portrait'), guest?.car.car.driver.look);
  setText($('card-n'), guest ? `N° ${String(guest.number).padStart(4, '0')}` : '');
  setText($('card-name'), guest?.name || 'En attente…');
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
  guest.voice = guestVoice(guest.car.car.driver.look.style === 'long' || Math.random() < 0.35);
  guest.audio = justDance(guest.raw) ? 'silence' : prepare(guest.text, guest.voice);
}
/** Voiture et conducteur selon les choix du live. */
const ride = () => ({ color: any(CARS[ep.cars]), ...(ep.drivers === 'costumes' && { look: nextCostume() }) });
const newCar = (guest) => {
  const p = spawn(ride(), guest.name);
  if (guest.level) p.tag.classList.add('vip');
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
    if (fresh && g.level && game.waiting[i + 1]?.car) g.car.car.root.position.set(-1.6, 0, z - 2);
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

let lastPop = 0;
/** Chaque message du chat = une voiture qui se présente à la douane. */
function onMessage({ name, text, paid }) {
  const guest = game.add(name, text, paid);
  if (!guest) return;
  if (performance.now() - lastPop > 250) sfx.pop();
  lastPop = performance.now();
  if (!sweeping) lineUp();
  refresh();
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
  talk(text ?? VOICE[id], 'officer', { santa: 'PÈRE NOËL', alien: '👽 ALIEN' }[mode] || COSTUMES[world.costume]?.name || 'DOUANIER');
  o.talking = true;
  await say(id, mode === 'alien' ? { rate: 1.12 } : {});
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

// --- Départs des refusés : cinq sorts, chacun son tour ---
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
};
/** L'alien envoie sa soucoupe chercher la voiture. */
async function abduct({ car }) {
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
}

async function jail(p, guest) {
  const { car } = p;
  shout('EN PRISON !', 'steel');
  sfx.siren();
  car.addCage();
  await during(0.4, (k) => (car.cage.position.y = 10 * (1 - k * k)));
  sfx.play('cage', { vol: 1.1 }) || sfx.boom();
  shake(0.8);
  world.alarm = true;
  car.driver.pose = 'beg';
  await sleep(1);
  // La cage s'envole jusqu'au ballon-prison, où le pseudo reste accroché avec les précédents
  world.balloon.visible = true;
  world.shot = 'sky';
  await during(1.3, (k) => {
    car.root.position.y = 13 * k * k;
    car.rock = 0.06;
  });
  world.alarm = false;
  world.setMode(mode);
  remove(p);
  shout('');
  $('stage').classList.add('sky');
  world.lockUp(guest.name, car.driver.look);
  sfx.play('cage', { vol: 1 }) || sfx.boom();
  showWin(guest.name, 'EN PRISON !', 'landed t3');
  await sleep(1.9);
  $('win').hidden = true;
  $('stage').classList.remove('sky');
  world.shot = 'wide';
  setTimeout(() => { if (world.shot !== 'sky') world.balloon.visible = false; }, 1200 / SPEED);
}

async function serve(guest) {
  front = guest.car ||= newCar(guest);
  const { car, tag } = front;
  const { driver } = car;
  getReady(guest);
  tag.classList.add('front');
  stamp(null);
  card(guest);
  $('win').hidden = true;
  sfx.play('carin', { vol: 0.6 });
  const arrive = car.drive([[0, 0]]);
  lineUp();
  refresh();
  gate(false);
  const perk = [null, 'dePass', 'deTsunami', 'deChief'][guest.level || 0];
  if (guest.level === 3) {
    world.setChief(guest.name);
    announce('👮 NOUVEAU CHEF !', 'gold');
    burst('confetti', 90);
  } else if (guest.level === 1) announce('🎟️ COUPE-FILE !', 'pink');
  // Il salue pendant que la voiture arrive : aucun temps mort entre deux conducteurs
  arrive.then(() => tag.classList.add('stopped')); // son pseudo est maintenant dans la boîte de dialogue
  await Promise.all([arrive, officerSay(perk && guest.level !== 2 ? perk : greetLine(mode, game.waiting.length))]);
  hideBanner();

  world.shot = 'driver';
  talk(guest.text, 'driver', guest.name);
  driver.talking = true;
  if (guest.audio === 'silence') await sleep(0.5);
  else await guestSpeak(guest.text, guest.voice, guest.audio);
  driver.talking = false;
  const moves = danceOf(guest.raw);
  if (moves) await doDance(moves);
  await sleep(0.2);
  talk(null);
  world.shot = 'officer';
  await suspense(0.6);

  await jury(guest);
  const verdict = game.decide(guest, mode);
  world.officer.pose = 'give'; // le bras s'abat avec le tampon
  stamp(verdict);
  game.scene?.after(guest, verdict);
  setTimeout(() => (world.officer.pose = 'idle'), 700 / SPEED);
  if (verdict === 'accept') await accepted(guest);
  else {
    refresh();
    driver.mood = 'sad';
    if (verdict === 'jail') sfx.boom(); // chaque verdict se reconnaît les yeux fermés
    else { sfx.buzz(); sfx.aww(); }
    const strict = !game.scene || USES_RULE.includes(game.scene.id);
    const text = guest.words || (verdict === 'refuse' && strict && breaksRule(ep.rule, guest.raw) ? RULES[ep.rule].no : answer(verdict, guest.raw));
    // Les voix de la prison parlent de contrebande : un verdict de scénario prend une voix de refus
    await Promise.all([officerSay(replyLine(guest.words ? 'refuse' : verdict, guest.raw, mode), text), sleep(1.3)]);
    world.shot = 'wide';
    if (verdict === 'jail') {
      talk(null);
      stamp(null);
      await jail(front, guest);
    } else await refused(guest, text);
    await sleep(0.2);
    shout('');
  }
  talk(null);
  stamp(null);
  front = null;
  world.shot = 'wide';
  if (verdict === 'accept' && guest.level >= 2) await tsunami();
}
/** Procès : la voiture attend le verdict du chat. */
async function jury(guest) {
  const s = game.scene;
  if (!s || outside(guest, mode) || !s.open(guest)) return;
  world.shot = 'wide';
  while (s === game.scene && s.poll) await sleep(0.2);
}
const answer = (verdict, raw) => (mode === 'alien' ? 'Bip ! ' : '') + reply(verdict, raw);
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
  const line = officerSay(replyLine('accept', guest.raw, mode), answer('accept', guest.raw));
  world.shot = 'wide';
  await Promise.all([line, sleep(1.8)]);
  const cry = reaction(guest.voice, true);
  react(p, cry?.text || nextThanks());
  sfx.play('carout', { vol: 0.6 });
  leave(p, [[0, 14]], { speed: 10, accel: 7 });
  await sleep(0.7);
  refresh();
  await sleep(0.2);
}
async function refused(guest, text) {
  const p = front;
  const id = mode === 'alien' ? 'ufo' : nextExit();
  // Sa voix annonce le sort pendant qu'il se produit ; sa réponse reste affichée
  const line = officerSay(`dx${id[0].toUpperCase()}${id.slice(1)}`, text);
  world.shot = 'wide';
  const [out] = await Promise.all([(id === 'ufo' ? abduct : EXITS[id])(p), line]);
  talk(null);
  if (!out) return remove(p);
  const cry = reaction(guest.voice, false);
  react(p, cry?.text || nextSulk());
  leave(p, U_TURN, { accel: 6, ...out });
  await sleep(1.1);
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
  announce(m.title, m.color);
  mode = id;
  modeLeft = m.time;
  world.setMode(id);
  if (id === 'open') sfx.play('barrier', { vol: 0.8 });
  sfx.fanfare(5);
  burst('confetti', 120);
  rain('confetti', 3);
  await Promise.all([officerSay(m.voice), sleep(2.4)]);
  if (id === 'open' || id === 'disco') await doDance();
  hideBanner();
  talk(null);
}
/** Fin d'un événement : l'invité s'en va, le douanier revient. */
async function endMode() {
  if (mode === 'alien') {
    await officerSay('daBye');
    talk(null);
    puff('slime', 30, ...world.project(2.48, 1.6, 0.4), 0);
  }
  mode = null;
  world.setMode(null);
  if (ep.pace !== 'live') nextEvent = eventGap();
}
let sweeping = false;
let laneTaken = false; // des moutons sur l'autre voie
const laneBusy = () => laneTaken || [...cars].some((p) => p.car.root.position.x < -0.5);
/** La vague emporte les voitures qui attendent et les fait entrer en ville ; `giant` : toute la file, avec tous les pseudos. */
async function tsunami(giant = false) {
  // Un Super Chat garde son tour : son message doit être lu et son nom affiché
  const lucky = (giant ? game.waiting : game.waiting.slice(0, Math.min(TSUNAMI, VISIBLE)).filter((g) => g.car)).filter((g) => !g.level);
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
/** Un troupeau traverse par l'autre voie ; le nombre de moutons est donné à la fin. */
async function flock() {
  while (laneBusy()) await sleep(0.3);
  laneTaken = true;
  const n = 5 + Math.floor(Math.random() * 9);
  announce('🐑 LES MOUTONS !', 'green');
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
  showWin('IL Y AVAIT', `${n} MOUTONS`, 'landed t3');
  slam($('win').querySelector('b'));
  sfx.fanfare(3);
  await sleep(2);
  $('win').hidden = true;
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
const EVENT_NAMES = GROUPS.find((g) => g.id === 'events').list;
const surprise = (id) => ({ tsunami, giant: () => tsunami(true), chase, sheep: flock })[id]?.() ?? startMode(id);
async function maybeEvent() {
  if (game.waiting.length >= FLOOD) await tsunami(true);
  if (order) {
    const id = order;
    order = null;
    if (mode) await endMode();
    lastEvent = id;
    return surprise(id);
  }
  if (mode) {
    if (modeLeft > 0) return;
    await endMode();
  }
  if (endIn <= 0) return finale();
  if (goal && game.stats[goal.stat] >= goal.target) return goalReached();
  if (ep.pace === 'live') return chosenEvent();
  if (nextSanta <= 0) {
    nextSanta = SANTA_WAIT + MODES.santa.time;
    await startMode('santa');
  } else if (nextEvent <= 0 && nextSurprise) {
    nextEvent = eventGap();
    await surprise(nextSurprise());
  }
}
/** Surprise du mode « 8 à 12 min » : la plus réclamée dans le chat. Sans vrai message depuis la dernière, elle attend. */
async function chosenEvent() {
  if (nextEvent > 0) return;
  // Sans file, le tsunami n'a personne à emporter
  const pick = game.wishes.pick(ep.events.filter((id) => id !== 'tsunami' || game.waiting.length), lastEvent);
  if (!pick) return;
  nextEvent = eventGap();
  lastEvent = pick.id;
  if (pick.fans) {
    showWin('CHOISI PAR LE CHAT', `${EVENT_NAMES[pick.id].toUpperCase()} ×${pick.fans}`, 'landed t4');
    sfx.fanfare(3);
    await sleep(1.8);
    $('win').hidden = true;
  }
  await surprise(pick.id);
}
async function goalReached() {
  const { text } = goal;
  goal = null;
  announce('🎯 OBJECTIF ATTEINT !', 'gold');
  sfx.fanfare(6);
  burst('confetti', 200);
  rain('confetti', 6);
  await sleep(1.6);
  hideBanner();
  showWin('BRAVO LE CHAT !', text, 'landed t6');
  slam($('win').querySelector('b'));
  await doDance();
  await sleep(1.5);
  $('win').hidden = true;
}
/** Fin du live : toute la file passe, puis les résultats restent une minute à l'écran. */
async function finale() {
  endIn = Infinity;
  while (game.waiting[0]?.level) await serve(game.next()); // les Super Chats d'abord : la vague ne les emporte pas
  announce('🏁 DERNIÈRE VAGUE !', 'gold');
  await sleep(2);
  hideBanner();
  await tsunami(true);
  const { accept, refuse, jail: caught } = game.stats;
  setText($('end').querySelector('p'), `${accept} habitants\n${refuse} refusés\n${caught} en prison`);
  $('end').hidden = false;
  sfx.fanfare(6);
  burst('confetti', 200);
  rain('confetti', 12);
  await sleep(60);
  $('end').hidden = true;
}
async function run() {
  music('audio/musique-douane.mp3', [4, 4 + 163.70966]); // passage qui se répète à l'identique
  traffic();
  for (;;) {
    await maybeEvent().catch((e) => {
      console.error(e);
      sweeping = laneTaken = false;
    });
    const guest = game.scene?.blocked(game, mode) ? null : game.next();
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
      $('stage').classList.remove('sky');
      world.alarm = false;
      world.setMode(mode);
    }
    await sleep(0.1);
  }
}
/** De temps en temps, un habitant quitte la ville par l'autre voie, tant qu'elle est libre. */
async function traffic() {
  for (;;) {
    await sleep(9 + Math.random() * 8);
    const busy = world.alarm || sweeping || laneBusy() || world.officer.pose === 'give' || $('ink').hidden === false || $('shout').hidden === false;
    if (busy || document.hidden) continue;
    const p = spawn(ride(), '', 13);
    p.car.root.position.x = LANE;
    p.car.root.rotation.y = p.car.heading = Math.PI;
    leave(p, [[LANE, -60]], { speed: 13, accel: 30 });
  }
}

// --- Comptes à rebours ---
function tickEvents(dt) {
  const byChat = ep.pace === 'live';
  const santa = ep.events.includes('santa') && !byChat;
  if (santa) nextSanta -= dt;
  endIn -= dt;
  if (mode) modeLeft -= dt;
  if (!mode || byChat) nextEvent -= dt;
  tickScene(dt);
  const left = (s) => clock(Math.max(0, Math.ceil(s)));
  // Une seule pastille : les annonces s'y relaient
  const news = [
    goal && `🎯 ${game.stats[goal.stat]} SUR ${goal.text}`,
    endIn < Infinity && `🏁 FIN DU LIVE DANS ${left(endIn)}`,
    santa && `🎅 LE PÈRE NOËL ARRIVE DANS ${left(nextSanta)}`,
    !byChat && nextSurprise && `🎁 SURPRISE DANS ${left(nextEvent)}`,
    byChat && ep.events.length && (nextEvent > 0 ? `🎁 SURPRISE DANS ${left(nextEvent)}` : '🎁 ÉCRIS POUR LANCER LA SURPRISE'),
    byChat && ep.events.length && `🎁 ÉCRIS ${ep.events.map((id) => WISH_WORDS[id]).join(', ')}`,
  ].filter(Boolean);
  setText($('santa'), mode ? `${MODES[mode].label} ${left(modeLeft)}` : news[Math.floor(time / 7) % news.length] || '');
  $('santa').className = `pill ${mode ? MODES[mode].color : 'blue'}`;
  $('santa').style.visibility = mode || news.length ? '' : 'hidden';
}

// --- Scénario du live ---
const WISH_WORDS = { santa: 'NOËL', alien: 'ALIEN', sheep: 'MOUTON', disco: 'DISCO', open: 'OUVRE', tsunami: 'VAGUE', chase: 'POLICE' };
/** Mis en pause quand tu décides au téléphone ou pendant une émission du panel. */
const held = () => !!game.anime || $('stage').classList.contains('emission');
function tickScene(dt) {
  game.scene = held() ? null : scene;
  $('stage').classList.toggle('scene', !!game.scene);
  if (!game.scene) {
    $('scene').hidden = true;
    return;
  }
  if (mode !== 'open' && !sweeping) scene.tick(dt, game);
  for (const n of scene.news.splice(0)) {
    told = { ...n, until: time + 7 };
    if (n.good) { sfx.fanfare(3); burst('confetti', 60); } else sfx.buzz();
    if (n.freed) { game.stats.jail -= n.freed; game.stats.accept += n.freed; refresh(); }
    if (n.boss) dress();
  }
  if (told && time > told.until) told = null;
  const v = scene.view();
  const box = $('scene');
  const [head, rule, bars, note, command] = box.children;
  box.className = told ? (told.good ? 'good' : 'bad') : '';
  setText(head, `${scene.icon} ${scene.title}${v.left && !told ? `  ⏱ ${v.left} s` : ''}`);
  setText(rule, (told ? told.title : v.rule).replace(/ ([:!?])/g, '\u00a0$1')); // le « : » ne part pas seul à la ligne
  setText(note, told ? told.text : v.late ? 'PERSONNE N’A VOTÉ : LE JEU T’ATTEND' : v.note || '');
  setText(command, v.command);
  // Bannière passagère : quelques secondes à chaque nouvelle commande ou nouveau résultat
  const banner = `${scene.title}|${v.command}|${told?.title || ''}`;
  if (banner !== bannerKey) {
    bannerKey = banner;
    bannerUntil = time + 7;
  }
  box.hidden = time > bannerUntil;
  const list = told ? [] : v.bars || [];
  const key = JSON.stringify(list);
  if (bars.dataset.key === key) return;
  bars.dataset.key = key;
  const most = Math.max(0, ...list.map((b) => b.n));
  bars.replaceChildren(...list.map((b, i) => {
    const el = document.createElement('span');
    el.className = b.n && b.n === most ? 'top' : '';
    el.append(Object.assign(document.createElement('i'), { textContent: list.length === 3 || scene.id === 'contrebande' ? `${i + 1}. ${b.label}` : b.label }), Object.assign(document.createElement('b'), { textContent: b.n }));
    return el;
  }));
}
/** Douanier et humeur : ceux du live, ou ceux que le chat vient d'élire. */
function dress() {
  const { officer, mood } = scene?.boss || ep;
  game.choices = { mood, rule: ep.rule };
  world.dress({ ...ep, officer });
}
/** Commandes de la régie, à l'écran ou depuis la télécommande. Renvoie l'état du live. */
function regie({ start, stop } = {}) {
  if (Object.hasOwn(EVENT_NAMES, start ?? '')) order = start;
  if (stop) { order = null; modeLeft = 0; }
  return { ...pitch(ep), scenario: scene ? scene.title : '', held: !!scene && held(), events: EVENT_NAMES, live: ep.events, mode, order, next: ep.events.length ? Math.max(0, Math.round(nextEvent)) : null };
}

// --- Boucle d'affichage ---
initFx($('fx'));
const watchSpeed = fitStage(world);
let last = performance.now();
function frame(now) {
  watchSpeed((now - last) / 1000);
  const dt = Math.min(0.1, ((now - last) / 1000) * SPEED);
  last = now;
  time += dt;
  if (beat !== null) beat += dt;
  if (live.started) tickEvents(dt);
  updateFx(dt);
  const groove = beat ?? (mode === 'disco' ? time : null); // en soirée disco, toute la file danse
  for (const p of cars) {
    p.car.update(dt, p === front ? beat : groove);
    const { z, y } = p.car.root.position;
    const [l, t] = world.project(p.car.x, p.car.top + y, z);
    p.tag.style.transform = `translate(${l}cqw, ${t}cqh) translate(-50%, -100%)`;
    // Au loin les pseudos se chevauchent : seuls les plus proches sont affichés
    p.tag.style.visibility = z < -GAP * 3.6 || z > 6 ? 'hidden' : '';
    p.tag.style.zIndex = Math.round(50 + z);
  }
  world.update(dt, time, world.officer.pose === 'idle' ? groove : beat);
  requestAnimationFrame(frame);
}

// --- Choix du live ---
const ASK = $('cta').innerHTML;
const ruler = document.createElement('canvas').getContext('2d');
/** Texte au choix : plus il est long, plus il est petit, pour tenir sur une ligne. */
function headline(el, text, size) {
  el.textContent = text;
  ruler.font = '900 100px Montserrat, sans-serif';
  el.style.fontSize = text ? `${Math.min(size, (7600 - text.length * 30) / ruler.measureText(text).width)}cqw` : '';
}
function applyEpisode(next) {
  const old = ep;
  ep = { ...next, events: inSeason(next.events) };
  const changed = (k) => String(old[k]) !== String(ep[k]);
  headline($('title'), ep.title.trim().toUpperCase() || 'PASSE LA DOUANE', 6.6);
  const ask = ep.cta.trim().toUpperCase(); // sinon la consigne fixe
  headline($('cta'), ask, 6.4);
  if (!ask) $('cta').innerHTML = ASK;
  $('stage').style.setProperty('--navy', `#${BOOTHS[ep.booth][1].toString(16).padStart(6, '0')}`);
  $('view').className = ep.image;
  if (changed('scenario')) {
    scene = createScene(ep.scenario, { officers: GROUPS.find((g) => g.id === 'officer').list });
    told = null;
  }
  dress();
  $('stage').classList.toggle('ruled', ep.rule !== 'none' && USES_RULE.includes(ep.scenario));
  musicTempo({ slow: 0.86, fast: 1.14 }[ep.music] || 1);
  const events = ep.events.filter((id) => id !== 'santa');
  if (!nextSurprise || changed('events')) nextSurprise = events.length ? shuffled(events) : null;
  if (!nextExit || changed('exits')) nextExit = shuffled(ep.exits);
  if (changed('pace')) nextEvent = eventGap();
  if (changed('goal')) {
    goal = goalOf(ep);
    if (goal && game.stats[goal.stat] >= goal.target) goal = null; // déjà dépassé
  }
  if (changed('length')) endIn = Number(ep.length.slice(1)) * 60 || Infinity;
}
game.wishes = new Wishes();
const choices = setupChoices(applyEpisode);
applyEpisode(choices.ep);
setupMic();

// --- Réglages et chat ---
const live = setupLive({ run, onMessage, onLive: choices.newLive, onWait: choices.prepare, api: '../' });
const showGifts = () => ($('gifts').hidden = !$('showgifts').checked);
$('showgifts').addEventListener('change', showGifts);
// Volume de la musique, gardé d'un live à l'autre
try { $('volume').value = localStorage.getItem('musique') ?? 50; } catch { /* stockage bloqué */ }
const setVolume = () => musicVolume($('volume').value / 100);
$('volume').addEventListener('input', () => {
  setVolume();
  try { localStorage.setItem('musique', $('volume').value); } catch { /* stockage bloqué */ }
});
setVolume();

setupRegie(regie);
refresh();
card(null);
tickEvents(0);
requestAnimationFrame(frame);
window.game = { EXITS, game, world, cars, onMessage, get beat() { return beat; }, get front() { return front; }, get mode() { return mode; }, particles, musicState, micState, get ep() { return ep; }, get scene() { return scene; }, regie, set nextEvent(s) { nextEvent = s; }, set endIn(s) { endIn = s; }, surprise, startMode, endMode: () => (modeLeft = 0), forceExit: (id) => { const e = EXITS[id]; for (const k in EXITS) EXITS[k] = e; } };
