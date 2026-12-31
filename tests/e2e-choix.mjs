// Les choix du live, dans un vrai Chrome. Même usage que e2e-douane.mjs, avec YT_MOCK=1.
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
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const until = (fn, ...a) => page.waitForFunction(fn, { timeout: Number(process.env.WAIT) || 25000, polling: 50 }, ...a);
  const text = (s) => page.$eval(s, (e) => e.textContent);
  const shot = (n) => OUT && page.screenshot({ path: `${OUT}/${n}.png` });
  const chip = (group, name) => page.evaluate((g, n) => [...document.querySelectorAll(`${g} .chip`)].find((b) => b.textContent.endsWith(n)).click(), group, name);
  const open = () => page.evaluate(() => { const p = document.getElementById('panel'); if (!p.open) p.showModal(); });
  const close = () => page.evaluate(() => document.getElementById('panel').close());
  const load = async () => {
    await page.goto(URL + (process.env.SPEED ? `?speed=${process.env.SPEED}` : ''), { waitUntil: 'load' });
    await until(() => window.game);
  };
  await load();

  // --- Thèmes et choix ---
  check('écran habituel au départ', (await text('#title')) === 'PASSE LA DOUANE' && (await text('#cta')) === 'ÉCRIS TA RAISON DANS LE CHAT !');
  await chip('.themes', 'Pirates');
  check('thème Pirates : titre, douanier, plein jour', await page.evaluate(() => document.getElementById('title').textContent === 'DOUANE DES PIRATES' && window.game.world.costume === 'pirate' && window.game.world.weather.kind === 'none'));
  for (const t of ['Far West', 'Royaume', 'Espace', 'Grand froid', 'Bonbon', 'Nuit magique', 'Futur', 'La ferme', 'Vieux film', 'Chaos']) await chip('.themes', t);
  for (let i = 0; i < 12; i++) await page.click('#mix');
  const all = await page.$$eval('#episode .chip', (b) => { b.forEach((x) => x.click()); return b.length; });
  check(`les ${all} boutons de choix marchent sans erreur`, errors.length === 0, errors.slice(0, 3).join(' / '));
  if (await page.$eval('#random', (b) => b.getAttribute('aria-pressed') === 'true')) await page.click('#random');
  await chip('.themes', 'Classique');
  check('« Classique » remet tout comme avant', await page.evaluate(() => document.getElementById('title').textContent === 'PASSE LA DOUANE' && document.getElementById('cta').querySelector('em') !== null && window.game.world.costume === 'cop' && window.game.world.sun.intensity === 2.3));
  // Un titre très long doit tenir à l'écran
  await page.type('#ep-title input', 'WWWWWWWWWWWWWWWWWWWWWWWWWWW');
  await page.type('#ep-cta input', 'Dis bonjour au grand chef des douanes');
  await page.keyboard.press('Enter');
  check('titre et phrase au choix, sans déborder', await page.evaluate(() => ['title', 'cta'].every((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }) && document.getElementById('cta').textContent === 'DIS BONJOUR AU GRAND CHEF DES DOUANES'.slice(0, 36)));
  check('« OK » sur le clavier ne relance pas le live', await page.$eval('#panel', (e) => e.open));

  // --- Une règle, un objectif, une fin ---
  await chip('.themes', 'Royaume');
  await chip('#ep-goal', '50 habitants');
  await chip('#ep-rule', 'Être poli');
  await page.click('#setup button'); // « Appliquer »
  await close();
  await page.evaluate(() => { window.game.game.waiting.length = 0; });
  await until(() => !window.game.front && !window.game.mode);
  await page.evaluate(() => { const g = window.game.game; const d = g.decide.bind(g); g.decide = (a, m) => d(a, m, () => 0.99); }); // malchance : refusé
  await page.evaluate(() => window.game.onMessage({ name: '@Malpoli', text: 'je veux entrer' }));
  await until(() => /politesse/.test(document.getElementById('talk').textContent));
  check('règle « être poli » : refusé avec la bonne raison', /^ROI/.test(await text('#talk')), await text('#talk'));
  await until(() => !window.game.front);
  await page.evaluate(() => { window.game.game.stats.accept = 50; });
  await until(() => /OBJECTIF/.test(document.getElementById('event').textContent));
  await until(() => document.getElementById('win').hidden && window.game.beat === null && document.getElementById('shout').hidden);
  check('objectif atteint : fêté une seule fois', true);
  await page.evaluate(() => { window.game.endIn = 0; });
  await until(() => !document.getElementById('end').hidden);
  await shot('fin');
  check('fin du live : résultats à l’écran', /habitants/.test(await text('#end')), (await text('#end p')).replace(/\n/g, ', '));
  await until(() => document.getElementById('end').hidden);
  check('le jeu reprend après l’écran de fin', true);

  await load();
  check('choix gardés après rechargement', (await text('#title')) === 'LA DOUANE DU ROI' && await page.$eval('#ep-officer .chip[aria-pressed=true]', (b) => b.textContent === 'Roi'));
  check('aucune erreur JavaScript', errors.length === 0, errors.slice(0, 5).join(' / '));
} catch (e) {
  check('déroulé complet', false, `${e.message} ${errors.slice(0, 5).join(' / ')}`);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
