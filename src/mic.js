// Bouton « Activer le micro », en bas à droite du jeu : la voix du streamer passe dans le son du jeu.
import { $, setText } from './stage.js';
import { micOn, micOff, micAlive } from './audio.js';

const TAKEN = 'Le micro est déjà pris par une autre application, sûrement celle de ton live. Active plutôt le micro dans cette application.';
const WHY = {
  NotAllowedError: 'Micro refusé. Touche encore le bouton, puis « Autoriser ». Si rien ne s’affiche, autorise le micro dans les réglages du site.',
  NotFoundError: 'Aucun micro trouvé.',
  NotReadableError: TAKEN,
  AbortError: TAKEN,
};
export function setupMic() {
  const b = $('mic');
  const note = $('mic-note');
  let wanted = false; // allumé par le streamer, même si le téléphone l'a coupé entre-temps
  let hide;
  const say = (text, bad = false) => {
    note.className = bad ? 'bad' : '';
    setText(note, text);
    clearTimeout(hide);
    hide = setTimeout(() => setText(note, ''), bad ? 12000 : 5000);
  };
  const show = (on) => {
    wanted = on;
    b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', on ? 'Couper le micro' : 'Activer le micro');
    b.style.setProperty('--voice', 0);
  };
  async function open(again = false) {
    b.disabled = true;
    try {
      await micOn({
        level: (v) => b.style.setProperty('--voice', v.toFixed(2)),
        ended: () => { if (!document.hidden) open(true); }, // sinon, rouvert au retour dans le jeu
        mute: () => say(TAKEN, true),
        howl: () => say('Ça sifflait : j’ai baissé ta voix. Mets des écouteurs.', true),
      });
      show(true);
      if (!again) say('Micro activé, parle ! Mets des écouteurs.');
    } catch (e) {
      micOff();
      show(false);
      say(WHY[e.name] || 'Ce navigateur ne donne pas accès au micro. Ouvre le jeu dans Safari.', true);
    } finally {
      b.disabled = false;
    }
  }
  b.addEventListener('click', () => {
    if (!wanted) return open();
    micOff();
    show(false);
    say('Micro coupé.');
  });
  // Retour après le démarrage du live dans une autre application : l'iPhone a pu couper le micro
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) setTimeout(() => wanted && !b.disabled && !micAlive() && open(true), 800);
  });
}
