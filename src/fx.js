// Particules 2D par-dessus la scène : confettis, pièces, billets.
const COLORS = ['#ff4d6d', '#ffd43b', '#4dabf7', '#51cf66', '#cc5de8', '#ff922b'];
const MAX = 260;
let cv, c, parts = [], rainKind = null, rainLeft = 0, rainAcc = 0;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Pièce et billet dessinés une seule fois (100 px = 5 unités), puis copiés
const sprites = {};
function sprite(kind, draw) {
  const s = (sprites[kind] = document.createElement('canvas'));
  s.width = s.height = 100;
  const g = s.getContext('2d');
  g.translate(50, 50);
  g.scale(20, 20);
  draw(g, (color, r) => { g.fillStyle = color; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); });
}
export function initFx(canvas) {
  sprite('coin', (g, disc) => {
    disc('#b8780a', 1.5);
    disc('#ffd43b', 1.2);
    g.fillStyle = '#b8780a'; g.font = '900 1.7px Montserrat, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('€', 0, 0);
  });
  sprite('bill', (g, disc) => {
    g.fillStyle = '#1f7a35'; g.fillRect(-2.2, -1.1, 4.4, 2.2);
    g.fillStyle = '#69db7c'; g.fillRect(-1.9, -0.85, 3.8, 1.7);
    disc('#1f7a35', 0.6);
  });
  cv = canvas;
  c = cv.getContext('2d');
}
export function resizeFx(w, h) {
  cv.width = w;
  cv.height = h;
}
/** x, y en fraction de l'écran ; vitesse en hauteurs d'écran par seconde. */
function spawn(kind, x, y, vx, vy) {
  if (parts.length >= MAX) return;
  parts.push({ kind, x, y, vx, vy, r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, s: 0.7 + Math.random() * 0.6, col: COLORS[Math.floor(Math.random() * COLORS.length)], life: 4 });
}
export function burst(kind, n, x = 0.5, y = 0.45) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 0.25 + Math.random() * 0.75;
    spawn(kind, x, y, Math.cos(a) * v, Math.sin(a) * v - 0.45);
  }
}
const SOFT = { smoke: [['#e9ecef', '#adb5bd'], 2.6], fire: [['#ff922b', '#ffd43b'], 0.6], frost: [['#ffffff', '#a5d8ff'], 0.2], slime: [['#b2f26b', '#51cf66'], 1.8] };
/** Petit nuage à un endroit de l'écran (x, y en %) ; `down` le pousse vers le bas. */
export function puff(kind, n, x, y, down = 0) {
  for (let i = 0; i < n; i++) {
    spawn(kind, x / 100 + (Math.random() - 0.5) * 0.08, y / 100 + (Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.2 + down);
    const p = parts[parts.length - 1];
    if (p?.kind === kind) p.life = 0.5 + Math.random() * 0.5;
  }
}
export function rain(kind, seconds) {
  rainKind = kind;
  rainLeft = seconds;
}
export const particles = () => parts.length;

export function updateFx(dt) {
  if (rainLeft > 0) {
    rainLeft -= dt;
    for (rainAcc += dt * 45; rainAcc > 1; rainAcc--) spawn(rainKind === 'mix' ? ['coin', 'bill', 'confetti'][Math.floor(Math.random() * 3)] : rainKind, Math.random(), -0.05, (Math.random() - 0.5) * 0.1, 0.15 + Math.random() * 0.2);
  }
  if (!cv.width) return;
  c.setTransform(1, 0, 0, 1, 0, 0);
  cv.hidden = !parts.length; // un calque plein écran coûte cher même vide
  if (cv.hidden) return;
  c.clearRect(0, 0, cv.width, cv.height);
  const H = cv.height;
  const u = H / 100;
  parts = parts.filter((p) => {
    const heavy = p.kind === 'coin';
    p.vy += (heavy ? 1.5 : SOFT[p.kind] ? 0.05 : 0.75) * dt;
    const drag = heavy ? 0.3 : 1.6;
    p.vx -= p.vx * drag * dt;
    p.vy -= p.vy * drag * dt;
    p.x += (p.vx * dt * H) / cv.width;
    p.y += p.vy * dt;
    p.r += p.vr * dt;
    p.life -= dt;
    if (p.life <= 0 || p.y > 1.08) return false;
    c.setTransform(1, 0, 0, 1, p.x * cv.width, p.y * H);
    c.globalAlpha = Math.min(1, p.life * 2);
    const flip = Math.abs(Math.cos(p.r));
    if (SOFT[p.kind]) {
      // Fumée, feu et givre : ronds qui grossissent puis s'effacent
      const [color, grow] = SOFT[p.kind];
      c.globalAlpha = Math.min(0.85, p.life * 1.6);
      c.fillStyle = color[Math.floor(p.r * 9) & 1] || color[0];
      c.beginPath();
      c.arc(0, 0, u * p.s * (1 + (1 - p.life) * grow), 0, 7);
      c.fill();
    } else if (p.kind === 'confetti') {
      c.rotate(p.r * 0.4);
      c.scale(p.s, p.s * Math.max(0.2, flip));
      c.fillStyle = p.col;
      c.fillRect(-u * 0.7, -u * 0.45, u * 1.4, u * 0.9);
    } else {
      if (heavy) c.scale(Math.max(0.15, flip) * p.s, p.s);
      else {
        c.rotate(p.r * 0.4);
        c.scale(p.s, p.s * Math.max(0.2, flip));
      }
      c.drawImage(sprites[p.kind], -u * 2.5, -u * 2.5, u * 5, u * 5);
    }
    return true;
  });
  c.globalAlpha = 1;
}
