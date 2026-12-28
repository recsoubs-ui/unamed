// Partagé par les jeux : fenêtre de réglages, connexion au chat du live, démo, plein écran.
import { $, setText, SPEED } from './stage.js';
import { unlock, resume, useNatural } from './audio.js';

/**
 * run : lance la partie ; onMessage : reçoit chaque message ; waiting : longueur de la file ;
 * demo : invente un message ; onLive : un live est trouvé (identifiant) ; api : chemin vers la racine du site.
 */
export function setupLive({ run, onMessage, waiting, demo: invent, onLive = () => {}, api = '' }) {
  const state = { started: false };
  let demoTimer = null;
  let live = false; // vrai chat branché
  function onStatus({ state: s, info, videoId }) {
    const was = live;
    live = s === 'live' || (live && s === 'retry');
    const bad = ['error', 'ended', 'retry'].includes(s);
    setText($('status'), info || '');
    $('status').className = live && !bad ? 'ok' : bad ? 'bad' : '';
    $('gear').classList.toggle('bad', bad); // engrenage rouge : le chat est coupé
    if (live && !was) {
      $('panel').close();
      if (videoId) onLive(videoId);
    }
    // Pas encore en direct : le temps de lire, puis le jeu s'affiche pour que le live démarre dessus
    if (s === 'waiting' && !told) {
      told = true;
      const mine = link;
      setTimeout(() => mine === link && $('panel').close(), 5000);
    }
  }
  let told = false;
  let link = 0; // change à chaque nouveau lien : l'ancienne lecture s'arrête
  async function connect(source) {
    const mine = ++link;
    live = told = false;
    onStatus({ state: 'idle' });
    if (!source) return;
    onStatus({ state: 'connecting', info: 'Connexion au live…' });
    let after = null;
    let fails = 0;
    while (mine === link) {
      try {
        const res = await fetch(`${api}api/youtube/messages?${new URLSearchParams({ source, ...(after !== null && { after }) })}`, { cache: 'no-store', signal: timeout(15000) });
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
    if (waiting() < 12) onMessage(invent());
    demoTimer = setTimeout(() => demo(true), ((waiting() < 3 ? 1200 : 4500) + Math.random() * 2500) / SPEED);
  }
  async function start() {
    if (!state.started) {
      await unlock(SPEED);
      state.started = true;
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
  // iPhone : aucun site n'a le droit de cacher les barres du navigateur ; seule l'icône de l'écran d'accueil le permet
  const installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
  $('full').hidden = installed || !!document.fullscreenEnabled || !/iPhone|iPod/.test(navigator.userAgent);
  /** L'écran du téléphone ne doit pas s'éteindre pendant le live. */
  const stayAwake = () => navigator.wakeLock?.request('screen').catch(() => {});
  document.addEventListener('visibilitychange', () => {
    if (!state.started || document.hidden) return;
    stayAwake();
    resume();
  });
  $('setup').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!installed && document.fullscreenEnabled && matchMedia('(pointer: coarse)').matches) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    start();
    stayAwake();
    // Avec un live, la fenêtre se ferme une fois le chat vraiment connecté
    if (!$('source').value.trim()) $('panel').close();
  });
  $('chatbar').addEventListener('submit', (e) => {
    e.preventDefault();
    if ($('say').value.trim()) onMessage({ name: '@Toi', text: $('say').value });
    $('say').value = '';
    $('say').blur();
  });
  $('source').addEventListener('input', () => ($('demo').checked = $('play').checked = !$('source').value.trim()));
  $('gear').addEventListener('click', () => $('panel').showModal());
  $('panel').addEventListener('cancel', (e) => !state.started && e.preventDefault());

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
  fetch(`${api}api/health`).then((r) => (r.ok ? r.json().catch(() => null) : null)).then((j) => {
    if (j?.ok) return useNatural(j.voice);
    // Page affichée dans claude.ai : YouTube y est bloqué, seule la démo est possible
    $('source').closest('label').hidden = true;
    $('source').value = '';
    $('demo').checked = $('play').checked = true;
    setText($('status'), 'Page d’essai. Pour brancher ton live, ouvre demande-argent.onrender.com.');
  }, () => { /* réseau coupé un instant : on garde le champ du lien */ });
  $('panel').showModal();
  return state;
}
