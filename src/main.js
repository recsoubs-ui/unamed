// Assemble tout : chat -> file d'attente -> riche -> verdict.
import '@fontsource/montserrat/latin-900.css';
import './styles.css';
import { Game, PRIZES, DEMO_NAMES, DEMO_EXCUSES, THANKS, SULKS, isDoudou, greetLine, replyLine, shuffled } from './game.js';
import { VOICE } from './lines.js';
import { World, SPOT } from './scene.js';
import { Character, randomLook, drawFace } from './character.js';
import { unlock, sfx, dance, say, speak, guestVoice } from './audio.js';
import { initFx, resizeFx, updateFx, burst, rain, particles, calm } from './fx.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SPEED = Number(params.get('speed')) || 1; // accélération pour les tests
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
const nextName = shuffled(DEMO_NAMES);
const nextExcuse = shuffled(DEMO_EXCUSES);
const euros = (n) => `${n.toLocaleString('fr-FR').replace(/\s/g, ' ')} €`;
const sleep = (s) => new Promise((r) => setTimeout(r, (s * 1000) / SPEED));

// --- Affichage ---
function setText(el, v) {
  if (el.textContent !== String(v)) el.textContent = v;
}
function bump(id, v) {
  const el = $(id);
  if (el.textContent === String(v)) return;
  el.textContent = v;
  el.animate([{ scale: 1.5 }, { scale: 1 }], 260);
}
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
function portrait(l) {
  const c = $('portrait').getContext('2d');
  c.fillStyle = '#c5e3ff'; c.fillRect(0, 0, 160, 160);
  if (!l) return;
  c.fillStyle = l.shirt; c.fillRect(22, 124, 116, 36);
  if (l.style === 'long' || l.style === 'afro') { c.fillStyle = l.hair; c.fillRect(26, 20, 108, 104); }
  c.fillStyle = l.skin; c.fillRect(36, 34, 88, 92);
  c.fillStyle = l.style === 'cap' ? l.cap : l.hair; c.fillRect(32, 18, 96, 26);
  c.save(); c.translate(34, 32); drawFace(c, 'neutral', 92); c.restore();
}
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
  const [px, py] = world.project(x, speaker === world.host ? 3.35 : 2.45, z);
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
  p.c.walkTo(points, speed).then(() => {
    world.scene.remove(p.c.root);
    p.tag.remove();
    people.delete(p);
  });
}
/** Fait avancer la file : chacun marche vers sa place. */
function lineUp() {
  game.waiting.slice(0, VISIBLE).forEach((g, i) => {
    g.person ||= spawn(g);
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
function flash(strength = 0.8) {
  if (!calm) $('flash').animate([{ opacity: strength }, { opacity: 0 }], 450);
}
function shake(v) {
  if (!calm) world.shake = v;
}
function slam(el, from = 2.4) {
  el.animate([{ scale: from, opacity: 0.2 }, { scale: 0.9, opacity: 1, offset: 0.6 }, { scale: 1 }], { duration: 320, easing: 'ease-in' });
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
async function doDance() {
  beat = 0;
  await sleep(dance());
  beat = null;
}
async function serve(guest) {
  front = guest.person ||= spawn(guest);
  const { c, tag } = front;
  sfx.tok();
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
  await speak(guest.text, guestVoice());
  c.talking = false;
  c.pose = 'idle';
  if (isDoudou(guest.raw)) {
    await sleep(0.4);
    await doDance();
  }
  await sleep(0.9);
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
    react(front, nextThanks());
    // Repart content par la droite, derrière le bureau
    leave(front, [[-0.9, -2.6], [2.2, -3], [5, -2.6]], 2.6);
  } else {
    sfx.buzz();
    c.mood = 'sad';
    await Promise.all([hostSay(replyLine(verdict, guest.raw, mode)), sleep(1.4)]);
    c.pose = 'sad';
    react(front, nextSulk());
    world.shot = 'guest';
    // Repart triste par la gauche, devant la file
    leave(front, [[-2, 1.1], [-4.6, 1.1]], 1.5);
    bubble(null);
    await sleep(0.8);
    stamp(null);
  }
  bubble(null);
  front = null;
  world.shot = 'wide';
}

// --- Événements ---
async function announce(title, cls) {
  const el = $('event');
  el.className = cls;
  el.textContent = title;
  el.hidden = false;
  sfx.whoosh();
  flash(0.6);
  shake(0.5);
  el.animate([{ translate: '-110% 0' }, { translate: '4% 0', offset: 0.7 }, { translate: '0 0' }], { duration: 420, easing: 'ease-out' });
}
const hideEvent = () => ($('event').hidden = true);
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
  hideEvent();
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
  hideEvent();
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
  hideEvent();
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
const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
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
let maxRatio = 2; // netteté de la 3D, baissée par watchSpeed si l'appareil ne suit pas
function layout() {
  const r = $('stage').getBoundingClientRect();
  if (!r.width || !r.height) return;
  world.resize(r.width, r.height, maxRatio);
  resizeFx(r.width, r.height);
}
initFx($('fx'));
new ResizeObserver(layout).observe($('stage'));
layout();

/** Sous 40 images/s pendant une seconde et demie, la 3D passe au cran de netteté inférieur. */
const slow = { time: 0, frames: 0 };
function watchSpeed(seconds) {
  if (seconds > 0.4) return; // onglet en arrière-plan, pas une lenteur
  slow.time += seconds;
  slow.frames++;
  if (slow.time < 1.5) return;
  if (slow.frames / slow.time < 40 && maxRatio > 1) {
    maxRatio = Math.max(1, Math.min(maxRatio, window.devicePixelRatio || 1) - 0.35);
    layout();
  }
  slow.time = slow.frames = 0;
}
let last = performance.now();
function frame(now) {
  watchSpeed((now - last) / 1000);
  const dt = Math.min(0.1, ((now - last) / 1000) * SPEED);
  last = now;
  time += dt;
  if (beat !== null) beat += dt;
  if (started) tickEvents(dt);
  tickTotal(dt);
  updateFx(dt);
  for (const p of people) {
    p.c.update(dt, beat);
    const { x, z } = p.c.root.position;
    const [l, t] = world.project(x, 2.45, z);
    p.tag.style.transform = `translate(${l}cqw, ${t}cqh) translate(-50%, -100%)`;
  }
  world.update(dt, time, beat);
  placeBubble();
  requestAnimationFrame(frame);
}

// --- Réglages et chat ---
let started = false;
let demoTimer = null;
let live = false; // vrai chat branché
function onStatus({ state, info }) {
  const was = live;
  live = state === 'live' || (live && state === 'retry');
  const bad = ['error', 'ended', 'retry'].includes(state);
  setText($('status'), info || '');
  $('status').className = live && !bad ? 'ok' : bad ? 'bad' : '';
  $('gear').classList.toggle('bad', bad); // engrenage rouge : le chat est coupé
  if (live && !was) $('panel').close();
}
let link = 0; // change à chaque nouveau lien : l'ancienne lecture s'arrête
async function connect(source) {
  const mine = ++link;
  live = false;
  onStatus({ state: 'idle' });
  if (!source) return;
  onStatus({ state: 'connecting', info: 'Connexion au live…' });
  let after = null;
  let fails = 0;
  while (mine === link) {
    try {
      const res = await fetch(`api/youtube/messages?${new URLSearchParams({ source, ...(after !== null && { after }) })}`, { cache: 'no-store', signal: timeout(15000) });
      const data = await res.json().catch(() => ({}));
      if (mine !== link) return;
      if (!res.ok) throw new Error(data.error || 'Le serveur se réveille, encore un instant…');
      fails = 0;
      after = data.next;
      onStatus(data.status);
      data.messages.forEach(onMessage);
    } catch (e) {
      if (mine !== link) return;
      // Une petite coupure ne se voit pas : on n'alerte qu'au troisième échec
      if (++fails >= 3) onStatus({ state: 'retry', info: /réveille|Trop de/.test(e.message) ? e.message : 'Pas de réseau, nouvel essai…' });
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
}
function timeout(ms) {
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
}
function demo(on) {
  clearTimeout(demoTimer);
  if (!on) return;
  if (game.waiting.length < 12) onMessage({ name: nextName(), text: nextExcuse() });
  demoTimer = setTimeout(() => demo(true), ((game.waiting.length < 3 ? 1200 : 4500) + Math.random() * 2500) / SPEED);
}
async function start() {
  if (!started) {
    await unlock(SPEED);
    started = true;
    setText($('setup').querySelector('button'), 'Appliquer');
    run();
  }
  const source = $('source').value.trim();
  try { localStorage.setItem('source', source); } catch { /* stockage bloqué */ }
  $('zones').hidden = !$('showzones').checked;
  $('chatbar').hidden = !$('play').checked;
  connect(source);
  demo($('demo').checked);
}
/** L'écran du téléphone ne doit pas s'éteindre pendant le live. */
const stayAwake = () => navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', () => started && !document.hidden && stayAwake());
$('setup').addEventListener('submit', (e) => {
  e.preventDefault();
  start();
  stayAwake();
  // Avec un live, la fenêtre se ferme une fois le chat vraiment connecté
  if (!$('source').value.trim()) $('panel').close();
});
const sayInChat = (text) => onMessage({ name: '@Toi', text });
$('chatbar').addEventListener('submit', (e) => {
  e.preventDefault();
  if ($('say').value.trim()) sayInChat($('say').value);
  $('say').value = '';
  $('say').blur();
});
$('source').addEventListener('input', () => ($('demo').checked = $('play').checked = !$('source').value.trim()));
$('gear').addEventListener('click', () => $('panel').showModal());
$('panel').addEventListener('cancel', (e) => !started && e.preventDefault());

// Le bouton disparaît après 3 s pour ne pas être vu pendant le live
let quiet;
const wake = () => {
  document.body.classList.remove('quiet');
  clearTimeout(quiet);
  quiet = setTimeout(() => document.body.classList.add('quiet'), 3000);
};
for (const ev of ['pointermove', 'pointerdown', 'keydown']) addEventListener(ev, wake);
wake();

try { $('source').value = localStorage.getItem('source') || ''; } catch { /* stockage bloqué */ }
$('demo').checked = $('play').checked = !$('source').value;
fetch('api/health').then((r) => (r.ok ? r.json().catch(() => null) : null)).then((j) => {
  if (j?.ok) return;
  // Page affichée dans claude.ai : YouTube y est bloqué, seule la démo est possible
  $('source').closest('label').hidden = true;
  $('source').value = '';
  $('demo').checked = $('play').checked = true;
  setText($('status'), 'Page d’essai. Pour coller le lien de ton live, ouvre demande-argent.onrender.com.');
}, () => { /* réseau coupé un instant : on garde le champ du lien */ });

refresh();
portrait(null);
tickEvents(0);
requestAnimationFrame(frame);
$('panel').showModal();
window.game = { game, world, people, onMessage, get beat() { return beat; }, get front() { return front; }, get mode() { return mode; }, particles, surprise, startMode, endMode: () => (modeLeft = 0) };
