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
  // Hasard fixé : une bonne raison polie passe, le reste est refusé
  await page.evaluate(() => { const g = window.game.game; const d = g.decide.bind(g); g.decide = (a, m) => d(a, m, () => 0.6); });
  await page.type('#source', '@moi');
  check('démo décochée quand un live est indiqué', !(await page.$eval('#demo', (e) => e.checked)));
  await page.click('#setup button');

  await until(() => document.getElementById('talk').classList.contains('driver') && document.getElementById('talk').textContent.includes('cadeau'));
  check('message du chat YouTube dit par le conducteur', true, await text('#talk'));
  check('la voiture est arrêtée devant la barrière fermée', await page.evaluate(() => Math.abs(window.game.front.car.root.position.z) < 0.05 && !window.game.world.open));
  check('la musique tourne, plus bas pendant les voix', await page.evaluate(() => { const m = window.game.musicState(); return m.playing && m.level < m.full; }));
  await until(() => document.getElementById('ink').className === 'accept' && document.getElementById('talk').classList.contains('officer'));
  check('accepté : la réponse reprend la raison', /cadeau/.test(await text('#talk')), await text('#talk'));
  check('la barrière se lève aussitôt, confettis, bras en l’air', await page.evaluate(() => window.game.world.open && window.game.particles() > 20 && window.game.front.car.driver.pose === 'cheer'));
  check('plus aucun métier', !/MÉTIER/i.test(await text('#stage')));
  await until(() => [...window.game.cars].some((p) => p.car.root.position.z > 4));
  await shot('1-passe');
  check('la voiture passe', true);

  await until(() => window.game.beat !== null && document.getElementById('shout').textContent);
  check('« alo doudou » : danse et grand titre', (await text('#shout')) === 'ALLÔ\u00a0DOUDOU\u00a0!');
  await until(() => document.getElementById('ink').className === 'refuse');
  check('refusé : le conducteur est triste', await page.evaluate(() => window.game.front.car.driver.mood === 'sad'));
  await until(() => /RÉTRÉCI|CONGELÉ|DÉCOLLAGE|TOUPIE|TAMPONNÉ|BON\u00a0VOL/.test(document.getElementById('shout').textContent));
  check('refusé : sa réponse reste affichée pendant l’effet', /Refusé !$/.test(await text('#talk')), `${await text('#shout')} / ${await text('#talk')}`);

  await until(() => /PRISON/.test(document.getElementById('shout').textContent));
  await shot('2-prison');
  const spoken = await page.evaluate(() => window.__spoken.join(' | '));
  check('insulte : prison, gros mot ni affiché ni lu', !/connard/i.test(spoken) && (await text('#card-text')).includes('***'), await text('#card-text'));
  check('compteurs 1 / 1 / 1', (await page.$$eval('#n-accept,#n-refuse,#n-jail', (e) => e.map((x) => x.textContent).join(','))) === '1,1,1');
  await until(() => !window.game.front && ![...window.game.cars].some((p) => p.tag.textContent));
  check('les voitures parties sont retirées', true);

  // Les départs, un par un
  for (const id of ['shrink', 'ice', 'rocket', 'spin', 'stamp', 'balloon', 'ufo']) {
    await page.evaluate((i) => { const { EXITS } = window.game; window.__e ||= { ...EXITS }; for (const k in EXITS) EXITS[k] = window.__e[i]; window.game.onMessage({ name: '@R', text: 'zut' }); }, id);
    await until(() => window.game.front);
    await until(() => !window.game.front && window.game.game.waiting.length === 0);
    check(`départ ${id} joué jusqu’au bout`, true);
  }
  await page.evaluate(() => Object.assign(window.game.EXITS, window.__e));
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
  // Mot secret
  const send = (name, t) => page.evaluate((n, x) => window.game.onMessage({ name: n, text: x }), name, t);
  await send('@A', 'yo'); await send('@B', 'yo yo'); await send('@C', 'yo yo yo'); await send('@Malin', 'Sésame bonjour');
  check('mot secret : devant tout le monde, jamais affiché', await page.evaluate(() => { const g = window.game.game.waiting.find((x) => x.name === '@Malin') || {}; return g.first && !/s[ée]same/i.test(g.text) && window.game.game.waiting.findIndex((x) => x.name === '@Malin') <= 0; }));
  await until(() => !window.game.front && window.game.game.waiting.length === 0);
  // Vote du chat
  await page.evaluate(() => window.game.voteNow());
  await send('@V', 'je ramène un truc');
  await until(() => window.game.vote);
  for (const [n, t] of [['@A', 'oui'], ['@B', 'OUIII'], ['@C', 'non'], ['@C', 'oui il passe']]) await send(n, t);
  check('vote : une voix par personne, aucune voiture en plus', await page.evaluate(() => window.game.vote.yes === 3 && window.game.vote.no === 0 && window.game.game.waiting.length === 0));
  await shot('4-vote');
  await until(() => document.getElementById('ink').className === 'accept');
  check('vote : le chat a décidé', /3 à 0/.test(await text('#talk')), await text('#talk'));
  await send('@Lent', 'oui');
  check('un vote en retard ne devient pas une voiture', await page.evaluate(() => window.game.game.waiting.length === 0));
  await until(() => !window.game.front && document.getElementById('vote').hidden);
  // Un spectateur devient douanier et décide
  await send('@Chef', 'yo'); await send('@Suivant', 'yo');
  await until(() => window.game.game.waiting.length === 1);
  await page.evaluate(() => { window.__done = false; window.game.startMode('deputy').then(() => (window.__done = true)); });
  await until(() => window.__done);
  check('un spectateur de la file tient la cabine', await page.evaluate(() => window.game.world.officer === window.game.world.deputy && window.game.deputy.name === '@Suivant' && window.game.game.waiting.length === 0));
  await until(() => !window.game.front);
  await send('@Test', 'je ramène un truc');
  await until(() => /À TOI DE DÉCIDER/.test(document.getElementById('vote').textContent) && !document.getElementById('vote').hidden);
  await shot('5-douanier');
  await send('@Suivant', 'oui');
  await until(() => document.getElementById('ink').className === 'accept');
  check('le spectateur douanier décide', true);
  await until(() => !window.game.front);
  await page.evaluate(() => window.game.endMode());
  await until(() => window.game.mode === null && !window.game.deputy);
  check('le douanier reprend son poste', await page.evaluate(() => window.game.world.officer === window.game.world.guard));
  // Moutons
  await page.evaluate(() => window.game.surprise('sheep'));
  await send('@Compteur', String(await page.evaluate(() => window.game.quiz.n)));
  check('moutons : bonne réponse, coupe-file', await page.evaluate(() => [window.game.front?.tag.textContent, window.game.game.waiting[0]?.name].some((n) => /@Compteur/.test(n || ''))));
  await until(() => !window.game.front && window.game.game.waiting.length === 0);
  // Classement
  await send('@Compteur', '!moi');
  check('!moi : temps sur le live', /@Compteur : \d+ min/.test(await text('#tip')), await text('#tip'));
  // Tsunami géant à 300 personnes en attente
  const before = await page.evaluate(() => { const n = window.game.game.stats.accept; for (let i = 0; i < 301; i++) window.game.onMessage({ name: `@Spectateur${i}`, text: 'bonjour' }); return n; });
  await until(() => !document.getElementById('names').hidden);
  check('tsunami géant : tous les pseudos défilent', (await page.$$eval('#names span', (e) => e.length)) >= 299);
  await until(() => window.game.game.waiting.length === 0);
  check('tsunami géant : toute la file passe', (await page.evaluate(() => window.game.game.stats.accept)) >= before + 300);
  await until(() => window.game.mode === 'open' && document.getElementById('talk').hidden);
  check('la ville grandit et ouvre la frontière', /GRANDE VILLE/.test(await text('#goal')), await text('#goal'));
  await page.evaluate(() => window.game.endMode());
  await until(() => window.game.mode === null && !window.game.front);
  for (const id of ['chase', 'alien', 'disco', 'open', 'santa']) {
    await page.evaluate((i) => { window.__done = false; window.game.surprise(i).then(() => (window.__done = true)); }, id);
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
