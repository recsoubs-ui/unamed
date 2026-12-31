// Personnages en blocs arrondis (visiteurs, riche, Père Noël) et leurs poses.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const geos = new Map();
const mats = new Map();
const cached = (map, key, make) => map.get(key) || (map.set(key, make()), map.get(key));

export function mat(color, opts = {}) {
  return cached(mats, `${color}|${JSON.stringify(opts)}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...opts }));
}
function add(parent, geo, color, x, y, z, opts) {
  const m = new THREE.Mesh(geo, color.isMaterial ? color : mat(color, opts));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
export function box(parent, w, h, d, color, x = 0, y = 0, z = 0, opts) {
  const r = Math.min(0.06, w / 3, h / 3, d / 3);
  return add(parent, cached(geos, `b${w}|${h}|${d}`, () => new RoundedBoxGeometry(w, h, d, 2, r)), color, x, y, z, opts);
}
export function ball(parent, r, color, x = 0, y = 0, z = 0, opts) {
  return add(parent, cached(geos, `s${r}`, () => new THREE.SphereGeometry(r, 14, 10)), color, x, y, z, opts);
}
export function cone(parent, rTop, rBottom, h, color, x = 0, y = 0, z = 0, opts) {
  return add(parent, cached(geos, `c${rTop}|${rBottom}|${h}`, () => new THREE.CylinderGeometry(rTop, rBottom, h, 18)), color, x, y, z, opts);
}
export function ring(parent, r, tube, color, x = 0, y = 0, z = 0, opts) {
  return add(parent, cached(geos, `t${r}|${tube}`, () => new THREE.TorusGeometry(r, tube, 8, 24)), color, x, y, z, opts);
}

const GOLD = [0xffc93c, { metalness: 0.5, roughness: 0.35 }];

export const SKINS = ['#f5d0a9', '#e8b48a', '#c68642', '#8d5524', '#ffdbac', '#a86b3c', '#5f371c'];
const SHIRTS = ['#e6004c', '#12a66a', '#e8590c', '#7a1fd1', '#1971c2', '#f1b400', '#2f5d1a', '#e64980', '#f1f3f5', '#15aabf'];
const PANTS = ['#4b4b35', '#16203a', '#2b2b2b', '#5b3a1e', '#33415c'];
const HAIRS = ['#111111', '#2c1b10', '#5a3a1a', '#d19a2e', '#a23b16'];
const STYLES = ['short', 'spiky', 'long', 'afro', 'bun', 'cap'];
const one = (a) => a[Math.floor(Math.random() * a.length)];

export function randomLook() {
  return {
    skin: one(SKINS), shirt: one(SHIRTS), pants: one(PANTS), hair: one(HAIRS), style: one(STYLES),
    cap: one(['#2563eb', '#dc2626', '#16a34a', '#f59e0b']), shoes: one(['#f1f3f5', '#d11a2a', '#1b1b1b']),
    bag: Math.random() < 0.6 ? one(['#7cb518', '#3b1f6b', '#c1121f', '#0b7285']) : null,
  };
}

/** Dessine yeux, sourcils et bouche ; sert aux visages 3D et au portrait de la carte. */
export function drawFace(c, mood, size = 128) {
  const k = size / 128;
  c.save();
  c.scale(k, k);
  for (const s of [-1, 1]) {
    const x = 64 + s * 24;
    if (mood === 'joy') {
      // Yeux fermés de plaisir, comme dans la vidéo
      c.strokeStyle = '#1a1208'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.arc(x, 62, 10, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
      c.beginPath(); c.moveTo(x - 10, 38); c.lineTo(x + 10, 38); c.stroke();
      continue;
    }
    c.fillStyle = '#fff';
    c.beginPath(); c.ellipse(x, 58, 11, 12, 0, 0, 7); c.fill();
    c.fillStyle = '#1a1208';
    c.beginPath(); c.arc(x + 2, 59, 7, 0, 7); c.fill();
    c.strokeStyle = '#1a1208'; c.lineWidth = 5; c.lineCap = 'round';
    const tilt = mood === 'sad' ? -7 : mood === 'stern' ? 6 : 0;
    c.beginPath(); c.moveTo(x - 11, 38 - s * tilt * 0.5); c.lineTo(x + 11, 38 + s * tilt * -1 + s * tilt * 0.5 + (mood === 'happy' ? -2 : 0)); c.stroke();
  }
  c.beginPath();
  if (mood === 'talk') { c.fillStyle = '#5c1010'; c.ellipse(64, 94, 13, 10, 0, 0, 7); c.fill(); }
  else {
    if (mood === 'sad') c.arc(64, 106, 15, Math.PI * 1.2, Math.PI * 1.8);
    else if (mood === 'stern') { c.moveTo(50, 94); c.lineTo(78, 94); }
    else c.arc(64, 82, mood === 'happy' || mood === 'joy' ? 18 : 15, Math.PI * 0.2, Math.PI * 0.8);
    c.stroke();
  }
  c.restore();
}
/** Photo d'identité affichée sur la carte ; sans personnage, un fond vide. */
export function drawPortrait(canvas, l) {
  const c = canvas.getContext('2d');
  c.fillStyle = '#c5e3ff'; c.fillRect(0, 0, 160, 160);
  if (!l) return;
  c.fillStyle = l.shirt; c.fillRect(22, 124, 116, 36);
  if (l.style === 'long' || l.style === 'afro') { c.fillStyle = l.hair; c.fillRect(26, 20, 108, 104); }
  c.fillStyle = l.skin; c.fillRect(36, 34, 88, 92);
  c.fillStyle = l.style === 'cap' ? l.cap : l.hair; c.fillRect(32, 18, 96, 26);
  c.save(); c.translate(34, 32); drawFace(c, 'neutral', 92); c.restore();
}
const faces = new Map();
const faceMat = (mood) => cached(faces, mood, () => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  drawFace(cv.getContext('2d'), mood);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, transparent: true });
});
const faceGeo = new THREE.PlaneGeometry(0.52, 0.52);

export function hairdo(head, l) {
  const h = l.hair;
  if (l.style === 'cap') {
    box(head, 0.64, 0.2, 0.62, l.cap, 0, 0.6, 0);
    box(head, 0.56, 0.06, 0.3, l.cap, 0, 0.54, 0.4);
    return box(head, 0.62, 0.22, 0.2, h, 0, 0.42, -0.24);
  }
  if (l.style === 'afro') {
    for (const [x, y, z] of [[0, 0.66, 0], [-0.24, 0.55, 0], [0.24, 0.55, 0], [0, 0.5, -0.22], [0, 0.62, 0.14]]) ball(head, 0.25, h, x, y, z - 0.04);
    return;
  }
  box(head, 0.64, 0.18, 0.64, h, 0, 0.6, -0.01);
  box(head, 0.64, l.style === 'long' ? 0.8 : 0.36, 0.18, h, 0, l.style === 'long' ? 0.28 : 0.44, -0.26);
  if (l.style === 'long') for (const s of [-1, 1]) box(head, 0.12, 0.62, 0.36, h, s * 0.3, 0.34, -0.12);
  if (l.style === 'bun') ball(head, 0.17, h, 0, 0.78, -0.1);
  if (l.style === 'spiky') for (let i = 0; i < 9; i++) cone(head, 0.01, 0.1, 0.22, h, (i % 3 - 1) * 0.2, 0.74, (Math.floor(i / 3) - 1) * 0.2);
}

function richOutfit(c) {
  const [g, go] = GOLD;
  // Costume noir, plastron blanc, nœud papillon, chaîne et montre en or
  box(c.torso, 0.34, 0.6, 0.06, 0xf8f9fa, 0, 0.46, 0.21);
  for (const s of [-1, 1]) {
    box(c.torso, 0.1, 0.56, 0.07, 0x2b2d42, s * 0.2, 0.46, 0.215).rotation.z = s * 0.16;
    box(c.torso, 0.14, 0.11, 0.08, g, s * 0.08, 0.76, 0.26, go).rotation.z = s * 0.3;
  }
  const chain = ring(c.torso, 0.15, 0.018, g, 0, 0.56, 0.25, go);
  chain.scale.y = 1.25;
  cone(c.torso, 0.08, 0.08, 0.04, g, 0, 0.3, 0.28, go).rotation.x = Math.PI / 2;
  for (const a of [c.armL, c.armR]) box(a, 0.27, 0.07, 0.29, g, 0, -0.5, 0, go);
  // Haut-de-forme, monocle, moustache
  c.hats = {};
  const top = (c.hats.top = new THREE.Group());
  c.head.add(top);
  cone(top, 0.46, 0.46, 0.05, 0x15151f, 0, 0.6, 0);
  cone(top, 0.33, 0.29, 0.52, 0x15151f, 0, 0.87, 0);
  cone(top, 0.302, 0.298, 0.1, g, 0, 0.68, 0, go);
  ring(c.head, 0.11, 0.018, g, 0.1, 0.34, 0.31, go);
  box(c.head, 0.012, 0.36, 0.012, g, 0.2, 0.14, 0.3, go);
  for (const s of [-1, 1]) box(c.head, 0.2, 0.08, 0.08, 0xd0d0d0, s * 0.09, 0.21, 0.31).rotation.z = s * -0.25;
  for (const s of [-1, 1]) box(c.head, 0.07, 0.24, 0.24, 0xc4c4c4, s * 0.3, 0.36, -0.1);
}
/** Tenues du riche selon le décor. */
const HATS = {
  beach(g) {
    cone(g, 0.58, 0.6, 0.05, 0xf2d58a, 0, 0.6, 0);
    cone(g, 0.28, 0.34, 0.26, 0xf2d58a, 0, 0.74, 0);
    cone(g, 0.345, 0.35, 0.08, 0xe03131, 0, 0.66, 0);
    shades(g, 0x16161c);
  },
  space(g) {
    const glass = ball(g, 0.62, GLASS, 0, 0.32, 0);
    glass.castShadow = false;
    ring(g, 0.44, 0.08, 0xf1f3f5, 0, -0.06, 0).rotation.x = Math.PI / 2;
    cone(g, 0.02, 0.02, 0.3, 0xf1f3f5, 0.3, 0.95, 0);
    ball(g, 0.06, 0xff3b3b, 0.3, 1.12, 0, { emissive: 0xff3b3b, emissiveIntensity: 1 });
  },
  pirate(g) {
    box(g, 0.66, 0.16, 0.64, 0xc1121f, 0, 0.52, 0);
    const brim = cone(g, 0.62, 0.5, 0.16, 0x16161c, 0, 0.66, 0);
    brim.scale.z = 0.7;
    ball(g, 0.36, 0x16161c, 0, 0.72, 0).scale.y = 0.9;
    ball(g, 0.1, 0xffffff, 0, 0.8, 0.36);
    box(g, 0.17, 0.15, 0.04, 0x111111, -0.12, 0.36, 0.31);
    box(g, 0.6, 0.03, 0.04, 0x111111, 0, 0.44, 0.3);
  },
  disco(g) {
    ball(g, 0.42, 0xff4fa8, 0, 0.62, -0.06).scale.y = 0.8;
    for (const s of [-1, 1]) ball(g, 0.22, 0xff4fa8, s * 0.32, 0.5, -0.08);
    shades(g, 0xffd43b);
  },
};
function shades(g, color) {
  for (const s of [-1, 1]) box(g, 0.24, 0.15, 0.05, color, s * 0.14, 0.36, 0.34);
  box(g, 0.6, 0.04, 0.05, color, 0, 0.42, 0.33);
}
function santaOutfit(c) {
  const w = 0xfafafa;
  box(c.torso, 0.14, 0.78, 0.05, w, 0, 0.4, 0.22);
  box(c.torso, 0.7, 0.12, 0.47, 0x141414, 0, 0.12, 0);
  box(c.torso, 0.16, 0.13, 0.06, GOLD[0], 0, 0.12, 0.25, GOLD[1]);
  for (const a of [c.armL, c.armR]) box(a, 0.28, 0.1, 0.3, w, 0, -0.5, 0);
  box(c.head, 0.66, 0.12, 0.66, w, 0, 0.58, 0);
  const hat = cone(c.head, 0.02, 0.32, 0.56, 0xd11a2a, 0.03, 0.9, 0);
  hat.rotation.z = -0.12;
  ball(c.head, 0.1, w, 0.07, 1.2, 0);
  for (const [bw, y] of [[0.6, 0.12], [0.5, 0], [0.38, -0.12]]) box(c.head, bw, 0.16, 0.2, w, 0, y, 0.3);
  for (const s of [-1, 1]) {
    box(c.head, 0.1, 0.5, 0.4, w, s * 0.3, 0.3, 0.05);
    box(c.head, 0.2, 0.09, 0.1, w, s * 0.09, 0.21, 0.34).rotation.z = s * -0.25;
    ring(c.head, 0.09, 0.014, 0x3a3a3a, s * 0.1, 0.34, 0.31);
  }
}

function robberOutfit(c) {
  for (const y of [0.16, 0.42, 0.68]) box(c.torso, 0.68, 0.12, 0.44, 0x16161c, 0, y, 0);
  box(c.head, 0.63, 0.26, 0.62, 0x16161c, 0, 0.56, 0);
  box(c.head, 0.6, 0.16, 0.02, 0x16161c, 0, 0.35, 0.29);
  for (const s of [-1, 1]) ball(c.head, 0.05, 0xffffff, s * 0.11, 0.35, 0.3);
  ball(c.armR, 0.3, 0x9c6b3a, 0, -0.85, 0.1);
  box(c.armR, 0.2, 0.14, 0.2, 0xffd43b, 0, -0.55, 0.1);
}
function copOutfit(c) {
  box(c.torso, 0.7, 0.1, 0.46, 0x111111, 0, 0.1, 0);
  box(c.torso, 0.12, 0.14, 0.04, GOLD[0], 0.17, 0.58, 0.22, GOLD[1]);
  box(c.head, 0.66, 0.2, 0.66, 0x14245c, 0, 0.64, 0);
  box(c.head, 0.56, 0.05, 0.24, 0x0b0b0b, 0, 0.55, 0.38);
  box(c.head, 0.14, 0.12, 0.04, GOLD[0], 0, 0.65, 0.34, GOLD[1]);
}

export const DANCE_PERIOD = 0.8; // mesuré sur la vidéo : un balancier complet des bras
export const ICE = new THREE.MeshStandardMaterial({ color: 0x9bdcff, roughness: 0.15, emissive: 0x1c5f8a, emissiveIntensity: 0.35 });
export const GLASS = new THREE.MeshStandardMaterial({ color: 0x8fdcff, roughness: 0.05, transparent: true, opacity: 0.5, depthWrite: false });

export class Character {
  constructor(look, { scale = 1, kind = 'guest' } = {}) {
    this.look = look;
    this.root = new THREE.Group();
    this.scale = scale;
    this.root.scale.setScalar(scale);
    const rig = (this.rig = new THREE.Group());
    this.root.add(rig);
    const pivot = (parent, x, y) => {
      const g = new THREE.Group();
      g.position.set(x, y, 0);
      parent.add(g);
      return g;
    };
    this.legL = pivot(rig, 0.16, 0.74);
    this.legR = pivot(rig, -0.16, 0.74);
    for (const l of [this.legL, this.legR]) {
      box(l, 0.29, 0.7, 0.32, look.pants, 0, -0.33, 0);
      box(l, 0.31, 0.14, 0.46, look.shoes, 0, -0.67, 0.07);
    }
    this.torso = pivot(rig, 0, 0.7);
    box(this.torso, 0.66, 0.84, 0.42, look.shirt, 0, 0.42, 0);
    this.armL = pivot(this.torso, 0.43, 0.74);
    this.armR = pivot(this.torso, -0.43, 0.74);
    for (const a of [this.armL, this.armR]) {
      box(a, 0.24, 0.56, 0.26, look.shirt, 0, -0.22, 0);
      box(a, 0.23, 0.24, 0.25, look.skin, 0, -0.6, 0);
    }
    this.head = pivot(this.torso, 0, 0.86);
    box(this.head, 0.58, 0.6, 0.58, look.skin, 0, 0.31, 0);
    this.face = new THREE.Mesh(faceGeo, faceMat('neutral'));
    this.face.position.set(0, 0.31, 0.296);
    this.head.add(this.face);
    this.wad = box(this.armR, 0.2, 0.12, 0.34, 0x2f9e44, 0, -0.7, 0.14);
    this.wad.visible = false;
    if (look.bag) box(this.torso, 0.5, 0.6, 0.24, look.bag, 0, 0.42, -0.32);
    if (kind === 'rich') richOutfit(this);
    else if (kind === 'santa') santaOutfit(this);
    else if (kind === 'robber') robberOutfit(this);
    else if (kind === 'cop') copOutfit(this);
    else if (look.outfit) look.outfit(this); // tenue propre à ce personnage
    else hairdo(this.head, look);

    this.base = kind === 'rich' || kind === 'santa' ? 'stern' : 'neutral';
    this.mood = this.base;
    this.pose = 'idle'; // idle | beg | cheer | sad | give | drive
    this.talking = false;
    this.t = Math.random() * 10;
    this.path = [];
    this.speed = 2.4;
    this.yaw = 0; // orientation voulue à l'arrêt
    this.size = 1; // rétréci : 0,2
    this.alt = 0; // hauteur de la fusée
    this.frozen = false;
    this.spin = 0; // tours de toupie par seconde
    this.p = { armLx: 0, armRx: 0, armLz: 0.06, armRz: -0.06, legs: 0, hop: 0, lean: 0, twist: 0, headX: 0, headZ: 0 };
  }
  /** Change le chapeau du riche ; sans nom connu, le haut-de-forme. */
  wear(name) {
    const id = HATS[name] ? name : 'top';
    if (!this.hats[id]) {
      this.hats[id] = new THREE.Group();
      this.head.add(this.hats[id]);
      HATS[id](this.hats[id]);
    }
    for (const k in this.hats) this.hats[k].visible = k === id;
  }
  /** Devient un glaçon : corps bleu, pris dans un bloc de glace. */
  freeze() {
    this.frozen = true;
    this.root.traverse((m) => {
      if (m.isMesh && m !== this.face) m.material = ICE;
    });
    this.block = new THREE.Group();
    this.root.add(this.block);
    box(this.block, 1.35, 2.3, 1.0, GLASS, 0, 1.15, 0);
    for (const [x, z, h] of [[-0.45, 0.2, 0.34], [0.1, -0.2, 0.44], [0.48, 0.15, 0.28]]) cone(this.block, 0.01, 0.17, h, GLASS, x, 2.3 + h / 2, z);
    box(this.block, 1.7, 0.1, 1.3, ICE, 0, 0.05, 0);
    this.block.traverse((m) => (m.castShadow = false));
  }
  /** Fusée : réacteurs dans le dos et flammes sous les pieds. */
  addRocket() {
    this.flames = [];
    for (const s of [-1, 1]) {
      cone(this.torso, 0.13, 0.13, 0.7, 0xe03131, s * 0.17, 0.42, -0.36);
      cone(this.torso, 0.01, 0.13, 0.26, 0xf8f9fa, s * 0.17, 0.9, -0.36);
      for (const [r, h, color] of [[0.17, 1.0, 0xff7a1a], [0.1, 0.65, 0xffe066]]) {
        const f = cone(this.rig, r, 0.01, h, color, s * 0.17, 0.1 - h / 2, -0.1, { emissive: color, emissiveIntensity: 1 });
        f.castShadow = false;
        this.flames.push(f);
      }
    }
  }
  get walking() {
    return this.path.length > 0;
  }
  /** Suit les points [x, z] puis résout la promesse. */
  walkTo(points, speed = 2.4) {
    this.path = points.map(([x, z]) => new THREE.Vector3(x, 0, z));
    this.speed = speed;
    this._arrived?.();
    return new Promise((r) => (this._arrived = r));
  }
  _move(dt) {
    let yaw = this.yaw;
    if (this.walking) {
      const pos = this.root.position;
      const to = this.path[0].clone().sub(pos);
      const d = to.length();
      const step = this.speed * dt;
      yaw = Math.atan2(to.x, to.z);
      if (d <= step) {
        pos.copy(this.path.shift());
        if (!this.walking) {
          const done = this._arrived;
          this._arrived = null;
          done?.();
        }
      } else pos.addScaledVector(to, step / d);
    }
    const diff = Math.atan2(Math.sin(yaw - this.root.rotation.y), Math.cos(yaw - this.root.rotation.y));
    this.root.rotation.y += diff * Math.min(1, dt * 10);
  }
  /** Hauteur du dessus de la tête, pour l'étiquette et la bulle. */
  get top() {
    return 2.45 * this.size + this.alt;
  }
  /** beat = secondes depuis le début de la danse, ou null. */
  update(dt, beat = null) {
    this.t += dt;
    const t = this.t;
    this._move(dt);
    this.root.scale.setScalar(this.scale * this.size);
    if (this.frozen) return; // figé dans la glace
    this.flames?.forEach((f, i) => (f.scale.y = 0.75 + Math.sin(t * 45 + i) * 0.25));
    const q = { armLx: 0, armRx: 0, armLz: 0.06, armRz: -0.06, legs: 0, hop: 0, lean: 0, twist: 0, headX: 0, headZ: 0 };
    q.headZ = Math.sin(t * 1.3) * 0.03;
    if (this.walking) {
      const s = Math.sin(t * this.speed * 4);
      q.legs = s * 0.65;
      q.armLx = -s * 0.6;
      q.armRx = s * 0.6;
      q.hop = Math.abs(s) * 0.03;
    }
    if (this.pose === 'beg') {
      q.armLx = -1.25 + Math.sin(t * 6) * 0.22;
      q.armRx = -1.25 + Math.sin(t * 6 + 0.8) * 0.22;
    } else if (this.pose === 'drive') {
      // Mains sur le volant ; en parlant, une main s'agite
      q.armLx = q.armRx = -1.1;
      if (this.talking) q.armRx = -1.7 + Math.sin(t * 9) * 0.4;
    } else if (this.pose === 'cheer') {
      q.armLx = q.armRx = -2.75 + Math.sin(t * 11) * 0.18;
      q.hop = Math.abs(Math.sin(t * 7)) * 0.16;
    } else if (this.pose === 'sad') {
      q.headX = 0.5;
      q.lean = 0;
      q.armLx *= 0.4;
      q.armRx *= 0.4;
    } else if (this.pose === 'give') q.armRx = -1.45;
    if (beat !== null) {
      // Danse de la vidéo : bras levés de chaque côté de la tête, une main monte quand l'autre descend
      const s = Math.sin((beat / DANCE_PERIOD) * Math.PI * 2);
      Object.assign(q, { armLx: -0.35, armRx: -0.35, armLz: 2.1 + s * 0.42, armRz: -2.1 + s * 0.42, legs: s * 0.18, hop: Math.abs(s) * 0.05, lean: s * 0.1, twist: s * 0.12, headX: 0, headZ: -s * 0.1 });
    }
    if (this.spin) {
      // Toupie : bras écartés, corps penché qui tourne
      this.turn = (this.turn || 0) + dt * this.spin * Math.PI * 2;
      Object.assign(q, { armLx: 0, armRx: 0, armLz: 1.55, armRz: -1.55, legs: 0, hop: 0, lean: Math.sin(t * 9) * 0.14 });
    } else if (this.flames) Object.assign(q, { armLx: 0, armRx: 0, armLz: 0.35 + Math.sin(t * 30) * 0.1, armRz: -0.35 - Math.sin(t * 30) * 0.1, legs: Math.sin(t * 24) * 0.2, headX: -0.2 });
    const p = this.p;
    const k = Math.min(1, dt * (beat !== null ? 24 : 14));
    for (const n in q) p[n] += (q[n] - p[n]) * k;
    this.armL.rotation.set(p.armLx, 0, p.armLz);
    this.armR.rotation.set(p.armRx, 0, p.armRz);
    this.legL.rotation.x = p.legs;
    this.legR.rotation.x = -p.legs;
    this.rig.position.y = p.hop + this.alt;
    this.rig.rotation.set(0, p.twist + (this.spin ? this.turn : 0), p.lean);
    this.head.rotation.set(p.headX, 0, p.headZ);
    this.torso.scale.y = 1 + Math.sin(t * 2.2) * 0.008;
    this.face.material = faceMat(this.talking && Math.sin(t * 22) > 0 ? 'talk' : beat !== null && !this.talking ? 'joy' : this.mood);
  }
}
