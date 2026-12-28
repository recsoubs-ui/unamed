// Bouton « Activer le micro » : la voix du streamer passe dans le son du jeu.
import { $, setText } from './stage.js';
import { micOn, micOff } from './audio.js';

const WHY = {
  NotAllowedError: 'Micro refusé. Réessaie et touche « Autoriser ». Si rien ne s’affiche, autorise le micro dans les réglages du site.',
  NotFoundError: 'Aucun micro trouvé.',
  NotReadableError: 'Le micro est déjà pris, sûrement par l’application de ton live.',
  AbortError: 'Le micro est déjà pris, sûrement par l’application de ton live.',
};
export function setupMic() {
  const b = $('mic');
  const note = $('mic-note');
  let on = false;
  let hide;
  const show = (text, bad = false) => {
    b.setAttribute('aria-pressed', on);
    setText(b.querySelector('span'), on ? 'Couper le micro' : 'Activer le micro');
    b.style.setProperty('--voice', 0);
    note.className = bad ? 'bad' : '';
    setText(note, text);
    clearTimeout(hide);
    hide = setTimeout(() => setText(note, ''), 12000);
  };
  b.addEventListener('click', async () => {
    if (on) {
      micOff();
      on = false;
      return show('');
    }
    b.disabled = true;
    try {
      await micOn({
        level: (v) => b.style.setProperty('--voice', v.toFixed(2)),
        ended: () => { on = false; show('Le téléphone a coupé le micro. Touche le bouton pour le remettre.', true); },
      });
      on = true;
      show('Micro activé : parle, le bouton brille. Mets des écouteurs pour éviter l’écho.');
    } catch (e) {
      show(WHY[e.name] || 'Ce navigateur ne donne pas accès au micro. Ouvre le jeu dans Safari.', true);
    } finally {
      b.disabled = false;
    }
  });
}
