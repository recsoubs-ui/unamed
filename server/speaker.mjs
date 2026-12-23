// Processus à part : fabrique la voix d'un message sans bloquer la lecture du chat.
import os from 'node:os';
import { createRequire } from 'node:module';

const sherpa = createRequire(import.meta.url)('sherpa-onnx-node');
const dir = process.argv[2];
try { os.setPriority(10); } catch { /* non autorisé : sans importance */ }
const tts = new sherpa.OfflineTts({
  model: { vits: { model: `${dir}/fr_FR-upmc-medium.onnx`, tokens: `${dir}/tokens.txt`, dataDir: `${dir}/espeak-ng-data` }, numThreads: 1, provider: 'cpu' },
  maxNumSentences: 1,
});

function wav({ samples, sampleRate }) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sampleRate, 24); b.writeUInt32LE(sampleRate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  let peak = 0.01;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  for (let i = 0; i < samples.length; i++) b.writeInt16LE(Math.round((samples[i] / peak) * 30000), 44 + i * 2);
  return b;
}
process.on('message', ({ id, text, voice }) => {
  let audio = null;
  try {
    const a = tts.generate({ text, sid: voice, speed: 1, enableExternalBuffer: false });
    if (a.samples.length) audio = wav(a).toString('base64');
  } catch (e) {
    console.error('[voix]', e.message);
  }
  process.send({ id, audio });
});
process.on('disconnect', () => process.exit());
process.send({ ready: true });
