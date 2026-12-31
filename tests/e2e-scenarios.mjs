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
  /** Fin du vote : les secondes restantes sont passées, pas les voix. */
  const close = () => page.evaluate(() => { window.game.scene.poll.left = 0.1; });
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
    check('tirage : scénario, 2 à 4 surprises, objectif', drawn.scenario && drawn.live.length >= 2 && drawn.live.length <= 4 && drawn.ep.goal !== 'none', `${drawn.scenario} / ${drawn.live} / ${drawn.ep.goal}`);
    check('titre et miniature proposés', await page.$$eval('#pitch input', (i) => i.every((x) => x.value.length > 5)), await page.$$eval('#pitch input', (i) => i.map((x) => x.value).join(' // ')));
    await page.$eval('#pitch', (e) => e.scrollIntoView());
    await shot('panneau');
    await page.click('#draw');
    check('« Tirer un autre live » change le scénario', (await page.evaluate(() => window.game.regie().scenario)) !== drawn.scenario);
    await page.evaluate(() => [...document.querySelectorAll('#ep-scenario .chip')].find((b) => b.textContent === 'Grève du douanier').click());
    await page.$eval('#source', (e) => { e.value = '@TEST_chaine'; });
    await page.click('#setup button'); // vrai chemin : serveur, puis chat
    await until(() => window.game.scene?.poll?.votes.size === 3);
    check('votes de TEST reçus par le serveur : 1 voix et 2 voix', await page.evaluate(() => window.game.scene.id === 'greve' && window.game.scene.poll.count('2') === 2 && window.game.scene.poll.count('1') === 1));
    check('les votes ne créent pas de voiture', await page.evaluate(() => window.game.game.waiting.length === 0 && !window.game.front));
    check('le live joue le scénario affiché, et le note dans l’historique', await page.evaluate(() => Object.values(localStorage).some((v) => v.includes('"scenarios":["greve"'))));
    check('aucun réglage de faux spectateurs', !(await page.$('#demo')));
    check('le panneau tient à l’écran', await fits());
    await shot('greve-vote');
    const wanted = await page.evaluate(() => window.game.scene.team[1].officer);
    await close();
    await until((w) => window.game.world.costume === w, wanted);
    check('grève : l’élu du chat prend le poste', true, wanted);
    await shot('greve-elu');

    await scenario('Évasion');
    await page.evaluate(() => { const g = window.game.game; const d = g.decide.bind(g); g.decide = (a, m) => d(a, m, () => 0.99); });
    await say(['PRISONNIER', 'zut alors']);
    await until(() => window.game.game.stats.jail === 1);
    check('évasion : un refusé va en prison', !/contrebande/i.test(await text('#talk')), await text('#talk'));
    await page.evaluate(() => { window.game.scene.rest = 0; });
    await until(() => window.game.scene.poll);
    await say(['A', 'libère'], ['B', 'LIBÈRE'], ['C', 'bloque']);
    await until(() => document.querySelectorAll('#scene span').length === 2);
    await shot('evasion-vote');
    check('évasion : 2 voix contre 1', (await page.$$eval('#scene span b', (b) => b.map((x) => x.textContent).join('-'))) === '2-1');
    await close();
    await until(() => window.game.game.stats.jail === 0 && window.game.game.stats.accept >= 1);
    check('évasion : le prisonnier est libéré', /EST LIBRE/.test(await text('#scene > b')), await text('#scene > b'));
  } else {
    await page.click('#setup button');
    await scenario('Procès');
    await page.evaluate(() => { const g = window.game.game; const d = g.decide.bind(g); g.decide = (a, m) => d(a, m, () => 0.99); });
    await say(['ACCUSE', 'je suis un pilote de course']);
    await until(() => window.game.scene.poll);
    await say(['A', 'innocent'], ['B', 'pas coupable'], ['C', 'coupable']);
    await until(() => document.querySelector('#scene span.top b')?.textContent === '2');
    check('procès : votes comptés, panneau à l’écran', await fits());
    await shot('proces-vote');
    await close();
    await until(() => window.game.game.stats.accept === 1);
    check('procès : innocenté par le chat', true, await text('#scene > b'));

    await scenario('Contrebande');
    await say(['Ines_77', 'bonjour'], ['Karim', 'je viens voir la mer avec toute ma famille'], ['MaxLeGrand', 'on peut passer ?']);
    await until(() => window.game.scene.poll);
    const guilty = await page.evaluate(() => window.game.scene.guilty + 1);
    await say(['A', String(guilty)], ['B', String(guilty)], ['C', String((guilty % 3) + 1)]);
    await page.evaluate(() => { window.game.scene.poll.left = 20; });
    await until(() => /INDICE/.test(document.querySelector('#scene > p').textContent));
    check('contrebande : indice et panneau à l’écran', await fits(), await text('#scene > p'));
    await shot('contrebande-vote');
    await close();
    await until(() => window.game.game.stats.jail === 1 && window.game.game.stats.accept === 3);
    check('contrebande : le bon coffre en prison, les deux autres passent', true);

    await scenario('Juge corrompu');
    await until(() => !window.game.front);
    await page.evaluate(() => { window.game.scene.secret = { text: 'METTRE UN CHIFFRE', ok: (s) => /\d/.test(s), guess: /chiffre/, clue: 'IL ADORE COMPTER' }; });
    await say(['A', 'j’ai 3 valises']);
    await until(() => window.game.game.stats.accept === 4);
    await shot('juge');
    await say(['B', 'règle mettre un chiffre']);
    await until(() => /@TEST_B A TROUVÉ/.test(document.querySelector('#scene > b').textContent));
    check('juge : règle trouvée par le chat', true, await text('#scene > p'));

    // Surprise choisie par le chat
    await page.evaluate(() => { for (const b of document.querySelectorAll('#ep-events .chip')) if (b.getAttribute('aria-pressed') !== String(/Moutons|Disco/i.test(b.textContent))) b.click(); });
    await page.evaluate(() => [...document.querySelectorAll('#ep-pace .chip')].at(-1).click());
    const next = await page.evaluate(() => window.game.regie().next);
    check('prochaine surprise dans 8 à 12 min', next >= 480 && next <= 720, `${next} s`);
    await page.evaluate(() => { window.game.game.wishes.reset(); window.game.nextEvent = 0; });
    await until(() => /ÉCRIS POUR LANCER/.test(document.getElementById('santa').textContent) || /ÉCRIS/.test(document.getElementById('santa').textContent));
    await new Promise((r) => setTimeout(r, 2000));
    check('sans message, la surprise attend', !(await page.evaluate(() => window.game.mode)), await text('#santa'));
    const events = await page.evaluate(() => window.game.ep.events);
    await say(['A', 'disco !'], ['B', 'on veut la disco'], ['C', 'mouton']);
    await until(() => /CHOISI PAR LE CHAT/.test(document.getElementById('win').textContent));
    check('surprise réclamée par 2 personnes sur 3', /DISCO.*×2/.test(await text('#win')), `${events} : ${await text('#win')}`);
    await shot('surprise');
    await until(() => window.game.mode === 'disco');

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
