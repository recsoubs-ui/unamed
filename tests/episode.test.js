import test from 'node:test';
import assert from 'node:assert/strict';
import { GROUPS, PRESETS, RULES, breaksRule, defaults, goalOf, inSeason, mix, pitch, preset, randomLive, repair } from '../src/douane/episode.js';
import { DEMO_REASONS, chance, judge } from '../src/douane/game.js';
import { COSTUMES } from '../src/douane/costumes.js';
import { BOOTHS, CARS, SKIES } from '../src/douane/themes.js';

const NOEL = new Date('2026-12-20T12:00');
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
test('règle du live : un bonus quand on la suit, jamais un refus automatique', () => {
  const lucky = () => 0;
  for (const rule in RULES) {
    assert.ok(breaksRule(rule, 'Zut'), rule);
    assert.ok(!breaksRule(rule, RULES[rule].fix('Je viens voir la mer')), rule);
    assert.equal(judge('Zut', null, lucky, false, { rule }), 'accept');
    assert.ok(chance(RULES[rule].fix('Je viens voir la mer'), null, { rule }) > chance('Je viens voir la mer', null, { rule: 'none' }), rule);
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
test('mode aléatoire : 400 lives de suite, chacun différent du précédent', () => {
  let ep = { ...defaults(), length: 'm60' };
  let past = {};
  for (let i = 0; i < 400; i++) {
    const r = randomLive(ep, past);
    ep = r.ep;
    assert.deepEqual(repair(ep), ep);
    assert.notEqual(r.theme, past.theme);
    assert.notEqual(r.theme, 'classic');
    assert.ok(ep.events.length >= 2 && ep.events.length <= 4 && new Set(ep.events).size === ep.events.length, String(ep.events));
    assert.notDeepEqual(ep.events, past.events);
    assert.ok(ep.goal !== 'none' && ep.goal !== past.goal);
    assert.ok(ep.scenario !== 'none' && !past.scenarios?.includes(ep.scenario));
    assert.ok(!(ep.goal === 'refuse100' && ['evasion', 'proces', 'contrebande'].includes(ep.scenario)), 'objectif impossible');
    assert.deepEqual([ep.length, ep.pace], ['m60', 'live']);
    assert.equal(ep.rule, 'none');
    assert.ok(!['night', 'storm', 'red'].includes(ep.sky) && ep.image !== 'bw', `${r.theme} : image sombre`);
    const next = randomLive(ep, past, Math.random, ep.scenario); // bouton « Tirer un autre live »
    assert.notEqual(next.ep.scenario, ep.scenario);
    past = { theme: r.theme, events: ep.events, goal: ep.goal, scenarios: [ep.scenario, ...(past.scenarios || [])].slice(0, 3) };
  }
});
test('le Père Noël ne vient que du 1er au 25 décembre', () => {
  assert.deepEqual(inSeason(['santa', 'disco'], NOEL), ['santa', 'disco']);
  for (const d of ['2026-12-31', '2027-01-08', '2026-11-30']) assert.deepEqual(inSeason(['santa', 'disco'], new Date(`${d}T12:00`)), ['disco'], d);
});
test('au moins 4 acceptés sur 10, jamais plus de 7, avec ou sans règle', () => {
  for (const rule of ['none', ...Object.keys(RULES)]) for (const id of ['classic', 'movie', 'farm', 'royal', 'pirates', 'western']) {
    const ep = { ...preset(id), rule };
    const mean = DEMO_REASONS.reduce((s, r) => s + chance(r, null, ep), 0) / DEMO_REASONS.length;
    assert.ok(mean >= 0.4 && mean <= 0.7, `${id} ${rule} ${mean}`);
  }
});
test('les surprises ne dépendent pas du thème', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) { const r = randomLive(defaults(), {}, Math.random, null, NOEL); if (r.theme === 'western') r.ep.events.forEach((e) => seen.add(e)); }
  assert.deepEqual([...seen].sort(), keys('events').sort());
});
test('titre et miniature : un par scénario, dans les limites de YouTube', () => {
  const all = keys('scenario').map((scenario) => pitch({ ...preset('western'), scenario }));
  assert.equal(new Set(all.map((p) => p.title)).size, all.length);
  for (const p of all) assert.ok(p.title.length <= 100 && p.thumb.length <= 24 && p.title.includes('DOUANE DU FAR WEST'), p.title);
});
