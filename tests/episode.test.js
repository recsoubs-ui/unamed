import test from 'node:test';
import assert from 'node:assert/strict';
import { GROUPS, PRESETS, RULES, breaksRule, defaults, goalOf, mix, preset, randomLive, repair } from '../src/douane/episode.js';
import { judge } from '../src/douane/game.js';
import { COSTUMES } from '../src/douane/costumes.js';
import { BOOTHS, CARS, SKIES } from '../src/douane/themes.js';

const keys = (id) => Object.keys(GROUPS.find((g) => g.id === id).list);
test('par défaut, le jeu habituel', () => {
  assert.deepEqual(preset('classic'), defaults());
  for (const g of GROUPS) if (g.type === 'one') assert.equal(defaults()[g.id], keys(g.id)[0], g.id);
  assert.deepEqual(defaults().events, keys('events'));
});
test('chaque choix existe vraiment dans le jeu', () => {
  assert.deepEqual(keys('officer').sort(), ['cop', ...Object.keys(COSTUMES)].sort());
  assert.deepEqual(keys('sky'), Object.keys(SKIES));
  assert.deepEqual(keys('booth'), Object.keys(BOOTHS));
  assert.deepEqual(keys('cars'), Object.keys(CARS));
  assert.deepEqual(keys('rule'), ['none', ...Object.keys(RULES)]);
});
test('les thèmes tout prêts ne citent que des choix connus', () => {
  for (const [id, [, , set]] of Object.entries(PRESETS)) for (const k in set) assert.deepEqual([...preset(id)[k]].sort(), [...set[k]].sort(), `${id}.${k}`);
});
test('réglages abîmés ou anciens : valeurs habituelles', () => {
  assert.deepEqual(repair(null), defaults());
  assert.deepEqual(repair({ sky: 'vert', officer: 'toString', events: 'x', exits: [], title: 5 }), defaults());
  assert.deepEqual(repair({ events: [] }).events, []); // aucune surprise : permis
  for (let i = 0; i < 200; i++) { const m = mix(defaults()); assert.deepEqual(repair(m), m); assert.equal(m.title, ''); }
});
test('règle du live : il faut la respecter, sauf Super Chat ou frontière ouverte', () => {
  const lucky = () => 0;
  for (const rule in RULES) {
    assert.ok(breaksRule(rule, 'Zut'), rule);
    assert.ok(!breaksRule(rule, RULES[rule].fix('Je viens voir la mer')), rule);
    assert.equal(judge('Zut', null, lucky, false, { rule }), 'refuse');
    assert.equal(judge(RULES[rule].fix('Je viens voir la mer'), null, lucky, false, { rule }), 'accept');
    assert.equal(judge('Zut', null, lucky, true, { rule }), 'accept');
    assert.equal(judge('Zut', 'open', lucky, false, { rule }), 'accept');
    assert.match(RULES[rule].no, /Refusé !$/);
  }
  assert.equal(judge('Zut', null, lucky), 'accept');
});
test('humeur du douanier', () => {
  const at = (mood) => judge('je viens voir mamie', null, () => 0.6, false, { mood });
  assert.deepEqual(['normal', 'kind', 'strict'].map(at), ['refuse', 'accept', 'refuse']);
  assert.equal(judge('connard', null, () => 0, false, { mood: 'kind' }), 'jail');
});
test('objectif du live', () => {
  assert.equal(goalOf(defaults()), null);
  assert.deepEqual(goalOf({ goal: 'accept200' }), { stat: 'accept', target: 200, text: '200 HABITANTS' });
  assert.equal(goalOf({ goal: 'jail25' }).stat, 'jail');
});
test('mode aléatoire : jamais deux fois le même thème, objectif et durée gardés', () => {
  let last = null;
  for (let i = 0; i < 300; i++) {
    const r = randomLive({ ...defaults(), goal: 'jail25', length: 'm60' }, last);
    assert.notEqual(r.theme, last);
    assert.notEqual(r.theme, 'classic');
    assert.deepEqual([r.ep.goal, r.ep.length, r.ep.title], ['jail25', 'm60', preset(r.theme).title]);
    assert.deepEqual(repair(r.ep), r.ep);
    last = r.theme;
  }
});
