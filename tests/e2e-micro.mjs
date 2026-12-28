// Micro, mode aléatoire et @ de la chaîne, dans un vrai Chrome (micro simulé). Même usage que e2e-douane.mjs, avec YT_MOCK=1.
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://localhost:4319/douane/';
const OUT = process.argv[3];
let failed = 0;
const check = (name, ok, info = '') => {
  if (!ok) failed++;
  console.log(`${ok ? '✔' : '✘'} ${name}${info ? ` — ${info}` : ''}`);
};
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox', `--use-angle=${process.env.ANGLE || 'gl'}`, '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const errors = [];
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  // Comme un iPhone : Safari a audioSession. On note aussi ce qui est demandé au micro.
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } });
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.asked = [];
    window.fake = null;
    navigator.mediaDevices.getUserMedia = (c) => { window.asked.push(c.audio); return window.fake ? window.fake() : real(c); };
    // Micro inventé : une note qui ne bouge pas (larsen) ou le silence complet
    window.tone = (vol) => async () => {
      const ctx = new AudioContext();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const d = ctx.createMediaStreamDestination();
      o.frequency.value = 1500;
      g.gain.value = vol;
      o.connect(g).connect(d);
      o.start();
      return d.stream;
    };
  });
  const until = (fn, ...a) => page.waitForFunction(fn, { timeout: Number(process.env.WAIT) || 25000, polling: 50 }, ...a);
  const text = (s) => page.$eval(s, (e) => e.textContent);
  const shot = (n) => OUT && page.screenshot({ path: `${OUT}/${n}.png` });
  const load = async () => { await page.goto(URL, { waitUntil: 'load' }); await until(() => window.game); };
  const mic = () => page.evaluate(() => window.game.micState());
  await load();
  await page.click('#setup button');
  await until(() => window.game.musicState().playing);

  // --- Micro ---
  const place = () => page.evaluate(() => {
    const b = document.getElementById('mic');
    const r = b.getBoundingClientRect();
    const words = document.createRange();
    words.selectNodeContents(b);
    const t = words.getBoundingClientRect();
    const card = document.getElementById('card').getBoundingClientRect();
    const say = document.getElementById('chatbar').hidden ? null : document.querySelector('#chatbar button').getBoundingClientRect();
    return !document.getElementById('panel').contains(b) && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest('#mic') === b
      && innerWidth - r.right < 20 && innerHeight - r.bottom < 20 && r.top >= card.bottom && (!say || say.right <= r.left) && t.left >= r.left && t.right <= r.right && t.top >= r.top && t.bottom <= r.bottom;
  });
  check('bouton en bas à droite du jeu, sans rien cacher', await place() && /Activer le micro/.test(await text('#mic')));
  await shot('bouton');
  await page.tap('#mic');
  await until(() => window.game.micState().on);
  const asked = await page.evaluate(() => window.asked[0]);
  check('un seul appui suffit ; pas de « mode appel » sur iPhone', asked.echoCancellation === false && await page.evaluate(() => navigator.audioSession.type) === 'play-and-record', await text('#mic-note'));
  await until(() => { const m = window.game.musicState(); return window.game.micState().talking && m.level <= m.full * 0.41; });
  check('la voix passe et la musique baisse', true);
  check('bouton allumé bien placé', await place());
  await shot('allume');
  // Retour dans le jeu après une coupure par le téléphone
  await page.evaluate(() => { Object.defineProperty(MediaStreamTrack.prototype, 'muted', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await until(() => window.asked.length === 2 && !document.getElementById('mic').disabled);
  check('micro coupé par le téléphone : rouvert au retour', (await mic()).on);
  await page.evaluate(() => { Object.defineProperty(MediaStreamTrack.prototype, 'muted', { value: false, configurable: true }); });
  await page.tap('#mic');
  check('deuxième appui : micro coupé', !(await mic()).on && await page.evaluate(() => navigator.audioSession.type) === 'playback');
  const turn = async (fake) => { await page.evaluate((v) => { window.fake = window.tone(v); }, fake); await page.tap('#mic'); await until(() => window.game.micState().on); };
  await turn(0.6);
  await until(() => /sifflait/.test(document.getElementById('mic-note').textContent));
  check('larsen arrêté', !(await mic()).talking);
  await page.tap('#mic');
  await turn(0);
  await until(() => /déjà pris/.test(document.getElementById('mic-note').textContent));
  check('micro muet : prévenu', true, await text('#mic-note'));
  await page.tap('#mic');
  await page.evaluate(() => { window.fake = () => Promise.reject(new DOMException('', 'NotAllowedError')); });
  await page.tap('#mic');
  await until(() => /refusé/i.test(document.getElementById('mic-note').textContent));
  check('micro refusé : expliqué, bouton utilisable', !(await page.$eval('#mic', (e) => e.disabled)) && !(await mic()).on);

  // --- @ de la chaîne et mode aléatoire ---
  const join = async (at) => {
    await page.evaluate((v) => { document.getElementById('panel').showModal(); const s = document.getElementById('source'); s.value = v; s.dispatchEvent(new Event('input')); }, at);
    await page.click('#setup button');
    await until(() => !document.getElementById('panel').open);
  };
  const title = () => text('#title');
  if (/localhost/.test(URL)) {
    await join('@chaine1');
    check('sans mode aléatoire, le jeu reste le même', (await title()) === 'PASSE LA DOUANE');
    check('bouton entier quand la barre pour écrire est cachée', await page.$eval('#chatbar', (e) => e.hidden) && await place());
    await shot('live');
    await page.evaluate(() => { document.getElementById('panel').showModal(); document.getElementById('random').click(); });
    await shot('panneau');
    const seen = [await title()];
    await page.evaluate(() => document.getElementById('panel').close());
    for (const at of ['@chaine2', '@chaine3']) { await join(at); seen.push(await title()); }
    check('mode aléatoire : chaque live change', new Set(seen).size >= 2 && seen[1] !== seen[0] && seen[2] !== seen[1], seen.join(' → '));
    await load();
    check('@ et mode gardés', await page.$eval('#source', (e) => e.value) === '@chaine3' && await page.$eval('#random', (b) => b.getAttribute('aria-pressed')) === 'true');
    await page.click('#setup button');
    await until(() => !document.getElementById('panel').open);
    check('même live rechargé : rien ne change', (await title()) === seen[2]);
  }
  check('aucune erreur JavaScript', errors.length === 0, errors.slice(0, 5).join(' / '));
} catch (e) {
  check('déroulé complet', false, `${e.message} ${errors.slice(0, 5).join(' / ')}`);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
