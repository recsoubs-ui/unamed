// Timbres des spectateurs, et arrêt propre du processus de la voix.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hasVoice, timbre, voiceOf } from '../server/voice.mjs';

test('un spectateur garde sa voix, femme et homme ne se mélangent pas', () => {
  for (const who of ['@Lucas', '@Inès 🎄', '', '@Zoé']) {
    assert.equal(timbre(0, who), timbre(0, who));
    assert.ok(timbre(0, who) < timbre(1, who) && timbre(1, who) <= 9);
  }
});
test('la voix répond en WAV', { skip: !hasVoice() }, async () => {
  assert.equal((await voiceOf('Bonjour, je viens voir ma mamie !', 0)).toString('latin1', 0, 4), 'RIFF');
});
