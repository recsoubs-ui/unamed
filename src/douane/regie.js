// Régie : petit panneau pour déclencher ou stopper une surprise pendant le live. Sur PC il s'ouvre à côté du jeu ;
// sur le téléphone qui diffuse, il se verrait : la télécommande passe alors par la même fonction (window.game.regie).
import { $ } from '../stage.js';

export function setupRegie(regie) {
  const panel = $('regie');
  const opener = $('regie-b');
  const button = (text, click) => Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: click });
  const starts = Object.entries(regie().events).map(([id, name]) => [id, button(name, () => act({ start: id }))]);
  const stop = button('⏹ Stopper', () => act({ stop: true }));
  stop.className = 'stop';
  panel.append(...starts.map(([, b]) => b), stop);
  let timer;
  const show = (on) => {
    panel.hidden = !on;
    opener.setAttribute('aria-expanded', on);
    clearInterval(timer);
    if (on) { draw(); timer = setInterval(draw, 500); }
  };
  function draw() {
    const s = regie();
    for (const [id, b] of starts) b.className = s.mode === id ? 'on' : s.order === id ? 'soon' : '';
    stop.disabled = !s.mode && !s.order;
  }
  function act(a) {
    regie(a);
    draw();
  }
  opener.onclick = () => show(panel.hidden);
  addEventListener('keydown', (e) => e.key === 'Escape' && show(false));
}
