// Décor : même cadrage et même décoration de Noël que la vidéo, version bureau de riche.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { calm } from './fx.js';
import { Character, box, ball, cone, ring, mat } from './character.js';
import { DECORS, WALL, skyTexture } from './decors.js';
import { Weather } from './douane/themes.js';

const GOLD = { metalness: 0.5, roughness: 0.35 };
// Le visiteur en cours, puis la file en zigzag derrière lui : tout tient dans un écran de téléphone
export const SPOT = { front: [-1.5, 0], queue: [[-2.5, -1.7], [-0.85, -3.4], [-2.6, -4.2]], entry: [-5, -1.2] };
// Plans de caméra : [x, hauteur, distance, hauteur visée]
const SHOTS = { wide: [-0.32, 2.4, 11.4, 1.75], guest: [-0.62, 2.4, 10.4, 1.85], host: [0.1, 2.5, 10.2, 1.9] };
const FOV = 40;


export function canvasPlane(parent, w, h, x, y, z, draw, res = 128) {
  const cv = document.createElement('canvas');
  cv.width = w * res;
  cv.height = h * res;
  draw(cv.getContext('2d'), cv.width, cv.height);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9 }));
  m.position.set(x, y, z);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const font = (px) => `900 ${px}px Montserrat, Arial Black, sans-serif`;

export function gift(parent, s, color, ribbon, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = x * 0.6;
  box(g, s, s * 0.9, s, color, 0, s * 0.45, 0);
  box(g, s * 0.2, s * 0.93, s * 1.03, ribbon, 0, s * 0.46, 0);
  box(g, s * 1.03, s * 0.93, s * 0.2, ribbon, 0, s * 0.46, 0);
  for (const k of [-1, 1]) ring(g, s * 0.14, s * 0.04, ribbon, k * s * 0.13, s * 1.02, 0);
  parent.add(g);
}
function bills(parent, x, y, z, n) {
  for (let i = 0; i < n; i++) {
    box(parent, 0.5, 0.07, 0.28, i % 2 ? 0x2f9e44 : 0x51cf66, x, y + 0.035 + i * 0.07, z).rotation.y = (i % 3 - 1) * 0.12;
    box(parent, 0.1, 0.072, 0.29, 0xf8f0c0, x, y + 0.036 + i * 0.07, z).rotation.y = (i % 3 - 1) * 0.12;
  }
}
export function goldPile(parent, x, y, z) {
  for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) box(parent, 0.5, 0.2, 0.3, 0xffc93c, x + (i - (2 - r) / 2) * 0.54, y + 0.1 + r * 0.21, z, GOLD);
}

/** Base des deux jeux : rendu, caméra, secousses. shots : plans [x, hauteur, distance, hauteur visée, profondeur visée]. */
export class Stage3D {
  constructor(canvas, shots, fov, far = 60) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.fov = fov;
    this.camera = new THREE.PerspectiveCamera(fov, 9 / 16, 0.1, far);
    this.shots = shots;
    this.shot = 'wide';
    this.cam = [...shots.wide];
    this.shake = 0;
    this.zoom = 0;
    this.alarm = false;
  }
  /** Point 3D -> pourcentage de l'écran. */
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return [(v.x + 1) * 50, (1 - v.y) * 50];
  }

  resize(w, h, maxRatio = 2) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
    this.renderer.setSize(w, h, false);
    // Écran plus haut que 9:16 : on garde la même largeur de décor
    this.camera.aspect = w / h;
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.fov / 2)) * Math.max(1, 9 / 16 / (w / h))));
    this.camera.updateProjectionMatrix();
  }
  /** Place la caméra et dessine l'image. */
  film(dt, time) {
    this.shake = Math.max(0, this.shake - dt * 1.6);
    this.zoom = Math.max(0, this.zoom - dt * 0.7);
    const s = this.shake * this.shake * 0.22;
    this.shots[calm ? 'wide' : this.shot].forEach((v, i) => (this.cam[i] += (v - this.cam[i]) * Math.min(1, dt * 3.2)));
    const [cx, cy, cz, look, depth = 0] = this.cam;
    this.camera.position.set(cx + Math.sin(time * 61) * s, cy + Math.sin(time * 47) * s, cz);
    this.camera.lookAt(cx, look, depth);
    this.camera.zoom = 1 + this.zoom * 0.09;
    this.camera.updateProjectionMatrix();
    if (this.alarm) this.hemi.color.set(Math.floor(time * 2.5) % 2 ? 0xff6b6b : 0x6b8cff);
    this.renderer.render(this.scene, this.camera);
  }
}

const BULBS = [0xff4d4d, 0x4dabf7, 0xffe066, 0x69db7c, 0xf783ec];
export class World extends Stage3D {
  constructor(canvas) {
    super(canvas, SHOTS, FOV);
    this.hemi = new THREE.HemisphereLight(0xfff4e0, 0xa08c70, 1.5);
    this.scene.add(this.hemi);
    const sun = (this.sun = new THREE.DirectionalLight(0xfff1d6, 2.1));
    sun.position.set(-4, 9, 9);
    sun.target.position.set(0, 0, -3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 9, bottom: -6, near: 1, far: 30 });
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);

    this.seated = [];
    // Ampoules (deux groupes qui clignotent en alternance)
    this.bulbs = [0, 1].map((k) => BULBS.map((c) => mat(c, { emissive: c, emissiveIntensity: 0.8, name: `b${k}` })));
    this.deco = new THREE.Group(); // commun à tous les décors
    this.scene.add(this.deco);
    this._vault();
    this._desk();
    mergeByMaterial(this.deco);
    this.decors = {}; // décors déjà construits
    this.weather = new Weather(this.scene);

    const pants = '#1a1a26';
    this.rich = new Character({ skin: '#e8b48a', shirt: '#15151f', pants, shoes: '#0b0b0b' }, { scale: 1.3, kind: 'rich' });
    this.santa = new Character({ skin: '#f0c49a', shirt: '#d11a2a', pants: '#b01424', shoes: '#141414' }, { scale: 1.3, kind: 'santa' });
    for (const c of [this.rich, this.santa]) {
      c.root.position.set(1.15, 0, -1.35);
      c.yaw = c.root.rotation.y = -0.3;
      this.scene.add(c.root);
    }
    this._sack();
    this._party();
    this.setDecor('noel');
    this.flying = [];
  }

  get host() {
    return this.santa.root.visible ? this.santa : this.rich;
  }
  /** Change de lieu ; chaque décor n'est construit qu'à sa première visite. */
  setDecor(id) {
    const d = DECORS[id];
    if (!this.decors[id]) {
      const group = new THREE.Group();
      d.build(group, this);
      mergeByMaterial(group);
      this.scene.add(group);
      this.decors[id] = { group, sky: d.sky ? skyTexture(d.sky) : new THREE.Color(0x1a1020) };
    }
    for (const k in this.decors) this.decors[k].group.visible = k === id;
    this.decor = id;
    this.scene.background = this.decors[id].sky;
    this.weather.set(d.weather || null);
    this.rich.wear(d.hat);
    this.setMode(this.mode || null);
  }
  /** null | 'santa' | 'gold' | 'party' : change l'hôte, la lumière et les décorations. */
  setMode(mode) {
    this.mode = mode;
    this.santa.root.visible = this.sack.visible = mode === 'santa';
    this.rich.root.visible = mode !== 'santa';
    this.partyDeco.visible = mode === 'party';
    this.light = { gold: [0xffc84a, 3.4, 0xffd98a], party: [0xffe3f3, 2.4, 0xf6dcff] }[mode] || DECORS[this.decor].light;
    this.sun.color.set(this.light[0]);
    this.sun.intensity = this.light[1];
    this.hemi.color.set(this.light[2]);
  }

  _vault() {
    // Remplace la « salle 12 » : un coffre-fort où l'on compte les billets
    const s = this.deco;
    box(s, 3.4, 4, 0.2, 0x0f4a34, 4.3, 2, -13);
    for (const x of [2.7, 5.9]) box(s, 0.12, 4, 4, 0x8a6a2a, x, 2, -11); // côtés visibles dans les décors en plein air
    box(s, 3.4, 0.12, 4, 0x8a6a2a, 4.3, 3.9, -11);
    box(s, 5, 0.1, 4, 0xc49a6c, 4.3, 0.0, -11);
    for (const x of [2.83, 5.77]) box(s, 0.16, 3.45, 0.5, 0x6b3a1c, x, 1.7, WALL);
    box(s, 3.1, 0.16, 0.5, 0x6b3a1c, 4.3, 3.42, WALL);
    goldPile(s, 3.5, 0, -12.2);
    goldPile(s, 5.2, 0, -12.2);
    goldPile(s, 4.3, 0.63, -12.5);
    const looks = [
      { skin: '#e8b48a', shirt: '#6d28d9', hair: '#111111', style: 'short' },
      { skin: '#f5d0a9', shirt: '#e8590c', hair: '#d19a2e', style: 'spiky' },
      { skin: '#e8a36a', shirt: '#12a66a', hair: '#111111', style: 'spiky' },
    ];
    looks.forEach((l, i) => {
      const c = new Character({ pants: '#2b2b2b', shoes: '#1b1b1b', ...l }, { scale: 0.95 });
      c.root.position.set(3.35 + i * 0.85, 0.15, -10.6 + (i === 1 ? -0.7 : 0));
      c.yaw = c.root.rotation.y = -0.35;
      this.scene.add(c.root);
      this.seated.push(c);
      const z = c.root.position.z + 0.6;
      box(s, 0.75, 0.08, 0.5, 0x8a5a2b, c.root.position.x, 0.95, z);
      box(s, 0.08, 0.95, 0.08, 0x33333a, c.root.position.x, 0.47, z);
      bills(s, c.root.position.x, 0.99, z, 2 + i);
    });
    canvasPlane(s, 1.3, 0.44, 3.95, 3.98, WALL + 0.18, (c, w, h) => {
      c.fillStyle = '#1b3a6b'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
      c.fillStyle = '#fff'; c.font = font(36); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('COFFRE', w / 2, h / 2 + 2);
    });
  }

  _desk() {
    const s = this.deco;
    box(s, 2.5, 0.16, 1.1, 0x5a2d16, 0.25, 1.04, -0.35);
    box(s, 2.3, 0.98, 0.9, 0x8a4a26, 0.25, 0.49, -0.35);
    for (const x of [-0.45, 0.95]) box(s, 1.0, 0.66, 0.04, 0x7a3f1f, x, 0.5, 0.11);
    bills(s, -0.55, 1.12, -0.35, 4);
    gift(s, 0.2, 0x2fb380, 0xd11a2a, -0.12, 1.12, -0.2);
    // Sonnette, sac d'argent et lingots
    cone(s, 0.04, 0.13, 0.12, 0xffc93c, 0.17, 1.18, -0.1, GOLD);
    ball(s, 0.03, 0xffc93c, 0.17, 1.26, -0.1, GOLD);
    for (let i = 0; i < 3; i++) box(s, 0.32, 0.11, 0.17, 0xffc93c, 0.5 + (i % 2) * 0.34 - (i === 2 ? -0.17 : 0), 1.18 + (i === 2 ? 0.12 : 0), -0.02, GOLD);
  }

  _party() {
    const g = (this.partyDeco = new THREE.Group());
    // Gâteau à étages sur le bureau, ballons derrière
    cone(g, 0.36, 0.36, 0.26, 0xffb3d1, -0.05, 1.25, -0.6);
    cone(g, 0.26, 0.26, 0.24, 0xffffff, -0.05, 1.5, -0.6);
    cone(g, 0.17, 0.17, 0.2, 0xffb3d1, -0.05, 1.72, -0.6);
    for (const a of [0, 2.1, 4.2]) {
      cone(g, 0.02, 0.02, 0.18, 0x4dabf7, -0.05 + Math.cos(a) * 0.09, 1.9, -0.6 + Math.sin(a) * 0.09);
      ball(g, 0.035, 0xffd43b, -0.05 + Math.cos(a) * 0.09, 2.02, -0.6 + Math.sin(a) * 0.09, { emissive: 0xff9500, emissiveIntensity: 1.5 });
    }
    [[-1.0, 3.2, 0xff4d6d], [-0.55, 3.65, 0x4dabf7], [-0.1, 3.15, 0xffd43b], [2.3, 3.3, 0x51cf66], [2.75, 3.7, 0xcc5de8], [3.1, 3.15, 0xff922b]].forEach(([x, y, col]) => {
      ball(g, 0.27, col, x, y, -2.6, { roughness: 0.25 }).scale.y = 1.2;
      box(g, 0.015, 1.3, 0.015, 0xffffff, x, y - 0.95, -2.6);
    });
    this.scene.add(g);
  }

  _sack() {
    const g = (this.sack = new THREE.Group());
    g.position.set(2.35, 0, 0.1);
    const b = ball(g, 0.55, 0x8a4a22, 0, 0.5, 0);
    b.scale.set(0.95, 1.05, 0.9);
    ring(g, 0.3, 0.06, 0xd9a520, 0, 1.0, 0).rotation.x = Math.PI / 2;
    gift(g, 0.26, 0x2b7de9, 0xffffff, -0.15, 0.98, 0.05);
    gift(g, 0.3, 0xd11a2a, 0xffffff, 0.08, 1.05, -0.02);
    gift(g, 0.22, 0x12a66a, 0xd11a2a, 0.24, 0.98, 0.1);
    this.scene.add(g);
  }

  /** Billets qui volent du riche vers le visiteur. */
  throwMoney(target, count = 16) {
    const from = new THREE.Vector3(0.75, 1.75, -0.6);
    const to = target.root.position.clone().add(new THREE.Vector3(0.35, 1.2, 0.2));
    for (let i = 0; i < count; i++) {
      const m = box(this.scene, 0.36, 0.02, 0.18, i % 2 ? 0x2f9e44 : 0x69db7c);
      m.position.copy(from);
      this.flying.push({ m, t: (-i * 0.9) / count, from, to: to.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.5)), spin: 4 + Math.random() * 8 });
    }
  }

  update(dt, time, beat) {
    for (const c of [this.rich, this.santa, ...this.seated]) if (c.root.visible) c.update(dt, beat);
    this.bulbs.forEach((g, k) => g.forEach((m) => (m.emissiveIntensity = Math.floor(time * 1.6) % 2 === k ? 1.3 : 0.25)));
    this.flying = this.flying.filter((f) => {
      f.t += dt;
      const k = Math.min(1, Math.max(0, f.t / 0.75));
      f.m.visible = f.t > 0;
      f.m.position.lerpVectors(f.from, f.to, k);
      f.m.position.y += Math.sin(k * Math.PI) * 0.8;
      f.m.rotation.set(f.t * f.spin, f.t * f.spin * 0.7, 0);
      if (f.t < 0.95) return true;
      this.scene.remove(f.m);
      return false;
    });
    this.weather.update(dt, time);
    if (this.decor === 'disco' && !this.mode && !this.alarm) this.hemi.color.setHSL((time * 0.12) % 1, 0.8, 0.82);
    this.film(dt, time);
  }
}
/** Fusionne le décor fixe par matériau : bien moins d'appels de dessin, important sur téléphone. */
export function mergeByMaterial(group) {
  group.updateMatrixWorld(true);
  const byMat = new Map();
  group.traverse((o) => o.isMesh && byMat.set(o.material, [...(byMat.get(o.material) || []), o]));
  group.clear();
  for (const [material, list] of byMat) {
    const merged = mergeGeometries(list.map((m) => (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld)));
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = list[0].castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
export function add45(parent, color, x, y, z) {
  const m = box(parent, 0.3, 0.3, 0.1, color, x, y, z);
  m.rotation.z = Math.PI / 4;
  return m;
}
