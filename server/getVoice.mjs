// Installe la voix française qui lit les messages du chat (Piper « UPMC » : un homme, une femme).
// Lancé pendant la mise en ligne. En cas d'échec, le jeu marche quand même avec la voix du téléphone.
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import bz2 from 'unbzip2-stream';
import tar from 'tar-fs';

const NAME = 'vits-piper-fr_FR-upmc-medium';
const home = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'voix');
const done = path.join(home, NAME, 'ok2');
if (!fs.existsSync(done)) {
  try {
    const res = await fetch(`https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/${NAME}.tar.bz2`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // espeak-ng-data contient toutes les langues : on ne garde que le français, et l'anglais dont il se sert pour certains mots
    const extra = (f) => /_dict$/.test(f) && !/(fr|en)_dict$/.test(f);
    await pipeline(res.body, bz2(), tar.extract(home, { ignore: extra }));
    fs.writeFileSync(done, '');
    console.log('Voix française installée.');
  } catch (e) {
    console.warn(`Voix française non installée (${e.message}) : le jeu utilisera la voix du téléphone.`);
  }
}
