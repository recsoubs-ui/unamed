// Grand panneau de choix, en bas des réglages : thèmes tout prêts, puis chaque détail du live.
import { $ } from '../stage.js';
import { GROUPS, PRESETS, mix, pitch, preset, randomLive, repair } from './episode.js';

const make = (tag, props, ...children) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
};
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, v) => { try { localStorage.setItem(key, v); } catch { /* stockage bloqué */ } };
/**
 * onChange reçoit tous les choix à chaque changement ; ils sont gardés d'un live à l'autre.
 * Renvoie les choix du moment, newLive(id) à appeler quand un live est trouvé, et prepare() tant qu'il n'a pas commencé.
 */
export function setupChoices(onChange) {
  let ep;
  try { ep = repair(JSON.parse(read('episode'))); } catch { ep = repair(null); }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const buttons = []; // [bouton, est-il choisi ?]
  const inputs = [];
  const pitches = []; // titre et miniature proposés
  function change(next) {
    ep = repair(next);
    show();
    write('episode', JSON.stringify(ep));
    onChange(ep);
  }
  function show() {
    for (const [b, on] of buttons) b.setAttribute('aria-pressed', on());
    for (const [i, id] of inputs) if (document.activeElement !== i) i.value = ep[id];
    for (const [i, k] of pitches) i.value = pitch(ep)[k];
  }
  const chip = (text, on, click) => {
    const b = make('button', { type: 'button', className: 'chip', onclick: click }, text);
    buttons.push([b, on]);
    return b;
  };
  // L'objectif, la durée et le scénario ne font pas partie du thème : ils restent quand on en change. « Classique » est le jeu sans scénario.
  const themed = (id) => ({ ...preset(id), goal: ep.goal, length: ep.length, scenario: id === 'classic' ? 'none' : ep.scenario });
  const themes = make('div', { className: 'themes' });
  for (const [id, [icon, name]] of Object.entries(PRESETS)) {
    const tile = chip(name, () => same(ep, themed(id)), () => change(themed(id)));
    tile.prepend(make('b', {}, icon));
    themes.append(tile);
  }
  const dice = make('button', { type: 'button', className: 'dice', id: 'mix', onclick: () => change(mix(ep)) }, '🎲 Mélange surprise');

  // Mode aléatoire : chaque nouveau live change tout seul. « pret » : thème tiré pour un live qui n'a pas encore eu lieu.
  let random = read('aleatoire') === '1';
  const past = () => { try { return JSON.parse(read('passe')) || {}; } catch { return {}; } };
  function surprise() {
    const r = randomLive(ep, past(), Math.random, ep.scenario);
    change(r.ep);
    // Tiré pendant un live : c'est ce live qui le joue, le suivant en aura un autre
    if (document.body.classList.contains('direct')) played(r.theme);
    else write('pret', r.theme);
  }
  /** Note ce live dans l'historique, pour que les suivants soient différents. */
  function played(theme) {
    const { scenarios = [] } = past();
    write('passe', JSON.stringify({ theme, events: ep.events, goal: ep.goal, scenarios: [ep.scenario, ...scenarios].filter((s) => s !== 'none').slice(0, 3) }));
    write('pret', '');
  }
  const copy = (label, k) => {
    const input = make('input', { readOnly: true, onfocus: () => input.select(), onkeydown: (e) => e.key === 'Enter' && e.preventDefault() });
    pitches.push([input, k]);
    const button = make('button', { type: 'button', className: 'chip', onclick: () => {
      input.select();
      document.execCommand('copy'); // marche aussi sans https, sur le Wi-Fi de la maison
      button.textContent = 'Copié';
      setTimeout(() => (button.textContent = 'Copier'), 1500);
    } }, 'Copier');
    return make('label', {}, label, make('span', {}, input, button));
  };
  const card = make('div', { id: 'pitch' }, copy('Titre YouTube proposé', 'title'), copy('Texte de la miniature', 'thumb'),
    make('button', { type: 'button', className: 'dice', id: 'draw', onclick: surprise }, '🎬 Tirer un autre live'));
  const auto = chip('🔀 Mode aléatoire', () => random, () => {
    random = !random;
    write('aleatoire', random ? '1' : '0');
    if (random) surprise();
    else show();
  });
  auto.id = 'random';
  auto.append(make('small', {}, 'À chaque nouveau live, le jeu change tout seul'));

  const groups = GROUPS.map((g) => {
    const box = make('fieldset', { id: `ep-${g.id}` }, make('legend', {}, g.label));
    if (g.type === 'text') {
      const input = make('input', { maxLength: g.max, placeholder: g.hint, autocomplete: 'off', enterKeyHint: 'done', oninput: () => change({ ...ep, [g.id]: input.value }) });
      input.setAttribute('aria-label', g.label);
      // « OK » sur le clavier ferme le clavier, sans relancer le live
      input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } };
      inputs.push([input, g.id]);
      box.append(input);
      return box;
    }
    for (const [k, name] of Object.entries(g.list)) box.append(chip(name, () => (g.type === 'many' ? ep[g.id].includes(k) : ep[g.id] === k), () => {
      if (g.type === 'one') return change({ ...ep, [g.id]: k });
      const now = Object.keys(g.list).filter((x) => (x === k) !== ep[g.id].includes(x));
      if (now.length || !g.min) change({ ...ep, [g.id]: now });
    }));
    return box;
  });
  $('episode').append(auto, card, themes, dice, ...groups);
  show();
  return { ep, newLive(id) {
    if (read('dernierLive') === id) return; // même live, page rechargée : on ne change rien
    write('dernierLive', id);
    if (random && !read('pret')) surprise();
    else played(read('pret') || past().theme);
  }, prepare() { if (random && !read('pret')) surprise(); } };
}
