import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Game, PRIZES, DEMO_EXCUSES, isDoudou, isSixSeven, isRude, clean, chance, judge, theme, replyLine, greetLine, shuffled, danceOf, justDance, nextGoal, nextLikes } from '../src/game.js';
import { Duel, Vote, Code } from '../src/plays.js';
import { readable } from '../server/voice.mjs';
import { VOICE, clips } from '../src/lines.js';
import { likesIn, parseChatResponse, parseVideoId, channelLiveUrl } from '../server/youtube.mjs';

test('« 67 » reconnu, mais pas dans un autre nombre', () => {
  for (const s of ['67', '6 7', '6-7 !!', 'six seven', 'SIX SEVENNN', 'SixSeven', 'mdr 67 67']) assert.ok(isSixSeven(s), s);
  for (const s of ['670 euros', '1967', '06 67 12 34 56', 'six cents', 'bonjour']) assert.ok(!isSixSeven(s), s);
});
test('« allo doudou » reconnu sous toutes ses formes', () => {
  for (const s of ['alo doudou', 'ALLÔ DOUDOU !!', 'il y avait la music de allo doudou ducoup gt entrain de danser', 'allo, doudou']) assert.ok(isDoudou(s), s);
  for (const s of ['bonjour', 'mon doudou', 'allo']) assert.ok(!isDoudou(s), s);
});

test('politesse et bonne raison augmentent la chance ; anniversaire = tout le monde gagne', () => {
  assert.ok(chance("Bonjour, c'est pour mon cadeau de Noël s'il vous plaît") > chance('cadeau'));
  assert.ok(chance('cadeau') > chance('donne tout'));
  assert.ok(chance('salut toi', 'santa') > chance('salut toi'));
  assert.equal(chance('donne', 'party'), 1);
  assert.equal(judge('donne connard', 'party', () => 0), 'remark');
});

test('un message grossier est masqué et reçoit une remarque', () => {
  assert.equal(judge('donne connard', null, () => 0), 'remark');
  assert.equal(clean('donne connard !'), 'donne *** !');
  assert.ok(!isRude('je suis content, merci pour la dispute amicale'));
});

test('le riche répond selon l’excuse', () => {
  assert.deepEqual(['ma petite sœur', 'mon chat', 'le sapin', 'mon frigo', 'mes études', 'le dentiste', 'alo doudou', 'merci', 'yo'].map(theme), ['Famille', 'Animal', 'Noel', 'Manger', 'Travail', 'Sante', 'Danse', 'Poli', null]);
  assert.equal(replyLine('accept', 'mon chat a faim', null, () => 0), 'yAnimal');
  assert.equal(replyLine('refuse', 'alo doudou', null), 'nDanse');
});

test('« va-t’en » reste rare et chaque réplique a ses enregistrements', () => {
  const ids = [];
  for (let i = 0; i < 4000; i++) {
    const mode = [null, 'santa', 'party', 'gold'][i % 4];
    const text = DEMO_EXCUSES[i % DEMO_EXCUSES.length];
    ids.push(replyLine('accept', text, mode), replyLine('refuse', text, mode), greetLine(mode));
  }
  assert.ok(ids.filter((i) => i === 'y3').length / 4000 < 0.1);
  for (const id of [...new Set(ids), ...PRIZES.map(([a]) => `a${a}`), ...Object.keys(VOICE)]) {
    assert.ok(VOICE[id], id);
    if (fs.existsSync(new URL('../public/voice/g1-1.mp3', import.meta.url))) for (const f of clips(id)) assert.ok(fs.existsSync(new URL(`../public/${f}`, import.meta.url)), f);
  }
});

test('chaque message fait venir un personnage, même « oui » ou deux messages de la même personne', () => {
  const g = new Game();
  g.add('A', 'oui'); g.add('A', 'mon chat a faim'); g.add('B', '🍅');
  assert.deepEqual(g.waiting.map((x) => x.name), ['@A', '@A', '@B']);
});

test('tirage sans répétition', () => {
  const next = shuffled(['a', 'b', 'c']);
  let prev;
  for (let k = 0; k < 50; k++) {
    const round = [next(), next(), next()];
    assert.equal(new Set(round).size, 3);
    assert.notEqual(round[0], prev);
    prev = round[2];
  }
});

test('gains : bornes du tirage, doublés pendant l’heure dorée, total à jour', () => {
  const g = new Game();
  assert.deepEqual(g.prize(null, () => 0), { tier: 0, base: 100, mult: 1, amount: 100 });
  assert.deepEqual(g.prize('gold', () => 0.99999), { tier: 6, base: 1000000, mult: 2, amount: 2000000 });
  assert.equal(g.total, 2000100);
});

test('la file : ordre, numéros, compteurs, série, messages vides ignorés', () => {
  const g = new Game();
  assert.equal(g.add('Lucas', '   '), null);
  g.add('Lucas', 'bonjour');
  g.add('@Ines', 'merci');
  const a = g.next();
  assert.deepEqual([a.name, a.number, g.waiting.length], ['@Lucas', 1, 1]);
  g.decide(a, null, () => 0);
  g.decide(a, null, () => 0);
  assert.deepEqual([g.stats.accept, g.streak], [2, 2]);
  g.decide(a, null, () => 0.999);
  assert.equal(g.streak, 0);
  assert.equal(g.next().number, 2);
  assert.equal(g.next(), null);
});

test('lecture du chat YouTube', () => {
  assert.equal(parseVideoId('https://youtube.com/shorts/abcdefghijk'), 'abcdefghijk');
  const r = parseChatResponse({ continuationContents: { liveChatContinuation: {
    continuations: [{ timedContinuationData: { continuation: 'c', timeoutMs: 1000 } }],
    actions: [{ addChatItemAction: { item: { liveChatTextMessageRenderer: { id: '1', authorName: { simpleText: '@Lucas' }, message: { runs: [{ text: 'alo doudou' }] } } } } }],
  } } });
  assert.deepEqual([r.messages[0].name, r.messages[0].text, r.continuation], ['@Lucas', 'alo doudou', 'c']);
});

test('toutes les formes de lien de live sont comprises', () => {
  for (const s of ['https://www.youtube.com/watch?v=abcdefghijk&t=3', 'https://youtu.be/abcdefghijk?si=x', 'youtube.com/live/abcdefghijk?feature=share', 'https://m.youtube.com/watch?app=desktop&v=abcdefghijk', 'https://studio.youtube.com/video/abcdefghijk/livestreaming', ' abcdefghijk ']) assert.equal(parseVideoId(s), 'abcdefghijk', s);
  assert.equal(channelLiveUrl('https://m.youtube.com/@MaChaine?si=x'), 'https://www.youtube.com/@MaChaine/live');
  assert.equal(channelLiveUrl('@MaChaine'), 'https://www.youtube.com/@MaChaine/live');
});
test('voix : seul le français est envoyé à la lecture', () => {
  assert.equal(readable('ok طيب merci 🍃'), 'ok merci');
  assert.equal(readable('привет お金'), '');
  assert.equal(readable('slt stp 100€ !!!'), "salut s'il te plaît 100€ !");
});

test('« huss » et « tchiki brr » reconnus, sans confondre d’autres mots', () => {
  for (const s of ['huss', 'HUSS HUSS HUSS', 'husss huss', 'hush']) assert.equal(danceOf(s), 'huss', s);
  for (const s of ['tchiki brr', 'TCHIKI BRRRR', 'tchikibrr', 'chiki brr', 'tchiki']) assert.equal(danceOf(s), 'tchiki', s);
  for (const s of ['brrr il fait froid', 'hussard', 'un kiki', 'bonjour']) assert.equal(danceOf(s), null, s);
  assert.ok(justDance('huss huss huss !'));
  assert.ok(!justDance('huss, mon chat a faim'));
  assert.equal(replyLine('accept', 'huss huss'), 'yHuss');
  assert.equal(replyLine('accept', 'tchiki brr'), 'yTchiki');
});
test('nouveaux thèmes d’excuse ; un deuil n’est jamais refusé ni moqué', () => {
  const cases = { 'un dinosaure a mangé mon devoir': 'Fou', 'des robux svp': 'Jeu', 'je suis abonné': 'Abo', 'on partage moitié moitié': 'Deal', "je t'aime": 'Flatte', 'pour ma copine': 'Amour', 'papier toilette': 'Caca', "donne moi de l'argent": 'Tout', "j'ai raté le bus": 'Bouge', 'mon papi est mort': 'Deuil' };
  for (const [s, t] of Object.entries(cases)) assert.equal(theme(s), t, s);
  assert.notEqual(theme('je suis mort de rire'), 'Deuil');
  assert.equal(judge('mon papi est mort', null, () => 0.999), 'accept');
  assert.equal(replyLine('accept', 'mon papi est mort', null, () => 0), 'yDeuil');
});
test('un habitué et le plus riche sont reconnus ; file longue = phrases courtes', () => {
  assert.equal(greetLine(null, { top: true, back: true }, () => 0), 'gTop');
  assert.match(greetLine(null, { back: true }, () => 0), /^gBack/);
  for (let i = 0; i < 20; i++) assert.match(greetLine(null, { busy: true }), /^(gs\d|g2|g5)$/);
  const g = new Game();
  assert.equal(g.king, null);
  g.credit('@A', 100); g.credit('@B', 300); g.credit('@A', 250);
  assert.deepEqual(g.king, ['@A', 350]);
});
test('objectifs du coffre et des likes', () => {
  assert.deepEqual([nextGoal(30, 480), nextGoal(30, 60), nextGoal(30, 9999), nextGoal(500, 1)], [30, 240, 20, 500]);
  assert.deepEqual([0, 24, 25, 99, 100, 950, 1000, 1499].map(nextLikes), [25, 25, 50, 100, 200, 1000, 1500, 1500]);
  assert.equal(likesIn('{"likeCountIfIndifferentNumber":"1234"}'), 1234);
  assert.equal(likesIn('{}'), null);
});
test('duel : une voix par personne, le camp le plus nombreux gagne', () => {
  const d = new Duel();
  assert.equal(d.winner, null);
  assert.ok(d.take('A', 'huss huss'));
  assert.ok(d.take('A', 'HUSS'));
  assert.ok(d.take('B', 'tchiki brr'));
  assert.equal(d.winner, null);
  assert.ok(!d.take('C', 'mon chat a faim'));
  d.take('C', 'tchiki');
  assert.equal(d.winner, 'tchiki');
  assert.deepEqual(d.voters('tchiki'), ['@B', '@C']);
});
test('vote : OUI ou NON seulement, et pas pour soi-même', () => {
  const v = new Vote({ name: '@Moi' });
  assert.ok(v.take('Moi', 'oui'));
  assert.equal(v.count('accept'), 0);
  for (const [n, t] of [['A', 'OUI !!'], ['B', 'ouiii oui'], ['C', 'non']]) assert.ok(v.take(n, t), t);
  assert.ok(!v.take('D', 'non mais mon chat a faim'));
  assert.equal(v.winner, 'accept');
  const g = new Game();
  assert.equal(g.decide({ raw: 'cadeau', verdict: 'refuse' }, null, () => 0), 'refuse');
});
test('code du coffre : indices, bornes, premier gagnant', () => {
  const c = new Code(() => 0.5); // 26
  assert.ok(!c.take('A', 'bonjour'));
  assert.ok(!c.take('A', '99'));
  c.take('A', '10');
  assert.deepEqual([c.low, c.high, c.last.hint], [11, 50, 'PLUS GRAND']);
  c.take('B', 'le 40');
  assert.deepEqual([c.low, c.high, c.last.hint], [11, 39, 'PLUS PETIT']);
  c.take('C', '26 !');
  c.take('D', '26');
  assert.equal(c.found, '@C');
});
