// Assemble tout : chat -> file d'attente -> riche -> verdict.
import '@fontsource/montserrat/latin-900.css';
import './styles.css';
import { Game, PRIZES, DEMO_NAMES, DEMO_EXCUSES, THANKS, SULKS, danceOf, justDance, greetLine, replyLine, shuffled } from './game.js';
import { VOICE, CASTS } from './lines.js';
import { World, SPOT } from './scene.js';
import { Character, randomLook, drawPortrait } from './character.js';
import { configure, sfx, dance, say, prepare, guestSpeak, guestVoice, reaction } from './audio.js';
import { initFx, updateFx, burst, rain, puff, particles, calm } from './fx.js';
import { $, SPEED, sleep, clock, setText, bump, flash, slam, shout, DANCES, banner, hideBanner, during, fitStage } from './stage.js';
import { setupLive } from './live.js';

configure({ voice: VOICE, casts: CASTS });
const SANTA_WAIT = 10 * 60;
// Événements : modes qui durent (secondes) et surprises ponctuelles
const MODES = {
  santa: { time: 5 * 60, title: '🎅 LE PÈRE NOËL !', label: '🎅 LE PÈRE NOËL REPART DANS', color: 'red' },
  gold: { time: 60, title: '⭐ HEURE DORÉE : GAINS ×2', label: '⭐ GAINS ×2 ENCORE', color: 'gold', voice: 'eDoree' },
  party: { time: 60, title: '🎂 TOUT LE MONDE GAGNE !', label: '🎂 TOUT LE MONDE GAGNE', color: 'pink', voice: 'eFete' },
};
const eventGap = () => 80 + Math.random() * 50;
const VISIBLE = 3; // personnages modélisés derrière celui qui parle

await document.fonts.load('900 20px Montserrat').catch(() => {});
const world = new World($('view'));
const game = new Game();
let time = 0;
const people = new Set(); // { c: Character, tag: HTMLElement }
let front = null;
let beat = null;
let mode = null; // null | 'santa' | 'gold' | 'party'
let modeLeft = 0;
let nextSanta = SANTA_WAIT;
let nextEvent = eventGap();
const nextSurprise = shuffled(['gold', 'money', 'party', 'thief']);
const nextThanks = shuffled(THANKS);
const nextSulk = shuffled(SULKS);
const nextExit = shuffled(['shrink', 'ice', 'rocket', 'spin']);
const nextName = shuffled(DEMO_NAMES);
const nextExcuse = shuffled(DEMO_EXCUSES);
const euros = (n) => `${n.toLocaleString('fr-FR').replace(/\s/g, ' ')} €`;

// --- Affichage ---
function refresh() {
  bump('n-accept', game.stats.accept);
  bump('n-refuse', game.stats.refuse);
  bump('n-remark', game.stats.remark);
  bump('n-wait', game.waiting.length);
  const [a, b] = $('nexts').querySelectorAll('span');
  $('nexts').hidden = !game.waiting.length;
  setText(a, game.waiting[0]?.name || '');
  setText(b, game.waiting[1]?.name || '');
  setText($('nexts').querySelector('b'), game.waiting.length > 2 ? `+${game.waiting.length - 2}` : '');
  $('streak').hidden = game.streak < 2;
  setText($('streak'), `🔥 SÉRIE ×${game.streak}`);
}
const portrait = (look) => drawPortrait($('portrait'), look);
/** Bulle au-dessus de celui qui parle ; `who` = personnage 3D, `name` = pseudo affiché. */
let speaker = null;
function bubble(text, who = world.host, name = '') {
  const el = $('bubble');
  el.hidden = true;
  speaker = null;
  front?.tag.classList.toggle('talk', !!text && who === front.c);
  if (!text) return;
  speaker = who;
  setText(el.querySelector('small'), name);
  setText(el.querySelector('span'), text);
  el.classList.toggle('long', text.length > 60);
  void el.offsetWidth; // relance l'animation
  el.hidden = false;
  placeBubble();
}
function placeBubble() {
  if (!speaker) return;
  const el = $('bubble');
  const { x, z } = speaker.root.position;
  const [px, py] = world.project(x, speaker === world.host ? 3.35 : speaker.top, z);
  const w = (el.offsetWidth / $('stage').clientWidth) * 100;
  const left = Math.min(97 - w, Math.max(3, px - w / 2));
  el.style.left = `${left}cqw`;
  // Jamais sous les compteurs, même si le texte est long
  const h = (el.offsetHeight / $('stage').clientHeight) * 100;
  el.style.bottom = `${100 - Math.max(20.2 + h, py - 2.6)}cqh`;
  el.style.setProperty('--tail', `${Math.min(88, Math.max(12, ((px - left) / w) * 100))}%`);
}
function stamp(verdict) {
  const el = $('stamp');
  el.hidden = true;
  if (!verdict) return;
  el.className = verdict;
  el.textContent = { accept: 'ACCEPTÉ', refuse: 'DEHORS', remark: 'REMARQUE' }[verdict];
  void el.offsetWidth;
  el.hidden = false;
  sfx.stamp();
}

// --- Personnages ---
function spawn(guest) {
  const c = new Character(randomLook());
  const tag = document.createElement('span');
  tag.className = 'tag';
  tag.textContent = guest.name;
  $('labels').append(tag);
  c.root.position.set(SPOT.entry[0], 0, SPOT.entry[1]);
  world.scene.add(c.root);
  const p = { c, tag };
  people.add(p);
  return p;
}
function leave(p, points, speed) {
  p.tag.classList.remove('front');
  p.c.walkTo(points, speed).then(() => remove(p));
}
function remove(p) {
  world.scene.remove(p.c.root);
  p.tag.remove();
  people.delete(p);
}
/** Choisit la voix du visiteur et demande la lecture de son message à l'avance. */
function getReady(guest) {
  if (guest.voice) return;
  guest.voice = guestVoice(guest.person.c.look.style === 'long' || Math.random() < 0.35);
  guest.audio = justDance(guest.raw) ? 'silence' : prepare(guest.text, guest.voice);
}
/** Fait avancer la file : chacun marche vers sa place. */
function lineUp() {
  game.waiting.slice(0, VISIBLE).forEach((g, i) => {
    g.person ||= spawn(g);
    if (i === 0) getReady(g); // une seule voix d'avance : le serveur gratuit est petit
    if (g.person.slot === i) return;
    g.person.slot = i;
    g.person.c.yaw = Math.PI / 2 - 0.5;
    g.person.c.walkTo([SPOT.queue[i]]);
  });
}

let lastPop = 0;
/** Chaque message du chat = un personnage qui vient demander de l'argent. */
function onMessage({ name, text }) {
  if (!game.add(name, text)) return;
  if (performance.now() - lastPop > 250) sfx.pop();
  lastPop = performance.now();
  lineUp();
  refresh();
}

// --- Effets ---
function shake(v) {
  if (!calm) world.shake = v;
}
let shownTotal = 0;
function tickTotal(dt) {
  if (shownTotal === game.total) return;
  const gap = game.total - shownTotal;
  shownTotal = gap < 5 ? game.total : shownTotal + Math.ceil(gap * Math.min(1, dt * 5));
  setText($('total'), euros(shownTotal));
}
const TITLES = ['', '', 'BIEN JOUÉ !', 'GROS GAIN !', 'ÉNORME !', 'LÉGENDAIRE !', '💎 JACKPOT 💎'];
function showWin(title, amount, cls) {
  const text = amount ? euros(amount) : '';
  $('win').className = cls;
  $('win').style.setProperty('--size', `${Math.min(17, 112 / Math.max(5, text.length))}cqw`);
  setText($('win').querySelector('small'), title);
  setText($('win').querySelector('b'), text);
  $('win').hidden = false;
}
/** Roulette qui ralentit, puis le montant s'écrase à l'écran. Plus c'est gros, plus ça explose. */
async function reveal(prize, guest) {
  const { c } = guest.person;
  const { tier, base, mult, amount } = prize;
  const steps = 12 + tier * 2;
  for (let i = 0; i < steps; i++) {
    showWin('COMBIEN ?', PRIZES[(i * 3 + tier + 1) % PRIZES.length][0], '');
    sfx.tick(i / steps);
    await sleep(0.04 + 0.16 * (i / steps) ** 2.5);
  }
  await sleep(0.2);
  const big = $('win').querySelector('b');
  showWin(TITLES[tier], base, `landed t${tier}`);
  slam(big);
  sfx.boom();
  sfx.cash();
  sfx.fanfare(tier);
  c.pose = 'cheer';
  c.wad.visible = true;
  world.shot = 'wide';
  world.throwMoney(c, 10 + tier * 5);
  burst('coin', 10 + tier * 14);
  if (tier >= 2) burst('bill', tier * 9);
  if (tier >= 3) {
    burst('confetti', tier * 22);
    flash(0.35 + tier * 0.08);
    world.zoom = 1;
    for (const p of people) if (p !== front) p.c.pose = 'cheer';
  }
  shake(0.25 + tier * 0.13);
  if (tier >= 5) rain('mix', tier === 6 ? 6 : 2.5);
  if (tier === 6) beat = 0; // jackpot : tout le monde danse
  await say(`a${base}`);
  if (mult > 1) {
    showWin('⭐ ×2 ⭐', amount, `landed t${Math.max(3, tier)}`);
    slam(big, 3);
    sfx.boom();
    sfx.fanfare(Math.min(6, tier + 2));
    burst('coin', 50);
    shake(0.6);
    await sleep(0.9);
  }
  await sleep(0.5 + tier * 0.3);
  if (tier === 6) beat = null;
  for (const p of people) if (p !== front) p.c.pose = 'idle';
  $('win').hidden = true;
}
function react(p, text) {
  const el = document.createElement('i');
  el.className = 'react';
  el.textContent = text;
  p.tag.append(el);
}

// --- Déroulé d'une demande ---
async function hostSay(id) {
  const host = world.host;
  world.shot = 'host';
  bubble(VOICE[id], host);
  host.talking = true;
  await say(id);
  host.talking = false;
}
/** Même danse et même son que dans la vidéo : le visiteur, le riche et toute la file. */
async function doDance(id) {
  if (DANCES[id]) {
    shout(...DANCES[id]);
    bubble(null);
    if (front) front.c.yaw = 0.35; // danse face à la caméra
  }
  world.shot = 'wide';
  beat = 0;
  await sleep(dance(id));
  beat = null;
  if (front) front.c.yaw = Math.PI / 2 + 0.1;
  shout('');
}

// --- Départs des refusés : quatre sorts, chacun son tour ---
const cloud = (c, kind, n, y = 0.2, down = 0) => {
  const { x, z } = c.root.position;
  puff(kind, n, ...world.project(x, y + c.alt, z), down);
};
const WAY_OUT = [[-2, 1.1], [-4.8, 1.1]]; // par la gauche, devant la file
const EXITS = {
  async shrink(p) {
    shout('RÉTRÉCI !', 'violet');
    sfx.shrink();
    burst('confetti', 14, 0.4, 0.5);
    // Rétrécit par à-coups, comme dans un dessin animé
    await during(1.1, (k) => (p.c.size = 1 - 0.8 * k + Math.sin(k * 28) * 0.06 * (1 - k)));
    await sleep(0.45);
    leave(p, WAY_OUT, 1.9);
  },
  async ice(p) {
    shout('CONGELÉ !', 'icy');
    sfx.ice();
    p.c.freeze();
    cloud(p.c, 'frost', 30, 1.2);
    await during(0.45, (k) => p.c.block.scale.set(1, k, 1));
    p.c.block.scale.setScalar(1);
    await sleep(0.8);
    leave(p, WAY_OUT, 2.6); // le bloc glisse, sans marcher
  },
  async rocket(p) {
    shout('DÉCOLLAGE !', 'hot');
    sfx.rocket();
    p.c.addRocket();
    shake(0.5);
    const { x } = p.c.root.position;
    await during(0.7, () => {
      p.c.root.position.x = x + (Math.random() - 0.5) * 0.06;
      cloud(p.c, 'smoke', 2, 0.1);
    });
    p.c.root.position.x = x;
    await during(1.5, (k) => {
      p.c.alt = 9 * k * k;
      cloud(p.c, 'fire', 2, 0, 0.35);
      cloud(p.c, 'smoke', 1, -0.3, 0.2);
    });
    remove(p);
  },
  async spin(p) {
    shout('TOUPIE !', 'lime');
    sfx.spin();
    p.c.spin = 1;
    await during(0.8, (k) => {
      p.c.spin = 1 + k * 3;
      cloud(p.c, 'smoke', 1, 0.05);
    });
    leave(p, [[-0.4, 1.3], [-2.4, 0.9], [-5, 1.3]], 3.6);
    await sleep(0.8);
  },
};
async function serve(guest) {
  front = guest.person ||= spawn(guest);
  const { c, tag } = front;
  getReady(guest);
  sfx.steps();
  tag.classList.add('front');
  stamp(null);
  portrait(c.look);
  setText($('card-n'), `N° ${guest.number}`);
  setText($('card-name'), guest.name);
  setText($('card-text'), '…');
  $('win').hidden = true;
  c.yaw = Math.PI / 2 + 0.1;
  const walk = c.walkTo([SPOT.front]);
  lineUp();
  refresh();
  await Promise.all([walk, hostSay(greetLine(mode))]);

  world.shot = 'guest';
  bubble(guest.text, c, guest.name);
  setText($('card-text'), `« ${guest.text} »`);
  c.pose = 'beg';
  c.talking = true;
  if (guest.audio === 'silence') await sleep(0.5);
  else await guestSpeak(guest.text, guest.voice, guest.audio);
  c.talking = false;
  c.pose = 'idle';
  const moves = danceOf(guest.raw);
  if (moves) await doDance(moves);
  await sleep(moves ? 0.3 : 0.9);
  bubble(null);
  world.shot = 'host';
  await sleep(0.5);

  const verdict = game.decide(guest, mode);
  stamp(verdict);
  refresh();
  if (verdict === 'accept') {
    sfx.ding();
    c.mood = 'happy';
    await hostSay(replyLine(verdict, guest.raw, mode));
    const host = world.host;
    host.pose = 'give';
    bubble(null);
    stamp(null);
    await reveal(game.prize(mode), guest);
    host.pose = 'idle';
    c.pose = 'idle';
    const cry = reaction(guest.voice, true);
    react(front, cry?.text || nextThanks());
    if (cry) await Promise.race([cry.end, sleep(1.2)]);
    // Repart content par la droite, derrière le bureau
    leave(front, [[-0.9, -2.6], [2.2, -3], [5, -2.6]], 2.6);
  } else {
    sfx.buzz();
    sfx.aww();
    c.mood = 'sad';
    await Promise.all([hostSay(replyLine(verdict, guest.raw, mode)), sleep(1.4)]);
    c.pose = 'sad';
    bubble(null);
    stamp(null);
    const cry = reaction(guest.voice, false);
    react(front, cry?.text || nextSulk());
    world.shot = 'wide';
    if (cry) await Promise.race([cry.end, sleep(1.1)]);
    front.tag.querySelector('.react')?.remove();
    await EXITS[nextExit()](front);
    await sleep(0.5);
    shout('');
  }
  bubble(null);
  front = null;
  world.shot = 'wide';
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
  announce(m.title, m.color);
  mode = id;
  modeLeft = m.time;
  world.setMode(id);
  sfx.fanfare(5);
  burst('confetti', 120);
  rain(id === 'gold' ? 'coin' : 'confetti', 3);
  await Promise.all([hostSay(m.voice || 'sHello'), sleep(2.4)]);
  if (id === 'party') await doDance();
  hideBanner();
  bubble(null);
}
/** Pluie de billets : toute la file gagne 100 €. */
async function moneyRain() {
  announce('💸 PLUIE DE BILLETS 💸', 'green');
  rain('bill', 6);
  const crowd = [...people];
  for (const p of crowd) Object.assign(p.c, { pose: 'cheer', mood: 'happy' });
  await hostSay('ePluie');
  bubble(null);
  hideBanner();
  if (crowd.length) {
    showWin('CADEAU POUR TOUTE LA FILE', 100, 'landed t3');
    slam($('win').querySelector('b'));
    sfx.boom();
    sfx.fanfare(3);
    game.total += 100 * crowd.length;
  }
  for (let i = 0; i < 5; i++) {
    sfx.cash();
    burst('coin', 12, 0.15 + Math.random() * 0.7, 0.5);
    await sleep(0.7);
  }
  $('win').hidden = true;
  for (const p of crowd) p.c.pose = 'idle';
}
/** Braquage : un voleur file avec un sac, la police le poursuit et rapporte l'argent. */
async function robbery() {
  const make = (kind, look) => {
    const c = new Character(look, { kind });
    c.root.position.set(6, 0, -2.4);
    world.scene.add(c.root);
    const p = { c, tag: document.createElement('span') };
    people.add(p);
    return p;
  };
  const route = [[2.6, -2.2], [2.1, 1.1], [-4.6, 1.2]];
  announce('🚨 BRAQUAGE ! 🚨', 'red');
  world.alarm = true;
  sfx.siren();
  const thief = make('robber', { skin: '#e8b48a', shirt: '#f1f3f5', pants: '#16161c', shoes: '#16161c' });
  const run1 = thief.c.walkTo(route, 4.4);
  world.host.pose = 'cheer'; // bras en l'air
  await hostSay('eVoleur');
  bubble(null);
  hideBanner();
  const cop = make('cop', { skin: '#8d5524', shirt: '#2b4ec4', pants: '#14245c', shoes: '#111111' });
  const run2 = cop.c.walkTo(route, 5.2);
  const drop = setInterval(() => burst('bill', 4, 0.5, 0.6), 260 / SPEED);
  await Promise.all([run1, run2]);
  clearInterval(drop);
  for (const p of [thief, cop]) {
    world.scene.remove(p.c.root);
    people.delete(p);
  }
  world.alarm = false;
  world.setMode(mode);
  world.host.pose = 'idle';
  showWin('VOLEUR ATTRAPÉ !', 0, 'landed t4');
  slam($('win').querySelector('small'));
  sfx.fanfare(4);
  burst('confetti', 90);
  burst('coin', 40);
  await sleep(1.8);
  $('win').hidden = true;
}
const surprise = (id) => (id === 'money' ? moneyRain() : id === 'thief' ? robbery() : startMode(id));
async function maybeEvent() {
  if (mode) {
    if (modeLeft > 0) return;
    mode = null;
    world.setMode(null);
    nextEvent = eventGap();
  }
  if (nextSanta <= 0) {
    nextSanta = SANTA_WAIT + MODES.santa.time;
    await startMode('santa');
  } else if (nextEvent <= 0) {
    nextEvent = eventGap();
    await surprise(nextSurprise());
  }
}
async function run() {
  for (;;) {
    await maybeEvent().catch(console.error);
    const guest = game.next();
    if (!guest) {
      await sleep(0.25);
      continue;
    }
    try {
      await serve(guest);
    } catch (e) {
      console.error(e); // un visiteur en erreur ne doit pas arrêter le live
    }
    await sleep(0.35);
  }
}

// --- Comptes à rebours ---
function tickEvents(dt) {
  nextSanta -= dt;
  if (mode) modeLeft -= dt;
  else nextEvent -= dt;
  const left = (s) => clock(Math.max(0, Math.ceil(s)));
  // Sans événement en cours, la pastille alterne : prochaine surprise / Père Noël
  const teaser = Math.floor(time / 7) % 2;
  setText($('santa'), mode ? `${MODES[mode].label} ${left(modeLeft)}` : teaser ? `🎁 SURPRISE DANS ${left(nextEvent)}` : `🎅 LE PÈRE NOËL ARRIVE DANS ${left(nextSanta)}`);
  $('santa').className = `pill ${mode ? MODES[mode].color : 'blue'}`;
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
  tickTotal(dt);
  updateFx(dt);
  for (const p of people) {
    p.c.update(dt, beat);
    const { x, z } = p.c.root.position;
    const [l, t] = world.project(x, p.c.top, z);
    p.tag.style.transform = `translate(${l}cqw, ${t}cqh) translate(-50%, -100%)`;
  }
  world.update(dt, time, beat);
  placeBubble();
  requestAnimationFrame(frame);
}

// --- Réglages et chat ---
const live = setupLive({ run, onMessage, waiting: () => game.waiting.length, demo: () => ({ name: nextName(), text: nextExcuse() }) });

refresh();
portrait(null);
tickEvents(0);
requestAnimationFrame(frame);
window.game = { EXITS, game, world, people, onMessage, get beat() { return beat; }, get front() { return front; }, get mode() { return mode; }, particles, surprise, startMode, endMode: () => (modeLeft = 0) };
