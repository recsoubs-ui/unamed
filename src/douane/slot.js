// Un seul emplacement sous les compteurs : invitation à écrire, classement, astuce, vote ou jeu, chacun son tour.
import { $, setText } from '../stage.js';

const FACES = ['cta', 'board', 'tip', 'vote'];
let held = false; // vote ou jeu en cours : la rotation attend
let at = 0;
let left = 0;
let shown = 'cta';
function face(id) {
  shown = id;
  for (const f of FACES) $(f).hidden = f !== id;
}
/** tips() donne une astuce, rank() les lignes du classement (vide s'il n'y a pas encore assez de monde). */
let feed = { tips: () => '', rank: () => [], pinned: () => false };
export const setup = (o) => (feed = o);

function board() {
  const rows = feed.rank();
  if (!rows.length) return false;
  $('board').querySelector('ol').replaceChildren(...rows.map(([name, time], i) => {
    const li = document.createElement('li');
    for (const [tag, text] of [['span', ['🥇', '🥈', '🥉'][i]], ['b', name], ['em', time]]) {
      const el = document.createElement(tag);
      el.textContent = text;
      li.append(el);
    }
    return li;
  }));
  face('board');
  return true;
}
const TURN = [['cta', 20], ['board', 14], ['cta', 16], ['tip', 8]];
export function tick(dt) {
  if (held || (left -= dt) > 0) return;
  if (feed.pinned() && board()) return void (left = 2);
  const [id, time] = TURN[(at = (at + 1) % TURN.length)];
  left = time;
  if (id === 'board') return board() || (left = 0);
  if (id === 'tip') setText($('tip'), feed.tips());
  face(id);
}
/** Petit message de quelques secondes ; ignoré pendant un vote. Renvoie true s'il s'affiche. */
export function note(text, time = 5) {
  if (held) return false;
  setText($('tip'), text);
  face('tip');
  left = time;
  return true;
}
/** Ouvre le grand panneau : vote (barres OUI / NON) ou simple question. */
export function ask(title, hint, { bars = false } = {}) {
  held = true;
  const el = $('vote');
  setText(el.querySelector('b'), title);
  setText(el.querySelector('p'), hint);
  el.querySelector('div').hidden = !bars;
  el.className = bars ? 'big' : '';
  if (bars) votes(0, 0);
  count('');
  face('vote');
}
export function hint(text) {
  setText($('vote').querySelector('p'), text);
}
export function count(s) {
  const el = $('vote').querySelector('i');
  el.hidden = s === '';
  if (el.textContent === String(s)) return;
  el.textContent = s;
  el.animate([{ scale: 1.5 }, { scale: 1 }], 220);
}
export function votes(yes, no) {
  const all = yes + no;
  for (const [cls, n] of [['yes', yes], ['no', no]]) {
    const bar = $('vote').querySelector(`.${cls}`);
    bar.style.flexGrow = all ? 0.35 + (n / all) * 1.3 : 1;
    setText(bar.querySelector('small'), all ? `${Math.round((n / all) * 100)} %` : '');
  }
}
export function close() {
  held = false;
  left = 6;
  face('cta');
}
export const state = () => ({ shown, held });
