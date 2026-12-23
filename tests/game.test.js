import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Game, PRIZES, DEMO_EXCUSES, isDoudou, isSixSeven, isRude, clean, chance, judge, theme, replyLine, greetLine, shuffled } from '../src/game.js';
import { readable } from '../server/voice.mjs';
import { VOICE } from '../src/lines.js';
import { parseChatResponse, parseVideoId, channelLiveUrl } from '../server/youtube.mjs';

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

test('« va-t’en » reste rare et chaque réplique a ses deux enregistrements', () => {
  const ids = [];
  for (let i = 0; i < 4000; i++) {
    const mode = [null, 'santa', 'party', 'gold'][i % 4];
    const text = DEMO_EXCUSES[i % DEMO_EXCUSES.length];
    ids.push(replyLine('accept', text, mode), replyLine('refuse', text, mode), greetLine(mode));
  }
  assert.ok(ids.filter((i) => i === 'y3').length / 4000 < 0.1);
  for (const id of [...new Set(ids), ...PRIZES.map(([a]) => `a${a}`), ...Object.keys(VOICE)]) {
    assert.ok(VOICE[id], id);
    if (fs.existsSync(new URL('../public/voice/g1-1.mp3', import.meta.url))) for (const take of [1, 2]) assert.ok(fs.existsSync(new URL(`../public/voice/${id}-${take}.mp3`, import.meta.url)), `${id}-${take}`);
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
