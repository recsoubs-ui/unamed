// Mini-jeux, voyage et likes du riche dans un vrai Chrome. Avant : npm run build, puis YT_MOCK=1 PORT=4318 node server/server.mjs
// Usage : node tests/e2e-jeux.mjs [url] [dossier des captures]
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

  await page.type('#source', '@moi');
  await page.click('#setup button');
  await until(() => window.game.game.waiting.length === 2);
  await page.evaluate(() => (window.game.game.waiting.length = 0)); // le premier visiteur suffit
  await until(() => !window.game.front);
  // Mini-jeux, voyage et likes
  const send = (list) => page.evaluate((l) => l.forEach(([name, text]) => window.game.onMessage({ name, text })), list);
  await page.evaluate(() => window.game.surprise('duel'));
  await send([['A', 'huss huss'], ['B', 'HUSS'], ['C', 'tchiki brr'], ['A', 'huss']]);
  await until(() => /HUSS 2/.test(document.getElementById('jeu').textContent) && /TCHIKI 1/.test(document.getElementById('jeu').textContent));
  await shot('8-duel');
  const before = await page.evaluate(() => { window.game.play.left = 0; return [window.game.game.total, window.game.game.waiting.length]; });
  await until(() => /HUSS GAGNE/.test(document.getElementById('win').textContent));
  check('duel : une voix chacun, les deux gagnants sont payés, la file ne bouge pas', (await page.evaluate(() => window.game.game.total)) - before[0] === 1000 && before[1] === 0);
  await until(() => !window.game.play && window.game.beat === null && document.getElementById('win').hidden);
  await page.evaluate(() => window.game.surprise('code'));
  await page.evaluate(() => window.game.onMessage({ name: 'Malin', text: String(window.game.play.secret) }));
  await until(() => /Malin OUVRE LE COFFRE/.test(document.getElementById('win').textContent));
  check('code du coffre : le gagnant reçoit 10 000 €', (await page.evaluate(() => window.game.game.fortunes.get('@Malin'))) === 10000);
  await until(() => document.getElementById('win').hidden && !window.game.play);
  await page.evaluate(() => window.game.surprise('vote'));
  await send([['Votant', 'bonjour, un cadeau']]);
  await until(() => /ON AIDE @Votant/.test(document.getElementById('jeu').textContent) && !document.getElementById('jeu').hidden);
  await send([['A', 'non'], ['B', 'non !!'], ['C', 'oui'], ['Votant', 'oui']]);
  await shot('9-vote');
  await page.evaluate(() => (window.game.play.left = 0));
  await until(() => document.getElementById('stamp').className === 'refuse' && !document.getElementById('stamp').hidden);
  check('vote du chat : NON majoritaire = refusé', true);
  await until(() => !window.game.front && !window.game.game.waiting.length);
  const place = await page.evaluate(() => { const v = window.game.game.vault; v.n = v.goal; return window.game.world.decor; });
  await until((d) => window.game.world.decor !== d, place);
  check('coffre plein : le live change de lieu', true, await page.$eval('#lieu-t', (e) => e.textContent));
  await until(() => window.game.game.vault.n === 0 && document.getElementById('event').hidden && document.getElementById('win').hidden);
  await page.evaluate(() => { window.game.onLikes(24); window.game.onLikes(25); });
  await until(() => window.game.beat !== null);
  check('palier de likes : danse', true, await page.$eval('#g-likes', (e) => e.textContent));
  await until(() => window.game.beat === null);
  check('aucune erreur JavaScript', errors.length === 0, errors.join(' / '));
} catch (e) {
  check('déroulé complet', false, `${e.message} ${errors.join(' / ')}`);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
