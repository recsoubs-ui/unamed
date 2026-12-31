// Tous les spectateurs d'ici sont des messages de test, nommés @TEST_…
import test from 'node:test';
import assert from 'node:assert/strict';
import { Border } from '../src/douane/game.js';
import { GROUPS, repair } from '../src/douane/episode.js';
import { SCENARIOS, SECRETS, createScene } from '../src/douane/scenarios.js';

function setup(id, rand = Math.random) {
  const game = new Border();
  game.choices = { mood: 'normal', rule: 'none' };
  const scene = (game.scene = createScene(id, rand));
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
test('le chat ne décide plus : ni scénario à vote, ni surprise au choix, même dans d’anciens réglages', () => {
  assert.deepEqual(Object.keys(SCENARIOS), ['none', 'juge']);
  assert.ok(!('live' in GROUPS.find((g) => g.id === 'pace').list));
  for (const scenario of ['evasion', 'greve', 'proces', 'contrebande']) {
    const ep = repair({ scenario, pace: 'live' });
    assert.deepEqual([ep.scenario, ep.pace], ['none', 'normal']);
  }
  const game = new Border();
  game.add('TEST_A', 'je passe');
  const guest = game.next();
  for (const [n, t] of [['B', 'coupable'], ['C', 'prison'], ['D', 'non']]) game.add(`TEST_${n}`, t);
  assert.equal(game.decide(guest, null, () => 0), 'accept');
});
