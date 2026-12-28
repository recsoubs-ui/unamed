import test from 'node:test';
import assert from 'node:assert/strict';
import { YouTubeLiveChat, channelLiveUrl, liveOnPage } from '../server/youtube.mjs';

const site = (pages) => async (url) => {
  const html = pages[url.replace(/.*\//, '')];
  return { ok: html !== undefined, status: html === undefined ? 404 : 200, text: async () => html };
};
const find = (pages) => new YouTubeLiveChat('@machaine', { fetchImpl: site(pages) }).resolveVideoId();
const WATCH = '"currentVideoEndpoint":{"clickTrackingParams":"x","watchEndpoint":{"videoId":"abcdefghijk"}}';
const LIST = '"badgeStyle":"THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE","animationActivationTargetId":"ZYXWVUTSRQP"';

test('le @ de la chaîne, écrit de plusieurs façons', () => {
  for (const s of ['@machaine', 'machaine', ' @machaine ', '@ma chaine', 'https://www.youtube.com/@machaine', 'youtube.com/@machaine/live', 'https://m.youtube.com/@machaine?si=x']) assert.equal(channelLiveUrl(s), 'https://www.youtube.com/@machaine/live', s);
  assert.equal(channelLiveUrl('@éléa'), `https://www.youtube.com/@${encodeURIComponent('éléa')}/live`);
  assert.equal(channelLiveUrl('https://www.youtube.com/@%C3%A9l%C3%A9a'), channelLiveUrl('@éléa'));
  for (const s of ['', '@', 'youtube.com', 'https://exemple.com/x']) assert.equal(channelLiveUrl(s), null, s);
});
test('le live est trouvé à partir du @, même quand YouTube change sa page', async () => {
  assert.equal(await find({ live: `${WATCH},"isLive":true` }), 'abcdefghijk');
  assert.equal(await find({ live: '"isLive":true<link rel="canonical" href="https://www.youtube.com/watch?v=abcdefghijk">' }), 'abcdefghijk');
  assert.equal(await find({ live: 'accueil de la chaîne', streams: LIST }), 'ZYXWVUTSRQP');
});
test('pas en direct, live programmé, @ inconnu : message clair', async () => {
  await assert.rejects(find({ live: 'accueil', streams: 'anciens lives' }), /pas encore en direct/);
  assert.equal(liveOnPage(`${WATCH},"isLive":true,"isUpcoming":true`), null);
  await assert.rejects(find({}), /Chaîne introuvable/);
});
test('pas encore en direct : le serveur attend et ne signale pas de panne', async () => {
  const chat = new YouTubeLiveChat('@machaine', { fetchImpl: site({ live: '', streams: '' }) });
  const state = await new Promise((r) => { chat.on('status', (s) => s.state !== 'connecting' && r(s.state)); chat.start(); });
  chat.running = false;
  assert.equal(state, 'waiting');
});
