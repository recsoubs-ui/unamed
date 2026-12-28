// Grand panneau de choix, en bas des réglages : thèmes tout prêts, puis chaque détail du live.
import { $ } from '../stage.js';
import { GROUPS, PRESETS, mix, preset, repair } from './episode.js';

const make = (tag, props, ...children) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
};
/** onChange reçoit tous les choix à chaque changement ; ils sont gardés d'un live à l'autre. */
export function setupChoices(onChange) {
  let ep;
  try { ep = repair(JSON.parse(localStorage.getItem('episode'))); } catch { ep = repair(null); }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const buttons = []; // [bouton, est-il choisi ?]
  const inputs = [];
  function change(next) {
    ep = repair(next);
    show();
    try { localStorage.setItem('episode', JSON.stringify(ep)); } catch { /* stockage bloqué */ }
    onChange(ep);
  }
  function show() {
    for (const [b, on] of buttons) b.setAttribute('aria-pressed', on());
    for (const [i, id] of inputs) if (document.activeElement !== i) i.value = ep[id];
  }
  const chip = (text, on, click) => {
    const b = make('button', { type: 'button', className: 'chip', onclick: click }, text);
    buttons.push([b, on]);
    return b;
  };
  // L'objectif et la durée ne font pas partie du thème : ils restent quand on en change
  const themed = (id) => ({ ...preset(id), goal: ep.goal, length: ep.length });
  const themes = make('div', { className: 'themes' });
  for (const [id, [icon, name]] of Object.entries(PRESETS)) {
    const tile = chip(name, () => same(ep, themed(id)), () => change(themed(id)));
    tile.prepend(make('b', {}, icon));
    themes.append(tile);
  }
  const dice = make('button', { type: 'button', className: 'dice', id: 'mix', onclick: () => change(mix(ep)) }, '🎲 Mélange surprise');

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
  $('episode').append(themes, dice, ...groups);
  show();
  return ep;
}
