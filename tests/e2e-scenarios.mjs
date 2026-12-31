// Scénarios du live, surprises et régie dans un vrai Chrome. Tous les messages sont des messages de TEST (@TEST_…).
// Usage : node tests/e2e-scenarios.mjs votes|jeu [url] [dossier des captures]
// « votes » demande un serveur lancé avec YT_MOCK=1 et YT_MOCK_LINES='[["@TEST_A","2"],["@TEST_B","2"],["@TEST_C","1"]]'
import puppeteer from 'puppeteer-core';

const PART = process.argv[2] || 'jeu';
const URL = process.argv[3] || 'http://localhost:4319/douane/';
const OUT = process.argv[4];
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
  await page.evaluateOnNewDocument(() => { window.speechSynthesis.speak = (u) => setTimeout(() => u.onend?.(), 100); });
  await page.setViewport({ width: 390, height: 844 });
  const until = (fn, ...a) => page.waitForFunction(fn, { timeout: 25000, polling: 50 }, ...a);
  const text = (s) => page.$eval(s, (e) => e.textContent);
  const shot = (n) => OUT && page.screenshot({ path: `${OUT}/${n}.png` });
  const say = (...list) => page.evaluate((l) => l.forEach(([n, text]) => window.game.onMessage({ name: `@TEST_${n}`, text })), list);
  const hurry = () => page.evaluate(() => { window.game.game.waiting.length = 0; });
  const scenario = async (name) => {
    await hurry();
    await until(() => !window.game.front && !window.game.mode);
    await page.evaluate((n) => [...document.querySelectorAll('#ep-scenario .chip')].find((b) => b.textContent === n).click(), name);
    await until(() => !document.getElementById('scene').hidden);
  };
  /** Le panneau ne touche ni le bord ni la voiture, et rien d'important n'est dessous. */
  const fits = () => page.evaluate(() => {
    const r = document.getElementById('scene').getBoundingClientRect();
    const s = document.getElementById('stage').getBoundingClientRect();
    return r.left >= s.left && r.right <= s.right && r.bottom < s.top + s.height * 0.52;
  });
  await page.goto(`${URL}?speed=3`, { waitUntil: 'load' });
  await until(() => window.game);

  if (PART === 'votes') {
    check('aucun scénario au départ : jeu habituel', await page.evaluate(() => document.getElementById('scene').hidden && !window.game.scene));
    // Mode aléatoire : le tirage est montré avant le live, et c'est lui qui est joué
    await page.click('#random');
    const drawn = await page.evaluate(() => ({ ...window.game.regie(), ep: window.game.ep }));
    check('tirage : 2 à 4 surprises, objectif', drawn.live.length >= 2 && drawn.live.length <= 4 && drawn.ep.goal !== 'none', `${drawn.scenario} / ${drawn.live} / ${drawn.ep.goal}`);
    check('titre et miniature proposés', await page.$$eval('#pitch input', (i) => i.every((x) => x.value.length > 5)), await page.$$eval('#pitch input', (i) => i.map((x) => x.value).join(' // ')));
    await page.$eval('#pitch', (e) => e.scrollIntoView());
    await shot('panneau');
    await page.click('#draw');
    check('« Tirer un autre live » change les surprises', (await page.evaluate(() => window.game.regie().live.join())) !== drawn.live.join());
    check('aucun scénario ni rythme où le chat décide', !/Évasion|Grève|Procès|Contrebande|choisie par le chat/.test(await text('#panel')));
    check('aucun réglage de faux spectateurs', !(await page.$('#demo')));
    await page.click('#setup button');
    await page.evaluate(() => { const g = window.game.game; const d = g.decide.bind(g); g.decide = (a, m) => d(a, m, () => 0); });
    await page.evaluate(() => [...document.querySelectorAll('#ep-scenario .chip')].find((b) => b.textContent === 'Aucun').click());
    await say(['A', 'je suis un pilote de course']);
    await until(() => window.game.front);
    await say(['B', 'coupable'], ['C', 'coupable']);
    await until(() => window.game.game.stats.accept >= 1);
    check('le douanier décide seul, sans attendre le chat', await page.evaluate(() => window.game.game.stats.jail === 0));
  } else {
    await page.click('#setup button');
    await scenario('Juge corrompu');
    await until(() => !window.game.front);
    await page.evaluate(() => { window.game.scene.secret = { text: 'METTRE UN CHIFFRE', ok: (s) => /\d/.test(s), guess: /chiffre/, clue: 'IL ADORE COMPTER' }; });
    await say(['A', 'j’ai 3 valises']);
    await until(() => window.game.game.stats.accept === 1);
    check('juge : panneau à l’écran', await fits());
    await shot('juge');
    await say(['B', 'règle mettre un chiffre']);
    await until(() => /@TEST_B A TROUVÉ/.test(document.querySelector('#scene > b').textContent));
    check('juge : règle trouvée par le chat', true, await text('#scene > p'));

    // Régie
    await page.click('#regie-b');
    await shot('regie');
    await page.evaluate(() => document.querySelector('#regie .stop').click());
    await until(() => !window.game.mode);
    check('régie : stopper', true);
    await page.evaluate(() => [...document.querySelectorAll('#regie button')].find((b) => /alien/i.test(b.textContent)).click());
    await until(() => window.game.mode === 'alien');
    check('régie : déclencher', true);
    await page.click('#regie-b');
    check('régie : refermée', await page.$eval('#regie', (e) => e.hidden));
    await page.evaluate(() => { window.game.game.anime = true; });
    await until(() => document.getElementById('scene').hidden);
    check('verdicts au téléphone : le scénario se met en pause', true);
  }
  check('aucune erreur JavaScript', errors.length === 0, errors.slice(0, 5).join(' / '));
} catch (e) {
  check('déroulé complet', false, `${e.message} ${errors.slice(0, 5).join(' / ')}`);
  if (OUT) await (await browser.pages()).at(-1).screenshot({ path: `${OUT}/echec-${PART}.png` });
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
