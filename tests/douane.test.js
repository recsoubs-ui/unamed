import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Border, DEMO_REASONS, chance, giftLevel, isSmuggling, judge, replyLine, theme } from '../src/douane/game.js';
import { VOICE, CASTS } from '../src/douane/lines.js';
import { echo, reply, THEMED } from '../src/douane/replies.js';

test('la contrebande et les insultes mènent en prison', () => {
  assert.equal(judge('je transporte de la contrebande', null, () => 0), 'jail');
  assert.equal(judge("j'ai de faux papiers", null, () => 0), 'jail');
  assert.equal(judge('laisse passer connard', 'open', () => 0, true), 'jail');
  assert.equal(replyLine('jail', 'laisse passer connard', null), 'dpRude');
  assert.equal(replyLine('jail', 'contrebande', null), 'dpContrebande');
  for (const s of ['je pars en vacances', "je viens dans l'armée", 'mon vélo', 'je rentre à la maison']) assert.equal(isSmuggling(s), false, s);
});
test('une bonne raison polie passe plus souvent', () => {
  assert.ok(chance("Bonjour, je viens voir ma grand-mère s'il vous plaît") > 0.75);
  assert.ok(chance('yo') < 0.1);
  assert.ok(chance('Ouvre la barrière vite !') < 0.3);
  assert.equal(judge('nimporte quoi', 'open', () => 0.99), 'accept');
});
test('thèmes : chaque réponse a sa réplique enregistrée', () => {
  assert.equal(theme('je pars en vacances'), 'Vacances');
  assert.equal(theme('je livre un colis'), 'Travail');
  assert.equal(theme('67'), 'Danse');
  for (const r of [...DEMO_REASONS, 'mon chien', 'mon sapin', 'je suis malade', 'merci']) for (const v of ['accept', 'refuse', 'jail']) for (const m of [null, 'santa', 'open']) {
    const id = replyLine(v, r, m, () => 0.1);
    assert.ok(VOICE[id], `${id} pour « ${r} »`);
  }
});
test('toutes les répliques ont leurs fichiers son', () => {
  for (const id of Object.keys(VOICE)) for (const n of [1, 2]) assert.ok(fs.existsSync(`public/voice/${id}-${n}.mp3`), id);
  for (const c of CASTS) {
    assert.ok(c.happy.length && c.sad.length);
    for (const r of [...c.happy, ...c.sad]) assert.ok(fs.existsSync(`public/voice/${r.id}-1.mp3`), r.id);
  }
  assert.ok(fs.existsSync('public/audio/musique-douane.mp3'));
  for (const s of ['carin', 'carout', 'barrier', 'cage', 'wave', 'crush', 'chase']) assert.ok(fs.existsSync(`public/sfx/${s}.mp3`), s);
});
test('Super Chat : montant lu dans plusieurs monnaies', () => {
  const cases = [[null, 0], ['1,99 €', 1], ['5,00 €', 2], ['€5.00', 2], ['US$10.00', 3], ['10,00 €', 3], ['1 000,00 €', 3], ['¥500', 1], ['ARS 5,000.00', 1], [true, 1], ['4.99 £', 1]];
  for (const [paid, level] of cases) assert.equal(giftLevel(paid), level, String(paid));
});
test('Super Chat : passe devant, dans l’ordre des paiements, et entre d’office', () => {
  const g = new Border();
  g.add('A', 'un');
  g.add('B', 'deux');
  g.add('C', '', '2,00 €');
  g.add('D', 'bonjour', '5,00 €');
  assert.deepEqual(g.waiting.map((w) => w.name), ['@C', '@D', '@A', '@B']);
  assert.equal(g.decide(g.next(), null, () => 0.99), 'accept');
  assert.equal(g.add('E', '   '), null);
});
test('le douanier reprend la raison du conducteur', () => {
  const cases = [
    ['pour faire la fête !!!', 'Faire la fête ? '],
    ["j'ai mach", "J'ai mach ? "],
    ['Bonjour, je viens voir ma grand-mère', 'Voir votre grand-mère ? '],
    ["Bonjour monsieur, je veux aller à la plage s'il vous plaît", 'Aller à la plage ? '],
    ['67', '67 ? '],
    ['coucou', ''],
    ['😂😂', ''],
    ['merci', ''],
    ['youpi', 'Youpi ? '],
    ['je veux ouvrir une très grande boulangerie avec mes trois cousins', 'Ouvrir une très grande boulangerie avec… ? '],
  ];
  for (const [text, out] of cases) assert.equal(echo(text), out, text);
  assert.ok(!/connard/i.test(reply('refuse', 'laisse passer connard')));
});
test('chaque thème a une réponse écrite, qui tient dans la boîte', () => {
  for (const t of ['Noël', 'maman', 'mon chat', 'pizza', 'travail', 'dentiste', 'vacances', 'fête', 'foot', 'amour', '67', 'bonjour', 'zut']) for (const v of ['accept', 'refuse', 'jail']) for (let i = 0; i < 6; i++) {
    const r = reply(v, t);
    assert.ok(r.length > 10 && r.length < 100, r);
    assert.match(r, { accept: /Entrez|Passez|entrez|Filez|levée/, refuse: /Refusé !$/, jail: /prison !$/ }[v]);
  }
  assert.equal(THEMED.length, 12);
});
