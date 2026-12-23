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

/** Coupe un long message en morceaux : la mémoire utilisée dépend du plus long (512 Mo en tout sur le serveur). */
function pieces(text, max = 60) {
  const out = [''];
  for (const word of text.split(' ')) {
    const last = out[out.length - 1];
    if (last && (last.length + word.length >= max || (last.length > 25 && /[,.!?;:]$/.test(last)))) out.push(word);
    else out[out.length - 1] = last ? `${last} ${word}` : word;
  }
  return out;
}
function say(text, sid) {
  const parts = pieces(text).map((t) => tts.generate({ text: t, sid, speed: 1, enableExternalBuffer: false }));
  const samples = new Float32Array(parts.reduce((n, p) => n + p.samples.length, 0));
  let at = 0;
  for (const p of parts) {
    samples.set(p.samples, at);
    at += p.samples.length;
  }
  return { samples, sampleRate: parts[0].sampleRate };
}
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
    const a = say(text, voice);
    if (a.samples.length) audio = wav(a).toString('base64');
  } catch (e) {
    console.error('[voix]', e.message);
  }
  // Trop de mémoire prise : on repart à neuf plutôt que de faire tomber tout le serveur
  process.send({ id, audio }, () => process.memoryUsage.rss() > 330e6 && process.exit(0));
});
process.on('disconnect', () => process.exit());
process.send({ ready: true });
