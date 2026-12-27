import test from 'node:test';
import assert from 'node:assert/strict';
import { Presence, Vote, badge, bonus, numberOf, secretOf, stay, yesNo } from '../src/douane/chat.js';

test('oui et non sont reconnus, une vraie raison reste une raison', () => {
  for (const s of ['oui', 'OUIIII !!', 'ouais', 'Oui il passe', 'ouii laisse le passer', '👍', 'yes']) assert.equal(yesNo(s), true, s);
  for (const s of ['non', 'NOOON', 'nn', 'nan', 'Non il passe pas !', '👎', 'nope']) assert.equal(yesNo(s), false, s);
  for (const s of ['ouistiti', 'nonante', 'nouveau', 'oui je viens voir ma grand-mère qui est malade', 'bonjour', '', 'ok corral est mon film préféré du soir']) assert.equal(yesNo(s), null, s);
});
test('le mot secret est trouvé partout et retiré du message', () => {
  assert.equal(secretOf('SESAME bonjour', 'sésame'), 'bonjour');
  assert.equal(secretOf('bonjour, sésame!!! sesame', 'sésame'), 'bonjour,');
  assert.equal(secretOf('sésame', 'Sésame'), '');
  assert.equal(secretOf('je dis pain au chocolat ici', 'Pain au chocolat'), 'je dis ici');
  assert.equal(secretOf('sésames', 'sésame'), null);
  assert.equal(secretOf('bonjour', ''), null);
  assert.equal(secretOf('a b', 'a'), null);
});
test('les réponses aux moutons', () => {
  for (const s of ['8', ' 8 !', '8 moutons', "c'est 8", 'Il y en a 8']) assert.equal(numberOf(s), 8, s);
  for (const s of ['67 ans', 'bonjour', '8 9', '123']) assert.equal(numberOf(s), null, s);
});
test('un vote par personne, la dernière voix compte', () => {
  const v = new Vote();
  assert.equal(v.result, null);
  v.add('@A', true);
  v.add('@A', false);
  v.add('@B', true);
  assert.equal(v.result, null);
  v.add('@C', true);
  assert.deepEqual([v.yes, v.no, v.result], [2, 1, 'accept']);
});
test('le temps passé sur le live monte entre les messages, sans compter les longues absences', () => {
  const p = new Presence();
  p.seen('@A', 1000);
  p.seen('@B', 1000, true);
  p.seen('@A', 1300);
  assert.equal(p.timeOf('@A', 1300), 300);
  assert.equal(p.timeOf('@A', 9999), 300 + 180);
  p.seen('@A', 9999);
  assert.equal(p.timeOf('@A', 9999), 900);
  assert.deepEqual(p.top(3, 9999).map((x) => x.name), ['@A', '@B']);
  assert.equal(p.rank('@B', 9999), 2);
  assert.equal(p.active(9999), 1);
  const q = new Presence();
  q.load(JSON.parse(JSON.stringify(p.save(9999))));
  assert.deepEqual(q.top(3, 9999), [{ name: '@A', time: 900 }]); // les faux spectateurs ne sont pas gardés
  p.dropFakes();
  assert.equal(p.rank('@B', 9999), 0);
});
test('le classement reste léger avec beaucoup de monde', () => {
  const p = new Presence();
  p.seen('@Fidele', 0);
  p.seen('@Fidele', 500);
  for (let i = 0; i < 5000; i++) p.seen(`@${i}`, 500);
  assert.ok(p.people.size <= 4001);
  assert.equal(p.top(1, 500)[0].name, '@Fidele');
});
test('grades de fidélité', () => {
  assert.deepEqual([0, 600, 1800, 3600].map(badge), ['', '⭐', '🔥', '👑']);
  assert.ok(bonus(3600) > bonus(600));
  assert.equal(stay(30), '1 min');
  assert.equal(stay(3900), '1 h 05');
});
