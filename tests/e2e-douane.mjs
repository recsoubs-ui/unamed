// La douane dans un vrai Chrome. Avant : npm run build, puis YT_MOCK=1 PORT=4319 node server/server.mjs
// Usage : node tests/e2e-douane.mjs [url] [dossier des captures]
import puppeteer from 'puppeteer-core';

const URL = process.argv[2] || 'http://localhost:4319/douane/';
const OUT = process.argv[3];
let failed = 0;
const check = (name, ok, info = '') => {
  if (!ok) failed++;
  console.log(`${ok ? '✔' : '✘'} ${name}${info ? ` — ${info}` : ''}`);
};
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox', `--use-angle=${process.env.ANGLE || 'gl'}`, '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.evaluateOnNewDocument(() => {
    window.__spoken = [];
    window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend?.(), 700); };
  });
  const shot = (n) => OUT && page.screenshot({ path: `${OUT}/${n}.png` });
  const until = (fn, ...a) => page.waitForFunction(fn, { timeout: Number(process.env.WAIT) || 25000, polling: 50 }, ...a);
  const text = (s) => page.$eval(s, (e) => e.textContent);
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(URL + (process.env.SPEED ? `?speed=${process.env.SPEED}` : ''), { waitUntil: 'load' });
  await until(() => window.game);
  check('écran de réglages ouvert', await page.$eval('#panel', (e) => e.open));
  await shot('0-panel');
  // Hasard fixé : une bonne raison polie passe, le reste est refusé ; le métier tiré est maire
  await page.evaluate(() => { const g = window.game.game; const d = g.decide.bind(g); g.decide = (a, m) => d(a, m, () => 0.6); g.job = () => 9; });
  await page.type('#source', '@moi');
  check('démo décochée quand un live est indiqué', !(await page.$eval('#demo', (e) => e.checked)));
  await page.click('#setup button');

  await until(() => document.getElementById('talk').classList.contains('driver') && document.getElementById('talk').textContent.includes('cadeau'));
  check('message du chat YouTube dit par le conducteur', true, await text('#talk'));
  check('la voiture est arrêtée devant la barrière fermée', await page.evaluate(() => Math.abs(window.game.front.car.root.position.z) < 0.05 && !window.game.world.open));
  await until(() => document.getElementById('stamp').className === 'accept' && document.getElementById('talk').classList.contains('officer'));
  check('le douanier répond', /Noël|rien vu|règle|barrière/.test(await text('#talk')), await text('#talk'));
  await until(() => document.getElementById('win').classList.contains('t6'));
  check('métier affiché à l’écran et sur la carte', /MAIRE/.test(await text('#card-job')), await text('#win'));
  await until(() => window.game.world.open);
  await until(() => [...window.game.cars].some((p) => p.car.root.position.z > 4));
  await shot('1-passe');
  check('la barrière s’ouvre et la voiture passe', true);

  await until(() => window.game.beat !== null && document.getElementById('shout').textContent);
  check('« alo doudou » : danse et grand titre', (await text('#shout')) === 'ALLÔ\u00a0DOUDOU\u00a0!');
  await until(() => document.getElementById('stamp').className === 'refuse');
  check('refusé : le conducteur est triste', await page.evaluate(() => window.game.front.car.driver.mood === 'sad'));
  await until(() => /RÉTRÉCI|CONGELÉ|DÉCOLLAGE|TOUPIE|TAMPONNÉ/.test(document.getElementById('shout').textContent));
  const [title, line] = [await text('#shout'), await text('#talk')];
  const pair = { RÉTRÉCI: /Rétréci/, CONGELÉ: /Congelé/, DÉCOLLAGE: /airs/, TOUPIE: /tourne/, TAMPONNÉ: /tampon/ };
  check('le douanier annonce le bon sort', pair[title.split('\u00a0')[0]].test(line), `${title} / ${line}`);

  await until(() => /PRISON/.test(document.getElementById('shout').textContent));
  await shot('2-prison');
  const spoken = await page.evaluate(() => window.__spoken.join(' | '));
  check('insulte : prison, gros mot ni affiché ni lu', !/connard/i.test(spoken) && (await text('#card-text')).includes('***'), await text('#card-text'));
  check('compteurs 1 / 1 / 1', (await page.$$eval('#n-accept,#n-refuse,#n-jail', (e) => e.map((x) => x.textContent).join(','))) === '1,1,1');
  await until(() => !window.game.front && ![...window.game.cars].some((p) => p.tag.textContent));
  check('les voitures parties sont retirées', true);

  // Les cinq départs, un par un
  for (const id of ['shrink', 'ice', 'rocket', 'spin', 'stamp']) {
    await page.evaluate((i) => { const { EXITS } = window.game; window.__e ||= { ...EXITS }; for (const k in EXITS) EXITS[k] = window.__e[i]; window.game.onMessage({ name: '@R', text: 'zut' }); }, id);
    await until(() => window.game.front);
    await until(() => !window.game.front && window.game.game.waiting.length === 0);
    check(`départ ${id} joué jusqu’au bout`, true);
  }
  // Événements et Super Chat
  await page.evaluate(() => {
    for (const [name, t, paid] of [['@A', 'bonjour'], ['@B', 'coucou'], ['@C', 'salut'], ['@Riche', 'youpi', '10,00 €']]) window.game.onMessage({ name, text: t, paid });
  });
  await until(() => window.game.front?.tag.textContent.startsWith('@Riche') || window.game.game.waiting[0]?.name === '@Riche');
  check('Super Chat devant tout le monde', true);
  await until(() => window.game.world.wave.visible);
  check('Super Chat 10 € : nom sur la cabine puis tsunami', await page.evaluate(() => !!window.game.world.nameplate));
  await until(() => !window.game.world.wave.visible && window.game.game.waiting.length === 0);
  check('tsunami : toute la file est acceptée', Number(await text('#n-accept')) >= 4, await text('#n-accept'));
  await until(() => !window.game.front && !window.game.world.open);
  for (const id of ['chase', 'open', 'santa']) {
    await page.evaluate((i) => { window.__done = false; (i === 'chase' ? window.game.surprise(i) : window.game.startMode(i)).then(() => (window.__done = true)); }, id);
    await until(() => window.__done);
    check(`événement ${id} joué jusqu’au bout`, true);
  }
  check('le Père Noël tient la cabine', await page.evaluate(() => window.game.world.officer === window.game.world.santa));
  await page.setViewport({ width: 1280, height: 720 });
  await new Promise((r) => setTimeout(r, 400));
  await shot('3-pc');
  const r = await page.$eval('#stage', (e) => e.clientWidth / e.clientHeight);
  check('scène en 9:16 sur PC', Math.abs(r - 9 / 16) < 0.01, r.toFixed(3));
  check('aucune erreur JavaScript ni fichier manquant', errors.length === 0, errors.slice(0, 5).join(' / '));
} catch (e) {
  check('déroulé complet', false, `${e.message} ${errors.slice(0, 5).join(' / ')}`);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
