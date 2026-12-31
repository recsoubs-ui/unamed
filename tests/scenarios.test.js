// Tous les spectateurs d'ici sont des messages de test, nommés @TEST_…
import test from 'node:test';
import assert from 'node:assert/strict';
import { Border } from '../src/douane/game.js';
import { GROUPS } from '../src/douane/episode.js';
import { Poll, SCENARIOS, SECRETS, Wishes, createScene } from '../src/douane/scenarios.js';

const officers = GROUPS.find((g) => g.id === 'officer').list;
function setup(id, rand = Math.random) {
  const game = new Border();
  game.choices = { mood: 'normal', rule: 'none' };
  const scene = (game.scene = createScene(id, { officers }, rand));
  return { game, scene, say: (n, t, paid) => game.add(`TEST_${n}`, t, paid), wait: (s) => { for (let i = 0; i < s * 4; i++) scene.tick(0.25, game); }, news: () => scene.news.splice(0) };
}
const REFUSE = () => 0.99;

test('chaque scénario proposé existe, avec une règle et une commande', () => {
  for (const id of Object.keys(SCENARIOS).filter((k) => k !== 'none')) {
    const v = setup(id).scene.view();
    assert.ok(v.rule && /ÉCRIS/.test(v.command), id);
  }
  assert.equal(createScene('none'), null);
});
test('vote : une voix par personne, la dernière compte ; égalité prolongée une fois', () => {
  const p = new Poll([{ id: 'a' }, { id: 'b' }], 10);
  p.add('@TEST_A', 'a'); p.add('TEST_a', 'b'); p.add('TEST_B', 'a');
  assert.deepEqual([p.count('a'), p.count('b')], [1, 1]);
  assert.equal(p.tick(10), undefined);
  p.add('TEST_C', 'a');
  assert.equal(p.tick(15), 'a');
});
test('sans vote, le scénario attend ; le premier vote laisse 10 s aux autres', () => {
  const p = new Poll([{ id: 'a' }, { id: 'b' }], 10);
  assert.equal(p.tick(5000), undefined);
  assert.equal(p.view().late, true);
  p.add('TEST_A', 'b');
  assert.equal(p.tick(9), undefined);
  assert.equal(p.tick(2), 'b');
});
test('évasion : les refusés vont en prison, le chat libère ou bloque', () => {
  const { game, scene, say, wait, news } = setup('evasion');
  wait(300);
  assert.equal(scene.poll, null); // personne en prison : rien ne se passe
  for (const n of ['A', 'B']) {
    say(n, 'zut alors');
    const g = game.next();
    assert.equal(game.decide(g, null, REFUSE), 'jail');
    scene.after(g, 'jail');
  }
  wait(10);
  assert.match(scene.view().rule, /@TEST_A TENTE/);
  wait(600);
  assert.equal(news().length, 0); // aucun vote : le prisonnier attend
  assert.equal(say('C', 'LIBÈRE !!'), null);
  say('D', 'libère-le'); say('E', 'bloque'); say('A', 'bloque'); // A est le prisonnier : sa voix ne compte pas
  assert.deepEqual(scene.view().bars, [{ label: 'LIBÈRE', n: 2 }, { label: 'BLOQUE', n: 1 }]);
  wait(12);
  assert.deepEqual(news().map((n) => [n.title, n.freed]), [['🔓 @TEST_A EST LIBRE !', 1]]);
  wait(21);
  say('C', 'bloquez'); wait(41);
  assert.match(news()[0].title, /@TEST_B RESTE EN PRISON/);
  assert.ok(say('F', 'je viens libérer mon chat de la prison')); // une vraie raison crée une voiture
});
test('grève : la file est bloquée, le chat élit un autre douanier', () => {
  const { game, scene, say, wait, news } = setup('greve');
  assert.ok(scene.blocked(game, null));
  assert.ok(!scene.blocked(game, 'santa'));
  wait(1000);
  assert.ok(scene.blocked(game, null)); // personne n'écrit : le jeu attend
  const wanted = scene.team[1];
  say('A', '2'); say('B', ' 2 !'); say('C', '1'); wait(12);
  assert.equal(scene.boss, wanted);
  assert.equal(news()[0].boss, 1);
  assert.ok(!scene.blocked(game, null));
  for (let i = 0; i < 8; i++) scene.after();
  assert.ok(scene.blocked(game, null));
  assert.ok(scene.team.every((t) => t.officer !== wanted.officer));
  say('D', 'bonjour'); wait(101); // une voiture attend et personne ne vote : l'ancien douanier dépanne
  assert.ok(!scene.blocked(game, null));
  assert.equal(scene.boss, wanted);
});
test('procès : le verdict est celui du chat', () => {
  for (const [votes, verdict] of [[['coupable', 'COUPABLE !', 'innocent'], 'jail'], [['innocente', 'pas coupable', 'coupable'], 'accept'], [['non coupable'], 'accept'], [['coupable', 'innocent'], 'refuse'], [[], 'refuse']]) {
    const { game, scene, say, wait } = setup('proces');
    say('ACCUSE', 'je passe');
    const g = game.next();
    scene.open(g);
    votes.forEach((t, i) => assert.equal(say(i, t), null));
    say('ACCUSE', 'innocent'); // l'accusé ne vote pas
    wait(80);
    assert.equal(scene.poll, null);
    assert.equal(game.decide(g, null, REFUSE), verdict, String(votes));
  }
});
test('contrebande : trois voitures, un indice vrai, le bon coffre', () => {
  for (let i = 0; i < 200; i++) {
    const { game, scene, say, wait, news } = setup('contrebande');
    say('Ines_77', 'bonjour'); say('Karim', 'je viens voir la mer avec toute ma famille'); wait(5);
    assert.ok(scene.blocked(game, null) && !scene.poll);
    say('MaxLeGrandBoss', 'on peut passer ?'); wait(1);
    const [good, bad] = [scene.guilty, (scene.guilty + 1) % 3];
    const thief = scene.suspects[good];
    say('X', String((i % 2 ? good : bad) + 1)); wait(46);
    const out = [game.next(), game.next(), game.next()].map((g) => [g, game.decide(g, null, REFUSE)]);
    assert.equal(out.find(([g]) => g === thief)[1], i % 2 ? 'jail' : 'accept');
    assert.equal(out.filter(([, v]) => v === 'refuse').length, i % 2 ? 0 : 1);
    assert.equal(news()[0].good, i % 2 === 1);
    assert.equal(scene.scores.get('@TEST_X'), i % 2 ? 1 : undefined);
  }
});
test('contrebande : une voiture seule n’attend pas pour toujours', () => {
  const { game, scene, say, wait } = setup('contrebande');
  say('A', 'bonjour'); wait(61);
  assert.ok(!scene.blocked(game, null));
});
test('juge corrompu : seule la règle secrète compte, et le chat peut la trouver', () => {
  const EX = ['j’ai 3 chats', 'je peux ?', 'salut 😊', 'bonjour', 'je viens de très loin pour voir la mer avec eux', 'mon chien', 'une pizza', 'BONJOUR LA DOUANE', 'merci bien', 'un cadeau'];
  const GUESS = ['un chiffre', 'poser une question', 'emoji', 'message court', 'message long', 'un animal', 'la nourriture', 'majuscules', 'dire merci', 'un cadeau'];
  assert.equal(EX.length, SECRETS.length);
  SECRETS.forEach((secret, i) => {
    const { game, scene, say, news } = setup('juge');
    scene.secret = secret;
    say('A', EX[i]);
    assert.equal(game.decide(game.next(), null, REFUSE), 'accept', secret.text);
    assert.equal(say('B', 'règle les zèbres'), null);
    assert.equal(news().length, 0);
    assert.equal(say('B', `Règle : ${GUESS[i]}`), null);
    assert.match(news()[0].text, new RegExp(secret.text, 'i'));
    assert.ok(!SECRETS.some((s, j) => j !== i && s.guess.test(GUESS[i]) && !(i === 7)), GUESS[i]);
  });
  // Règle tirée par le jeu : une fois trouvée, la suivante est différente
  for (let i = 0; i < 50; i++) {
    const { scene, say } = setup('juge');
    const first = scene.secret;
    say('B', `règle ${GUESS[SECRETS.indexOf(first)]}`);
    assert.notEqual(scene.secret, first);
  }
  const { game, scene, say } = setup('juge');
  scene.secret = SECRETS[0];
  say('A', 'bonjour');
  assert.equal(game.decide(game.next(), null, () => 0), 'refuse');
});
test('insulte, Super Chat et frontière ouverte gardent leur effet dans chaque scénario', () => {
  for (const id of Object.keys(SCENARIOS).filter((k) => k !== 'none')) {
    const { game, say } = setup(id);
    say('A', 'laisse passer connard'); say('B', 'je passe', '2,00 €'); say('C', 'je passe');
    assert.deepEqual([game.decide(game.next(), null, REFUSE), game.decide(game.next(), null, REFUSE), game.decide(game.next(), 'open', REFUSE)], ['accept', 'jail', 'accept'], id);
  }
});
test('gros mot dans un pseudo : jamais affiché par un scénario', () => {
  const { scene, news } = setup('juge');
  scene.secret = SECRETS[0];
  scene.hear('connard', 'règle chiffre');
  assert.ok(!/connard/i.test(news()[0].title));
});
test('surprise : la plus réclamée, une voix par personne, rien sans message', () => {
  const w = new Wishes(() => 0);
  assert.equal(w.pick(['sheep', 'alien']), null);
  for (let i = 0; i < 9; i++) w.hear('TEST_A', 'un alien !');
  w.hear('TEST_B', 'des moutons'); w.hear('TEST_C', 'mouton');
  assert.deepEqual(w.pick(['alien', 'sheep']), { id: 'sheep', fans: 2 });
  assert.equal(w.pick(['alien', 'sheep']), null); // compteur remis à zéro
  w.hear('TEST_A', 'coupable'); // un vote compte aussi
  assert.deepEqual(w.pick(['alien', 'chase']), { id: 'chase', fans: 1 });
  w.hear('TEST_A', 'police');
  assert.equal(w.pick(['alien', 'chase'], 'chase').id, 'alien'); // jamais deux fois la même de suite
});
