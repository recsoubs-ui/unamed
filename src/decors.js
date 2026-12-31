// Lieux du live : chacun a ses murs ou son ciel, sa lumière, sa météo et la tenue du riche.
import * as THREE from 'three';
import { box, ball, cone, ring, mat } from './character.js';
import { add45, canvasPlane, font, gift, goldPile } from './scene.js';

export const WALL = -9; // ici et pas dans scene.js, qui charge ce fichier en premier
const Z = WALL + 0.2;
const GOLD = { metalness: 0.5, roughness: 0.35 };
const glow = (color, power = 0.9) => ({ emissive: color, emissiveIntensity: power });

/** Pièce fermée ; colors : sol (3 teintes), mur, bas du mur, liseré, poutre, plafond. */
function room(s, { floor, wall, panel, trim, beam, ceiling }) {
  const ground = canvasPlane(s, 24, 28, 0, 0, 0, (c, w, h) => {
    const n = w / 24;
    for (let x = 0; x < 24; x++) for (let y = 0; y < 28; y++) {
      c.fillStyle = floor[(x * 5 + y * 7 + x * y) % 3];
      c.fillRect(x * n, y * n, n, n);
    }
  }, 32);
  ground.rotation.x = -Math.PI / 2;
  const side = (w, h, x, y) => box(s, w, h, 0.3, wall, x, y, WALL);
  side(14, 4.9, -4.15, 2.45);
  side(2.9, 1.5, 4.3, 4.15);
  side(6, 4.9, 8.75, 2.45);
  box(s, 14, 1.7, 0.1, panel, -4.15, 0.85, WALL + 0.18);
  box(s, 14, 0.1, 0.16, trim, -4.15, 1.72, Z);
  box(s, 14, 0.2, 0.16, trim, -4.15, 0.1, Z);
  box(s, 24, 0.2, 14, ceiling, 0, 6.6, -3, glow(ceiling, 0.5));
  box(s, 24, 1.7, 0.5, beam, 0, 5.72, WALL + 0.1);
  box(s, 24, 0.22, 0.6, trim, 0, 4.86, WALL + 0.15);
}
/** Sol en plein air ; draw ajoute les détails. */
function ground(s, color, draw) {
  canvasPlane(s, 30, 30, 0, 0, -1, (c, w, h) => {
    c.fillStyle = color; c.fillRect(0, 0, w, h);
    draw(c, w, h);
  }, 32).rotation.x = -Math.PI / 2;
}
const speckle = (dark, light) => (c, w, h) => {
  for (let i = 0; i < 900; i++) { c.fillStyle = i % 2 ? dark : light; c.fillRect((i * 0.6180339 % 1) * w, (i * 0.7548776 % 1) * h, 5, 4); }
};
function sea(s, color, foam) {
  box(s, 40, 0.06, 9, color, 0, 0.02, -13.5, { roughness: 0.25 });
  box(s, 40, 0.07, 0.35, foam, 0, 0.03, -9);
}
function palm(s, x, z, h) {
  for (let i = 0; i < 6; i++) cone(s, 0.13, 0.17, h / 6 + 0.04, i % 2 ? 0x8a5a2b : 0x74461f, x + i * i * 0.018, (i + 0.5) * (h / 6), z);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    for (const [r, y] of [[0.42, 0.12], [0.95, -0.06], [1.4, -0.42]]) {
      const leaf = box(s, 0.66, 0.07, 0.3, r > 1 ? 0x1f8a3b : 0x2fae4e, x + 0.45 + Math.cos(a) * r, h + y, z + Math.sin(a) * r);
      leaf.rotation.set(0, -a, r > 1 ? -0.7 : -0.25);
    }
  }
  for (const k of [-1, 1]) ball(s, 0.13, 0x5d3716, x + 0.45 + k * 0.16, h - 0.12, z + 0.15);
}
/** Panneau lumineux ou en bois avec un texte. */
function sign(s, text, w, h, x, y, z, back, color) {
  box(s, w + 0.14, h + 0.14, 0.08, color, x, y, z - 0.06, glow(color, 0.4));
  canvasPlane(s, w, h, x, y, z, (c, W, H) => {
    c.fillStyle = back; c.fillRect(0, 0, W, H);
    c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = font(Math.min(H * 0.7, (W * 1.35) / text.length));
    c.fillText(text, W / 2, H / 2);
  }, 200);
}
const coins = (s) => [[-0.75, 0.5], [0.2, 0.55], [1.15, 0.5]].forEach(([x, z]) => {
  for (let i = 0; i < 7; i++) cone(s, 0.17, 0.17, 0.06, i % 2 ? 0xffc93c : 0xf2a900, x + ((i * 7) % 3) * 0.02, 0.04 + i * 0.065, z, GOLD);
  for (let i = 0; i < 3; i++) cone(s, 0.17, 0.17, 0.06, 0xffc93c, x + 0.38, 0.04 + i * 0.065, z + 0.05, GOLD);
});

/** Ciel en dégradé, avec soleil, lune ou étoiles. */
export function skyTexture({ colors, orb, stars, earth }) {
  const cv = document.createElement('canvas');
  cv.width = 270; cv.height = 480;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 60, 0, 300);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  c.fillStyle = g; c.fillRect(0, 0, 270, 480);
  c.fillStyle = '#fff';
  if (stars) for (let i = 0; i < 130; i++) c.fillRect((i * 0.6180339 % 1) * 270, (i * 0.7548776 % 1) * 300, 1 + (i % 2), 1 + (i % 2));
  if (orb) { c.fillStyle = orb; c.beginPath(); c.arc(92, 172, 20, 0, 7); c.fill(); }
  if (earth) {
    c.fillStyle = '#2f8bff'; c.beginPath(); c.arc(92, 168, 25, 0, 7); c.fill();
    c.fillStyle = '#35c759'; for (const [x, y, r] of [[84, 160, 9], [100, 172, 8], [90, 182, 6]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.fillStyle = '#ffffffb0'; c.fillRect(76, 170, 22, 3); c.fillRect(92, 156, 18, 3);
  }
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function noel(s, world) {
  room(s, { floor: ['#fff3dc', '#e6d3b1', '#f3e4c8'], wall: 0x14614a, panel: 0x9c1524, trim: 0xffc93c, beam: 0x0c3b2d, ceiling: 0x0f4a38 });
  const green = 0x2fae4e;
  // Guirlande lumineuse (deux groupes qui clignotent en alternance)
  const bulb = (x, y, z, r, i) => (ball(s, r, world.bulbs[i % 2][i % 5], x, y, z).castShadow = false);
  for (let i = 0; i < 30; i++) {
    const x = -6.5 + i * 0.44;
    const y = 4.5 - Math.abs(Math.sin(i * 0.6)) * 0.12;
    box(s, 0.46, 0.04, 0.04, green, x, y + 0.08, Z + 0.1);
    bulb(x, y, Z + 0.14, 0.075, i);
  }
  // Couronne
  ring(s, 0.38, 0.13, green, -3.7, 3.7, Z + 0.05);
  for (let i = 0; i < 6; i++) ball(s, 0.07, 0xe03131, -3.7 + Math.cos(i * 1.05) * 0.38, 3.7 + Math.sin(i * 1.05) * 0.38, Z + 0.2);
  // Tableau de liège : graphiques de richesse
  box(s, 2.3, 1.6, 0.1, 0x7a4a24, -1.1, 3.1, Z);
  box(s, 2.1, 1.4, 0.06, 0xb98a56, -1.1, 3.1, Z + 0.05);
  [[-1.75, 3.4, 0xf1f3f5], [-1.2, 3.45, 0xe9b52a], [-0.6, 3.45, 0x2f9e44], [-1.7, 2.8, 0x2f9e44], [-1.05, 2.78, 0xc2255c], [-0.45, 2.8, 0x1c5fa0]].forEach(([x, y, c], i) => (box(s, 0.5, 0.52, 0.03, c, x, y, Z + 0.1).rotation.z = (i % 3 - 1) * 0.05));
  // Fanions JOYEUX NOËL
  [...'JOYEUX NOËL'].forEach((ch, i) => {
    if (ch === ' ') return;
    canvasPlane(s, 0.24, 0.32, -2.4 + i * 0.27, 4.12 - Math.sin((i / 10) * Math.PI) * 0.1, Z + 0.16, (c, w, h) => {
      c.fillStyle = i % 2 ? '#15803d' : '#c1121f';
      c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h * 0.75); c.lineTo(w / 2, h); c.lineTo(0, h * 0.75); c.fill();
      c.fillStyle = '#fff'; c.font = font(h * 0.58); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(ch, w / 2, h * 0.42);
    }, 256);
  });
  // Règlement
  canvasPlane(s, 1.4, 1.35, 1.2, 3.15, Z + 0.02, (c, w, h) => {
    c.fillStyle = '#f3ede0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#b4162c'; c.fillRect(0, 0, w, h * 0.22);
    c.fillStyle = '#fff'; c.font = font(h * 0.12); c.textBaseline = 'middle'; c.fillText('RÈGLEMENT', w * 0.07, h * 0.12);
    c.fillStyle = '#222'; c.font = font(h * 0.085);
    ['1. Être poli', '2. Bonne excuse', '3. Dire merci'].forEach((l, i) => c.fillText(l, w * 0.07, h * (0.38 + i * 0.2)));
  }, 256);
  for (const [x, y, r] of [[-4.6, 3.95, 0.5], [0.15, 3.95, 0.42], [2.25, 3.9, 0.45]]) canvasPlane(s, r, r, x, y, Z + 0.02, (c, w, h) => {
    c.strokeStyle = '#8fb3cc'; c.lineWidth = w * 0.07; c.translate(w / 2, h / 2);
    for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -h * 0.45); c.moveTo(-w * 0.13, -h * 0.38); c.lineTo(0, -h * 0.24); c.lineTo(w * 0.13, -h * 0.38); c.stroke(); }
  }, 256);
  // Horloge, au bord gauche
  const clock = cone(s, 0.42, 0.42, 0.1, 0xf8f9fa, -5.55, 3.8, Z);
  clock.rotation.x = Math.PI / 2;
  ring(s, 0.42, 0.05, 0x1b1b1b, -5.55, 3.8, Z + 0.06);
  // Houx autour de la porte du coffre
  for (let i = 0; i < 24; i++) {
    const [x, y] = i < 9 ? [2.75, 0.9 + i * 0.3] : [2.75 + (i - 9) * 0.22, 3.55];
    ball(s, 0.15, i % 2 ? green : 0x2b9348, x, y, Z + 0.2);
    if (i % 2) bulb(x + 0.03, y, Z + 0.36, 0.06, i);
  }
  // Sapin et chaussettes
  const tree = new THREE.Group();
  tree.position.set(-3.1, 0, -5.6);
  cone(tree, 0.12, 0.15, 0.5, 0x6b3a1c, 0, 0.25, 0);
  [[0.95, 1.0, 0.8], [0.75, 0.9, 1.4], [0.52, 0.8, 1.95]].forEach(([r, h, y], k) => {
    cone(tree, 0.02, r, h, k % 2 ? 0x1f9d4d : green, 0, y, 0);
    for (let i = 0; i < 6; i++) ball(tree, 0.07, [0xe03131, 0xffd43b, 0x4dabf7][i % 3], Math.cos(i * 1.05 + k) * r * 0.8, y - h * 0.3, Math.sin(i * 1.05 + k) * r * 0.8);
  });
  const star = add45(tree, 0xffe066, 0, 2.55, 0);
  star.material = mat(0xffe066, { emissive: 0xffc400, emissiveIntensity: 0.6 });
  s.add(tree);
  gift(s, 0.45, 0xd11a2a, 0xffd43b, -3.3, 0, -4.4);
  gift(s, 0.4, 0x2b7de9, 0xffffff, -2.2, 0, -5);
  [0xc1121f, 0x15803d, 0xc1121f].forEach((c, i) => {
    box(s, 0.2, 0.42, 0.1, c, -4.7 + i * 0.38, 2.6, Z + 0.05);
    box(s, 0.32, 0.17, 0.1, c, -4.64 + i * 0.38, 2.4, Z + 0.05);
    box(s, 0.24, 0.1, 0.12, 0xffffff, -4.7 + i * 0.38, 2.83, Z + 0.05);
  });
  // Cadeaux devant le bureau
  gift(s, 0.46, 0xd11a2a, 0xffd43b, -0.85, 0, 0.55);
  gift(s, 0.32, 0x2b7de9, 0xffffff, -0.35, 0, 0.6);
  gift(s, 0.26, 0xd11a2a, 0xffd43b, 0.22, 0, 0.6);
  gift(s, 0.34, 0x6d28d9, 0xffd43b, 0.72, 0, 0.6);
  gift(s, 0.5, 0x12a66a, 0xd11a2a, 1.25, 0, 0.55);
}
function banque(s, world) {
  room(s, { floor: ['#fdf3d7', '#e8cf94', '#f4e2b6'], wall: 0x7d1330, panel: 0x2b0a18, trim: 0xffc93c, beam: 0x3d0a1c, ceiling: 0x4d0f24 });
  for (const x of [-4.1, -1.95, 2.35]) {
    cone(s, 0.24, 0.28, 4.4, 0xf8f1df, x, 2.4, WALL + 0.45);
    for (const y of [0.15, 4.6]) box(s, 0.72, 0.3, 0.72, 0xffc93c, x, y, WALL + 0.45, GOLD);
  }
  sign(s, 'BANQUE', 1.7, 0.5, -3.02, 4.1, Z + 0.06, '#1a1020', '#ffd43b');
  sign(s, '€', 1.3, 1.3, 0.2, 3.3, Z + 0.06, '#0f4a34', '#ffd43b');
  for (let i = 0; i < 16; i++) ball(s, 0.08, world.bulbs[i % 2][2], -4.4 + i * 0.45, 4.72, WALL + 0.5).castShadow = false;
  goldPile(s, -3, 0, -6); goldPile(s, -3, 0.63, -6.2); goldPile(s, -4.6, 0, -6.4);
  goldPile(s, -2.9, 0, -4.6);
  coins(s);
}
function plage(s) {
  ground(s, '#f7d489', speckle('#e2b765', '#ffe9b5'));
  sea(s, 0x0fa3d8, 0xffffff);
  palm(s, -3.6, -6.4, 3.7); palm(s, 1.95, -7.6, 4.1);
  // Yacht
  box(s, 3.4, 0.6, 1.1, 0xffffff, -1.2, 0.55, -14); box(s, 2, 0.5, 0.9, 0xf1f3f5, -1.4, 1.05, -14); box(s, 1.7, 0.2, 0.92, 0x16203a, -1.4, 1.1, -13.98);
  box(s, 3.42, 0.12, 1.12, 0xe03131, -1.2, 0.36, -14);
  // Parasol et transat
  cone(s, 0.04, 0.04, 2.4, 0xffffff, -2.2, 1.2, -5.4);
  for (let i = 0; i < 4; i++) cone(s, 0.95 - i * 0.28 - 0.26, 0.95 - i * 0.28, 0.13, i % 2 ? 0xffffff : 0xff3b5c, -2.2, 2.2 + i * 0.13, -5.4);
  box(s, 0.6, 0.12, 1.3, 0xff922b, -3, 0.35, -4.6); box(s, 0.6, 0.7, 0.12, 0xff922b, -3, 0.65, -5.2).rotation.x = -0.4;
  ball(s, 0.26, 0xff4fa8, -0.35, 0.26, 0.6); ball(s, 0.1, 0xffffff, -0.35, 0.44, 0.7);
  coins(s);
}
function lune(s) {
  ground(s, '#8d93a3', (c, w, h) => {
    speckle('#7a8091', '#a3a9b8')(c, w, h);
    for (let i = 0; i < 46; i++) {
      const x = (i * 0.6180339 % 1) * w, y = (i * 0.7548776 % 1) * h, r = 10 + (i * 17) % 32;
      c.fillStyle = '#666c7c'; c.beginPath(); c.ellipse(x, y, r, r * 0.8, 0, 0, 7); c.fill();
      c.strokeStyle = '#b4bac8'; c.lineWidth = 4; c.stroke();
    }
  });
  for (const [x, z, r] of [[-4.6, -10, 1.3], [-1.5, -12, 1.7], [1.6, -11, 1.1], [7, -10, 2]]) ball(s, r, 0x6c7282, x, 0, z).scale.y = 0.7;
  // Fusée
  cone(s, 0.42, 0.5, 2, 0xffffff, -3.3, 1.5, -6.4); cone(s, 0.02, 0.42, 0.8, 0xe03131, -3.3, 2.9, -6.4);
  ball(s, 0.2, 0x4dabf7, -3.3, 1.9, -5.98); cone(s, 0.51, 0.52, 0.2, 0xffc93c, -3.3, 0.75, -6.4, GOLD);
  for (const a of [0, 2.1, 4.2]) box(s, 0.16, 0.8, 0.5, 0xe03131, -3.3 + Math.cos(a) * 0.5, 0.45, -6.4 + Math.sin(a) * 0.5).rotation.y = -a;
  // Drapeau
  cone(s, 0.035, 0.035, 2.7, 0xffffff, 0.1, 1.35, -6.6);
  canvasPlane(s, 1.1, 0.7, 0.67, 2.3, -6.6, (c, w, h) => { c.fillStyle = '#0f8a43'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd43b'; c.font = font(h * 0.85); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('€', w / 2, h * 0.54); });
  coins(s);
}
function ile(s) {
  ground(s, '#e9b25d', speckle('#cf9440', '#ffd58a'));
  sea(s, 0x6b2f8f, 0xffc58a);
  palm(s, -3.7, -6.6, 3.9);
  // Bateau pirate
  box(s, 3, 0.8, 1, 0x4a2412, -1.1, 0.6, -14); box(s, 0.8, 0.5, 1, 0x4a2412, -2.4, 1.2, -14); box(s, 3.04, 0.1, 1.04, 0xffc93c, -1.1, 0.95, -14);
  cone(s, 0.06, 0.06, 3, 0x2b1408, -1, 2.3, -14); box(s, 1.9, 1.3, 0.06, 0x16161c, -1, 2.6, -13.9); ball(s, 0.28, 0xffffff, -1, 2.7, -13.85); box(s, 0.24, 0.16, 0.2, 0xffffff, -1, 2.43, -13.75);
  // Coffre au trésor et tonneaux
  box(s, 1.3, 0.6, 0.8, 0x7a3f1f, -2.9, 0.3, -5); box(s, 1.34, 0.12, 0.84, 0xffc93c, -2.9, 0.5, -5, GOLD); box(s, 1.3, 0.5, 0.16, 0x8f4d26, -2.9, 0.85, -5.42).rotation.x = -0.35;
  for (let i = 0; i < 12; i++) ball(s, 0.17, i % 4 ? 0xffc93c : 0xff3b5c, -3.35 + (i % 4) * 0.3, 0.66 + (i % 3) * 0.05, -5.2 + Math.floor(i / 4) * 0.2, GOLD);
  for (const [x, z] of [[1.7, -5.6], [2.2, -6.1]]) { cone(s, 0.32, 0.32, 0.85, 0x8a4a22, x, 0.43, z); for (const y of [0.2, 0.66]) cone(s, 0.335, 0.335, 0.07, 0x2b2d35, x, y, z); }
  sign(s, 'TRÉSOR', 1.2, 0.42, 0.55, 2.2, -7.2, '#4a2412', '#ffd43b'); cone(s, 0.05, 0.05, 2, 0x4a2412, 0.55, 1, -7.3);
  coins(s);
}
function disco(s, world) {
  room(s, { floor: ['#ff4fa8', '#3d8bfd', '#7c3aed'], wall: 0x2a1259, panel: 0x14072f, trim: 0xff4fa8, beam: 0x14072f, ceiling: 0x1c0b40 });
  ball(s, 0.55, 0xe9ecf5, -0.75, 3.7, -7, { metalness: 0.9, roughness: 0.15, emissive: 0x8f9bd8, emissiveIntensity: 0.5 });
  box(s, 0.03, 2.3, 0.03, 0xffffff, -0.75, 5.3, -7);
  for (let r = 0; r < 5; r++) for (let i = 0; i < 10; i++) { const a = i * 0.628 + r * 0.3, y = -0.4 + r * 0.2, k = Math.sqrt(0.32 - y * y); box(s, 0.1, 0.1, 0.03, world.bulbs[(i + r) % 2][i % 5], -0.75 + Math.sin(a) * k, 3.7 + y, -7 + Math.cos(a) * k).rotation.y = a; }
  for (let i = 0; i < 30; i++) ball(s, 0.085, world.bulbs[i % 2][i % 5], -6.5 + i * 0.44, 4.6 - Math.abs(Math.sin(i * 0.5)) * 0.2, Z + 0.14).castShadow = false;
  for (const x of [-3.7, 2]) {
    box(s, 1, 2.1, 0.7, 0x0c0c12, x, 1.05, -7.2);
    for (const [y, r] of [[0.65, 0.34], [1.45, 0.24]]) { ring(s, r, 0.05, 0xff4fa8, x, y, -6.83, glow(0xff4fa8)); ball(s, r * 0.55, 0x33333f, x, y, -6.9); }
  }
  sign(s, 'DISCO', 1.9, 0.62, -2.9, 3.5, Z + 0.06, '#14072f', '#3cf0ff');
  coins(s);
}

const DAY = [0xfff1d6, 2.3, 0xeaf4ff];
/** name : écrit sous le titre ; line : réplique d'arrivée ; light : soleil, force, ambiance. */
export const DECORS = {
  noel: { name: 'BUREAU DE NOËL', build: noel, light: [0xfff1d6, 2.2, 0xfff4e0] },
  banque: { name: 'À LA BANQUE', build: banque, light: [0xfff1d6, 2.3, 0xfff0dc] },
  plage: { name: 'PLAGE PRIVÉE', build: plage, light: DAY, hat: 'beach', line: 'tPlage', sky: { colors: ['#0b6fe0', '#4db8ff', '#c9f0ff'], orb: '#fff3a0' } },
  lune: { name: 'SUR LA LUNE', build: lune, light: [0xffffff, 2.8, 0xdde3ff], hat: 'space', line: 'tLune', weather: 'stars', sky: { colors: ['#05060f', '#0b1033', '#1a1f55'], stars: true, earth: true } },
  ile: { name: 'ÎLE AU TRÉSOR', build: ile, light: [0xffc27a, 2.5, 0xffd9c2], hat: 'pirate', line: 'tIle', sky: { colors: ['#3b1d78', '#e0455e', '#ffb347'], orb: '#fff0b0' } },
  disco: { name: 'SOIRÉE DISCO', build: disco, light: [0xffe3ff, 2.0, 0xd9c2ff], hat: 'disco', line: 'tDisco', weather: 'stars' },
};
