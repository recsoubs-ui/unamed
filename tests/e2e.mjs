// Test dans un vrai Chrome. Avant : npm run build, puis YT_MOCK=1 PORT=4318 node server/server.mjs
// Usage : node tests/e2e.mjs [url] [dossier des captures]
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://localhost:4318/';
const OUT = process.argv[3];
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
let failed = 0;
const check = (name, ok, info = '') => {
  if (!ok) failed++;
  console.log(`${ok ? '✔' : '✘'} ${name}${info ? ` — ${info}` : ''}`);
};
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', `--use-angle=${process.env.ANGLE || 'gl'}`, '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && errors.push(m.text()));
  await page.evaluateOnNewDocument(() => {
    window.__spoken = [];
    window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend?.(), 700); };
  });
  const shot = (n) => OUT && page.screenshot({ path: `${OUT}/${n}.png` });
  const until = (fn, ...a) => page.waitForFunction(fn, { timeout: Number(process.env.WAIT) || 25000, polling: 50 }, ...a);
  await page.setViewport({ width: 450, height: 800 });
  await page.goto(URL + (process.env.SPEED ? `?speed=${process.env.SPEED}` : ''), { waitUntil: 'load' });
  await until(() => window.game);
  check('écran de réglages ouvert', await page.$eval('#panel', (e) => e.open));
  await shot('0-panel');

  // Hasard fixé : 0,6 accepte un message poli avec une bonne raison, refuse le reste ; le gain tiré est le jackpot
  await page.evaluate(() => { const g = window.game.game; const d = g.decide.bind(g); g.decide = (a, m) => d(a, m, () => 0.6); const p = g.prize.bind(g); g.prize = (m) => p(m, () => 0.999); });
  await page.type('#source', '@moi');
  check('aucun réglage de faux spectateurs', !(await page.$('#demo')));
  await page.click('#setup button');

  await until(() => { const m = window.game.musicState(); return m.playing && m.level < m.full && !document.getElementById('bubble').hidden; });
  check('musique de fond, plus basse sous les voix', true);
  await until(() => window.game.game.number === 1 && document.getElementById('bubble').textContent.includes('cadeau'));
  check('message du chat YouTube affiché dans la bulle', true, await page.$eval('#bubble', (e) => e.textContent));
  await shot('1-demande');
  await until(() => document.getElementById('stamp').className === 'accept' && !document.getElementById('bubble').hidden);
  const bubbleText = await page.$eval('#bubble', (e) => e.textContent);
  check('la réponse parle de l’excuse (Noël)', /Noël/.test(bubbleText), bubbleText);
  await until(() => document.getElementById('win').classList.contains('t6'));
  check('jackpot affiché avec effets', (await page.evaluate(() => window.game.particles())) > 100, await page.$eval('#win', (e) => e.textContent));
  await new Promise((r) => setTimeout(r, 900));
  await shot('2-jackpot');
  await until(() => document.getElementById('total').textContent.replace(/\D/g, '') === '1000000');
  check('total distribué à jour', true);
  await until(() => window.game.game.number === 2);

  await until(() => window.game.beat !== null);
  check('« alo doudou » : danse et grand titre', (await page.$eval('#shout', (e) => e.textContent)) === 'ALLÔ\u00a0DOUDOU\u00a0!');
  check('musique de fond coupée pendant la danse', await page.evaluate(() => window.game.musicState().level === 0));
  for (let i = 0; i < 3; i++) await shot(`3-danse${i}`);
  await until(() => window.game.beat === null);
  await until(() => document.getElementById('stamp').className === 'refuse');
  await shot('4-refuse');
  check('refusé : le visiteur est triste', await page.evaluate(() => window.game.front.c.mood === 'sad'));
  await until(() => /RÉTRÉCI|CONGELÉ|DÉCOLLAGE|TOUPIE/.test(document.getElementById('shout').textContent));
  check('refusé : départ avec un effet', true, await page.$eval('#shout', (e) => e.textContent));

  await until(() => document.getElementById('bubble').textContent.includes('***'));
  await until(() => document.getElementById('stamp').className === 'remark');
  const spoken = await page.evaluate(() => window.__spoken.join(' | '));
  check('gros mot ni affiché ni lu', !/connard/i.test(spoken), spoken);
  check('compteurs 1 / 1 / 1', (await page.$$eval('#n-accept,#n-refuse,#n-remark', (e) => e.map((x) => x.textContent).join(','))) === '1,1,1')
  await until(() => !window.game.front);
  await until(() => window.game.people.size === 0);
  check('les personnages partis sont retirés', true);
  await page.$eval('#volume', (e) => { e.value = 0; e.dispatchEvent(new Event('input')); });
  check('volume de la musique à 0 : silence, réglage gardé', await page.evaluate(() => window.game.musicState().full === 0 && localStorage.getItem('musique-argent') === '0'));

  // Événements, lancés un par un
  await page.evaluate(() => {
    for (const [n, x] of [['@A', 'mon chat a faim svp'], ['@Beaucoup_Trop_Long_Pseudo_Ici', 'bonjour <b>x</b>'], ['@C', 'merci']]) window.game.onMessage({ name: n, text: x });
    window.__e = window.game.startMode('gold');
  });
  await until(() => document.getElementById('win').textContent.includes('×2'));
  await shot('5-doree');
  check('heure dorée : gain doublé', (await page.$eval('#win b', (e) => e.textContent.replace(/\D/g, ''))) === '2000000');
  await page.evaluate(() => window.game.endMode());
  await until(() => window.game.mode === null && !window.game.front && window.game.game.waiting.length === 0);
  for (const [id, wait] of [['party', 1500], ['money', 3200], ['thief', 2400], ['santa', 1200]]) {
    await page.evaluate((i) => { window.__done = false; (i === 'santa' ? window.game.startMode(i) : window.game.surprise(i)).then(() => (window.__done = true)); }, id);
    await new Promise((r) => setTimeout(r, wait));
    await shot(`6-${id}`);
    await until(() => window.__done);
    check(`événement ${id} joué jusqu’au bout`, true);
  }
  check('le Père Noël remplace le riche', await page.evaluate(() => !window.game.world.rich.root.visible && window.game.world.santa.root.visible));
  await page.setViewport({ width: 1280, height: 720 });
  await new Promise((r) => setTimeout(r, 400));
  await shot('7-pc');
  const r = await page.$eval('#stage', (e) => e.clientWidth / e.clientHeight);
  check('scène en 9:16 sur PC', Math.abs(r - 9 / 16) < 0.01, r.toFixed(3));
  check('aucune erreur JavaScript', errors.length === 0, errors.join(' / '));
} catch (e) {
  check('déroulé complet', false, `${e.message} ${errors.join(' / ')}`);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
