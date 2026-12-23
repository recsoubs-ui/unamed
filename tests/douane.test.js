import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Border, JOBS, DEMO_REASONS, chance, giftLevel, isSmuggling, judge, replyLine, theme } from '../src/douane/game.js';
import { VOICE, CASTS, clips } from '../src/douane/lines.js';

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
  for (const id of Object.keys(VOICE)) for (const f of clips(id)) assert.ok(fs.existsSync(`public/${f}`), f);
  for (const c of CASTS) {
    assert.ok(c.happy.length && c.sad.length);
    for (const r of [...c.happy, ...c.sad]) assert.ok(fs.existsSync(`public/voice/${r.id}-1.mp3`), r.id);
  }
  JOBS.forEach((_, i) => assert.ok(VOICE[`dj${i}`]));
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
test('métiers : on obtient souvent celui dont on parle', () => {
  const g = new Border();
  assert.equal(JOBS[g.job('je veux ouvrir une boulangerie', () => 0.1)][0], 'BOULANGER');
  assert.equal(JOBS[g.job('coucou', () => 0)][0], 'FACTEUR');
  assert.equal(JOBS[g.job('coucou', () => 0.9999)][0], 'MAIRE');
});
