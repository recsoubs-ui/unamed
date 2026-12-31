// Décor de la douane : route qui file vers la ville, cabine, barrière.
import * as THREE from 'three';
import { Character, box, ball, cone, mat, randomLook } from '../character.js';
import { Stage3D, canvasPlane, font, mergeByMaterial, gift } from '../scene.js';
import { ALIEN } from './alien.js';
import { COSTUMES } from './costumes.js';
import { SKIES, Weather, paintSky, repaint } from './themes.js';

const NAVY = 0x1b2a6b;
const YELLOW = 0xffc83d;
export const LANE = -2.75; // voie du demi-tour et des voitures qui quittent la ville
// Plans de caméra : [x, hauteur, distance, hauteur visée, profondeur visée]
const SHOTS = {
  wide: [0.3, 4.3, 14.4, 2.75, 0], // assez bas pour voir la ville et le ciel
  driver: [0.75, 4.6, 11.7, 1.3, 0],
  officer: [0.98, 4.6, 11.8, 1.35, 0],
  sky: [0, 14, 14, 14, -8], // le ballon-prison
};
const FOV = 40;
const CELLS = [[-1.65, 12.4], [1.65, 12.4], [-1.65, 8.3], [1.65, 8.3]]; // cages du ballon-prison
const UFO = [-2.4, 7.6, -13]; // place de la soucoupe dans le ciel

const cube = new THREE.BoxGeometry(1, 1, 1);
const pyramid = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).toNonIndexed();
pyramid.computeVertexNormals(); // toits à faces plates
/** Bloc simple, sans arrondi : pour tout ce qui est plat ou loin. */
function slab(parent, w, h, d, color, x, y, z, opts) {
  const m = new THREE.Mesh(cube, mat(color, opts));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = h > 0.3;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function sign(parent, text, w, h, x, y, z, { size = 0.62, bg = '#1b2a6b', fg = '#ffc83d', line = '#ffc83d' } = {}) {
  return canvasPlane(parent, w, h, x, y, z, (c, W, H) => {
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, W, H); }
    if (line) { c.strokeStyle = line; c.lineWidth = H * 0.05; c.strokeRect(H * 0.09, H * 0.09, W - H * 0.18, H * 0.82); }
    c.fillStyle = fg; c.font = font(H * size); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, W / 2, H * 0.54, W * 0.88);
  });
}

const cop = () => new Character({ skin: '#c68642', shirt: '#1f2f7a', pants: '#14204f', shoes: '#0b0b0b' }, { kind: 'cop' });

export class World extends Stage3D {
  constructor(canvas) {
    super(canvas, SHOTS, FOV, 130);
    this.theme = SKIES.day;
    this.weather = new Weather(this.scene);
    this.scene.background = new THREE.Color(SKIES.day.top);
    this.scene.fog = new THREE.Fog(SKIES.day.haze, 48, 135);
    this.hemi = new THREE.HemisphereLight(0xeaf4ff, 0x9a917f, 1.55);
    const sun = (this.sun = new THREE.DirectionalLight(0xfff3dc, 2.3));
    sun.position.set(-7, 13, 9);
    sun.target.position.set(0, 0, -5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 14, bottom: -12, near: 1, far: 44 });
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.04;
    this.scene.add(this.hemi, sun, sun.target);

    this.deco = new THREE.Group();
    this.scene.add(this.deco);
    this._road();
    this._town();
    this._life();
    this._booth();
    mergeByMaterial(this.deco);
    this._barrier();
    this._bulbs();
    this._wave();
    this._ufo();
    this._party();
    this._balloon();

    this.costume = 'cop';
    this.guard = this._post(cop());
    this.santa = this._post(new Character({ skin: '#f0c49a', shirt: '#d11a2a', pants: '#b01424', shoes: '#141414' }, { scale: 1, kind: 'santa' }));
    this.alien = this._post(new Character(ALIEN));
    // Décorations de Noël, visibles quand le Père Noël tient la cabine
    this.xmas = new THREE.Group();
    gift(this.xmas, 0.5, 0xd11a2a, 0xffd43b, 1.72, 0, 1.55);
    gift(this.xmas, 0.38, 0x2b7de9, 0xffffff, 2.3, 0, 1.75);
    gift(this.xmas, 0.44, 0x12a66a, 0xd11a2a, 2.85, 0, 1.6);
    this.scene.add(this.xmas);
    this.chief = null;
    this.setMode(null);
  }
  get officer() {
    return { santa: this.santa, alien: this.alien }[this.mode] || this.guard;
  }
  /** null | 'santa' | 'alien' | 'disco' | 'open' : change le douanier et la lumière ; « open » laisse la barrière levée. */
  setMode(mode) {
    this.mode = mode;
    for (const c of [this.guard, this.santa, this.alien]) c.root.visible = c === this.officer;
    this.xmas.visible = mode === 'santa';
    this.keepOpen = mode === 'open';
    this.ufo.visible = mode === 'alien';
    this.party.visible = mode === 'disco';
    const base = this.theme;
    const [hemi, sun, sky, haze] = { open: [0xfff0b8, base.power, 0xffffff, base.haze], alien: [0xc4ffd0, 1.7, 0x7fae9a, '#9fc4a0'], disco: [0x8f7bff, 0.5, 0x3a2f7a, '#3f3070'] }[mode] || [base.hemi, base.power, 0xffffff, base.haze];
    this.hemi.color.set(hemi);
    this.sun.color.set(base.sun);
    this.sun.intensity = sun;
    this.sky.material.color.set(sky);
    this.scene.fog.color.set(haze);
    this.scene.background.set(mode === 'alien' ? '#3f7a72' : mode === 'disco' ? '#1b1640' : base.top);
  }
  /** Choix de l'épisode : ciel, lieu, météo, cabine, douanier. */
  dress(ep) {
    if (this.theme !== SKIES[ep.sky]) {
      this.theme = SKIES[ep.sky];
      const { map } = this.sky.material;
      paintSky(map.image.getContext('2d'), map.image.width, map.image.height, this.theme);
      map.needsUpdate = true;
    }
    repaint(ep.ground, ep.booth, this.theme.lit);
    this.weather.set(ep.weather);
    this.clouds.visible = !this.theme.lit;
    if (this.costume !== ep.officer) {
      this.costume = ep.officer;
      this.scene.remove(this.guard.root);
      this.guard = this._post(ep.officer === 'cop' ? cop() : new Character(COSTUMES[ep.officer]));
    }
    this.setMode(this.mode);
  }
  /** Place un personnage derrière le comptoir. */
  _post(c) {
    c.root.position.set(2.48, 0.42, -0.15);
    c.yaw = c.root.rotation.y = -0.75;
    this.scene.add(c.root);
    return c;
  }

  _road() {
    const s = this.deco;
    slab(s, 160, 0.1, 150, 0x62cc4c, 0, -0.16, -50);
    slab(s, 5.9, 0.1, 110, 0x343845, -1.4, -0.05, -40);
    for (const [x, w] of [[2.9, 2.5], [-6.1, 3.3]]) slab(s, w, 0.2, 110, 0xc9c3b6, x, 0, -40); // trottoirs
    for (const x of [1.6, -4.4]) slab(s, 0.18, 0.24, 110, 0x9d978b, x, 0, -40);
    for (const x of [1.32, -4.12]) slab(s, 0.13, 0.02, 110, 0xf4f4f4, x, 0.01, -40);
    for (let i = 0; i < 24; i++) slab(s, 0.13, 0.02, 1.7, 0xf4f4f4, -1.38, 0.01, 8 - i * 3.6);
    slab(s, 2.6, 0.02, 0.28, 0xf4f4f4, 0, 0.012, 2.35); // ligne d'arrêt
    sign(s, 'DOUANE', 2.2, 0.8, 0, 0.03, 1.2, { bg: null, line: null, fg: '#f4f4f4', size: 0.9 }).rotation.x = -Math.PI / 2;
    // Ralentisseur jaune et noir
    for (let i = 0; i < 10; i++) slab(s, 0.545, 0.09, 0.34, i % 2 ? 0x1b1c20 : YELLOW, -3.86 + i * 0.545, 0.03, -7.2);
    // Rue qui croise au loin
    slab(s, 90, 0.1, 5, 0x343845, 0, -0.045, -31);
    for (let i = 0; i < 9; i++) slab(s, 0.4, 0.02, 1.7, 0xf4f4f4, -4 + i * 0.62, 0.015, -27.4);
  }

  _town() {
    const s = this.deco;
    // Ciel dégradé et silhouette de la ville au bout de la route
    const sky = canvasPlane(this.scene, 150, 60, 0, 18, -86, (c, w, h) => paintSky(c, w, h, SKIES.day), 8);
    sky.material = new THREE.MeshBasicMaterial({ map: sky.material.map, fog: false });
    sky.receiveShadow = false;
    this.sky = sky;
    // Immeubles colorés
    const ROOFS = [0xd1483f, 0x2f7fc1, 0xe0892b, 0x2f9d7c, 0x8a5bd0];
    const PAINT = [0xff9f80, 0xffd36b, 0x8fd3f4, 0xc3a6ff, 0xff8fab, 0x9be7c4, 0xf4e3c1];
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1;
      const row = Math.floor(i / 2);
      const z = -17 - row * 6.4 - (row > 1 ? 5 : 0);
      const h = 4.5 + ((i * 37) % 6);
      const x = side > 0 ? 7.6 : -11.2;
      slab(s, 5, h, 5.2, PAINT[i % 7], x, h / 2, z);
      slab(s, 5.3, 0.3, 5.5, 0xf8f4ea, x, h, z);
      const roof = new THREE.Mesh(pyramid, mat(ROOFS[i % 5]));
      roof.scale.set(5.6, 1.5 + (i % 3) * 0.6, 5.8);
      roof.position.set(x, h + 0.15 + roof.scale.y / 2, z);
      s.add(roof);
      for (let f = 0; f < Math.floor(h / 1.7); f++) for (let k = 0; k < 3; k++) {
        const y = 1.5 + f * 1.6;
        slab(s, 1.05, 1, 0.05, 0xffffff, x - 1.5 + k * 1.5, y, z + 2.6).castShadow = false;
        slab(s, 0.05, 1, 1.05, 0xffffff, x - side * 2.5, y, z - 1.5 + k * 1.5).castShadow = false;
        slab(s, 0.85, 0.8, 0.06, 0x3f6fa8, x - 1.5 + k * 1.5, y, z + 2.62).castShadow = false;
        slab(s, 0.06, 0.8, 0.85, 0x3f6fa8, x - side * 2.52, y, z - 1.5 + k * 1.5).castShadow = false;
      }
      // Un rez-de-chaussée sur deux a un store rayé, les autres un balcon fleuri
      if (row % 2) for (let k = 0; k < 6; k++) slab(s, 0.75, 0.08, 0.5, k % 2 ? 0xffffff : ROOFS[(i + 2) % 5], x - side * 2.85, 2.35, z - 1.25 + k * 0.5).rotation.z = side * 0.35;
      else {
        slab(s, 0.7, 0.1, 3.6, 0xffffff, x - side * 2.85, 2.55, z);
        for (let k = 0; k < 9; k++) slab(s, 0.05, 0.55, 0.05, 0xffffff, x - side * 3.15, 2.85, z - 1.7 + k * 0.425).castShadow = false;
        slab(s, 0.08, 0.06, 3.6, 0xffffff, x - side * 3.15, 3.13, z).castShadow = false;
        for (let k = 0; k < 4; k++) ball(s, 0.17, [0xff5d8f, 0xffd43b][k % 2], x - side * 3.12, 2.72, z - 1.3 + k * 0.85);
      }
      slab(s, 0.1, 1.5, 1.1, 0x7a4a24, x - side * 2.52, 0.75, z + 1.9);
    }
    const tree = (x, z, k) => {
      cone(s, 0.14, 0.18, 1.5, 0x7a4a24, x, 0.75, z);
      ball(s, 0.95 * k, 0x3fa34d, x, 1.9 + 0.4 * k, z);
      ball(s, 0.68 * k, 0x57bf5f, x + 0.3, 2.45 + 0.55 * k, z + 0.25);
      ball(s, 0.6 * k, 0x57bf5f, x - 0.45, 2.05 + 0.3 * k, z + 0.4);
    };
    for (let i = 0; i < 9; i++) {
      tree(-6.6, -9.5 - i * 6.3, 0.9 + (i % 3) * 0.12);
      tree(4.7, -11.5 - i * 6.3, 0.85 + ((i + 1) % 3) * 0.14);
    }
    for (const z of [-9, -16, -38, -52]) for (const [x, k] of [[-4.95, 1], [2.05, -1]]) {
      cone(s, 0.055, 0.075, 5, 0x1d1f26, x, 2.5, z);
      slab(s, 0.9, 0.09, 0.09, 0x1d1f26, x + k * 0.4, 5, z);
      slab(s, 0.45, 0.12, 0.22, 0xfff2b8, x + k * 0.75, 4.93, z);
    }
    // Pelouses le long des trottoirs
    for (const [x, w] of [[-7.05, 1.5], [4.05, 0.9]]) for (const [z, d] of [[-17.5, 17], [-58, 44]]) slab(s, w, 0.06, d, 0x62cc4c, x, 0.13, z).castShadow = false;
    // Haies devant les maisons et collines derrière la ville
    for (let i = 0; i < 9; i++) for (const x of [-8.05, 4.5]) slab(s, 0.55, 0.75, 3.6, 0x3fa34d, x, 0.4, -14.6 - i * 6.3);
    for (const [x, z, k] of [[-30, -74, 15], [-13, -80, 11], [15, -80, 12], [33, -74, 16]]) ball(s, k, 0x62cc4c, x, 0, z).scale.set(1.5, 0.62, 0.6);
    // Stand de burgers
    const bx = -5.75;
    slab(s, 1.9, 2.2, 2.4, 0xffc83d, bx, 1.1, -13);
    slab(s, 1.94, 0.6, 2.44, 0xd1362f, bx, 0.35, -13);
    for (let i = 0; i < 6; i++) slab(s, 0.36, 0.1, 1.1, i % 2 ? 0xffffff : 0xe03131, bx - 0.9 + i * 0.36, 2.35, -11.6).rotation.x = 0.4;
    sign(s, 'BURGERS', 2, 0.7, bx, 2.95, -11.75, { bg: '#d1362f', fg: '#fff', line: '#fff' });
  }

  /** Nuages en volume et passants sur les trottoirs : la ville vit derrière la file. */
  _life() {
    this.clouds = new THREE.Group();
    const white = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xbfd4ea, emissiveIntensity: 0.55, fog: false });
    for (const [x, y, z, k] of [[-13, 13, -62, 1.5], [-3, 17.5, -68, 1.9], [9, 14, -64, 1.6], [20, 18, -70, 2]]) {
      const c = new THREE.Group();
      for (const [dx, dy, r] of [[-1.7, 0, 0.9], [-0.6, 0.4, 1.25], [0.7, 0.3, 1.1], [1.7, 0, 0.8]]) ball(c, r, white, dx, dy, 0).scale.y = 0.62;
      c.position.set(x, y, z);
      c.scale.setScalar(k);
      this.clouds.add(c);
    }
    this.clouds.traverse((m) => (m.castShadow = m.receiveShadow = false));
    this.scene.add(this.clouds);
    // [x du trottoir, départ, arrivée, vitesse]
    this.walkers = [[-5.6, -5, -38, 1.5], [-6, -30, -4, 1.3], [-5.8, -18, -44, 1.7], [2.7, -8, -40, 1.4], [3.2, -36, -7, 1.6]].map(([x, from, to, speed], i) => {
      const who = new Character(randomLook(), { scale: 0.82 });
      who.root.position.set(x, 0.1, from + (to - from) * i * 0.15);
      this.scene.add(who.root);
      return { who, x, from, to, speed };
    });
  }

  _booth() {
    const s = this.deco;
    // Estrade, comptoir, parois
    slab(s, 3.4, 0.36, 3.2, 0x8d98a8, 3.45, 0.24, -0.4);
    slab(s, 3.4, 1.12, 0.16, 0x223a94, 3.45, 0.72, 1.12);
    slab(s, 3.45, 0.12, 0.42, 0xf3ede0, 3.45, 1.32, 1.05);
    slab(s, 0.16, 1.12, 3.2, 0x223a94, 1.83, 0.72, -0.4);
    slab(s, 0.5, 0.12, 3.3, 0xf3ede0, 1.86, 1.32, -0.4);
    slab(s, 3.4, 3.2, 0.12, 0x8fb0b0, 3.45, 1.9, -2.0);
    slab(s, 0.12, 3.2, 3.2, 0x7e9f9f, 5.1, 1.9, -0.4);
    for (const z of [1.12, -1.95]) slab(s, 0.2, 3.4, 0.2, NAVY, 1.84, 1.9, z);
    sign(s, '★ DOUANE ★', 2.6, 0.62, 3.1, 0.82, 1.21, { bg: null, line: null });
    // Toit et enseignes
    slab(s, 4.4, 0.22, 4.1, YELLOW, 3.55, 3.5, -0.4);
    slab(s, 4.2, 0.95, 3.9, NAVY, 3.55, 4.08, -0.4);
    sign(s, 'DOUANE', 3.3, 0.85, 3.2, 4.08, 1.57, { size: 0.72, bg: null });
    sign(s, 'STOP', 2.6, 0.85, 1.43, 4.08, -0.2, { size: 0.7, bg: null }).rotation.y = -Math.PI / 2;
    // Sur le comptoir : tampon encreur, papiers, gyrophare
    slab(s, 0.34, 0.08, 0.3, 0xd11a2a, 1.9, 1.42, 0.35);
    cone(s, 0.05, 0.05, 0.2, 0x6b3a1c, 1.9, 1.56, 0.35);
    ball(s, 0.08, 0x6b3a1c, 1.9, 1.68, 0.35);
    for (let i = 0; i < 3; i++) slab(s, 0.3, 0.02, 0.4, 0xffffff, 1.9 + i * 0.02, 1.39 + i * 0.02, -0.55).rotation.y = i * 0.2;
    // Plots et valises devant la cabine
    for (const x of [1.95, 4.4]) {
      cone(s, 0.05, 0.2, 0.55, 0xff7a1a, x, 0.4, 2.2);
      cone(s, 0.11, 0.14, 0.12, 0xffffff, x, 0.42, 2.2);
      slab(s, 0.5, 0.06, 0.5, 0xff7a1a, x, 0.13, 2.2);
    }
    this.nameplate = null;
  }
  /** Super Chat « chef » : son pseudo s'affiche sur la cabine. */
  setChief(name) {
    if (this.nameplate) {
      this.scene.remove(this.nameplate);
      this.nameplate.material.map.dispose();
      this.nameplate.material.dispose();
    }
    this.nameplate = sign(this.scene, `CHEF ${name}`, 2.7, 0.5, 3.05, 0.82, 1.23, { bg: '#ffc83d', fg: '#1b2a6b', line: '#1b2a6b', size: 0.55 });
  }

  _barrier() {
    const z = 3.0;
    const post = new THREE.Group();
    for (let i = 0; i < 4; i++) box(post, 0.52, 0.24, 0.52, i % 2 ? YELLOW : 0x1b1c20, 1.78, 0.22 + i * 0.22, z);
    box(post, 0.78, 0.58, 0.72, 0xf0ead9, 1.78, 1.2, z);
    mergeByMaterial(post);
    this.scene.add(post);
    this.lamp = mat(0xff3b3b, { emissive: 0xff2020, emissiveIntensity: 1, name: 'barrier' });
    ball(this.scene, 0.13, this.lamp, 1.78, 1.6, z);
    this.arm = new THREE.Group();
    for (let i = 0; i < 5; i++) box(this.arm, 0.62, 0.22, 0.13, i % 2 ? 0xffffff : 0xe02a2a, -0.3 - i * 0.6, 0, 0);
    mergeByMaterial(this.arm); // fusionné à l'origine, placé ensuite
    this.arm.position.set(1.5, 1.25, z + 0.44);
    this.scene.add(this.arm);
    this.open = false;
    this.lift = 0;
  }

  _bulbs() {
    const COL = [0xff6b6b, 0x4dabf7, 0xffe066, 0x69db7c, 0xf783ec];
    this.bulbs = [0, 1].map((k) => COL.map((c) => mat(c, { emissive: c, emissiveIntensity: 0.8, name: `d${k}` })));
    const g = new THREE.Group();
    const string = (from, to, sag, n, r) => {
      for (let i = 0; i <= n; i++) {
        const p = new THREE.Vector3().lerpVectors(from, to, i / n);
        p.y -= Math.sin((i / n) * Math.PI) * sag;
        ball(g, r, this.bulbs[i % 2][i % 5], p.x, p.y, p.z).castShadow = false;
      }
    };
    string(new THREE.Vector3(-4.95, 5, -9), new THREE.Vector3(1.45, 3.75, 1.4), 0.75, 13, 0.1);
    string(new THREE.Vector3(-4.95, 5, -16), new THREE.Vector3(2.05, 5, -16), 0.8, 12, 0.12);
    mergeByMaterial(g);
    this.scene.add(g);
  }

  /** Vague du tsunami : rouleau bleu, crête d'écume. */
  _wave() {
    const g = (this.wave = new THREE.Group());
    const sea = { transparent: true, opacity: 0.88, roughness: 0.2 };
    for (let i = 0; i < 15; i++) {
      const x = -9.8 + i * 1.4;
      const h = 3.4 + Math.sin(i * 1.7) * 0.5;
      cone(g, 0.5, 1.1, h, i % 2 ? 0x1c7ed6 : 0x339af0, x, h / 2, 0, sea);
      ball(g, 0.75, 0x74c0fc, x, h, 0.35, sea);
      for (let k = 0; k < 2; k++) ball(g, 0.42, 0xffffff, x + (k - 0.5) * 0.7, h + 0.45, 0.6 + k * 0.2);
    }
    slab(g, 21, 0.9, 9, 0x228be6, 0, 0.45, -4.6, sea);
    mergeByMaterial(g);
    g.traverse((m) => (m.castShadow = false));
    g.visible = false;
    this.scene.add(g);
  }

  /** Soucoupe volante : visible dans le ciel pendant l'invasion, elle descend chercher les refusés. */
  _ufo() {
    const g = (this.ufo = new THREE.Group());
    const hull = ball(g, 1.6, 0x9aa6b8, 0, 0, 0, { metalness: 0.4, roughness: 0.35 });
    hull.scale.y = 0.26;
    ball(g, 0.75, 0x8ff7ff, 0, 0.3, 0, { transparent: true, opacity: 0.6, roughness: 0.05 });
    ball(g, 0.3, 0x7ddb4f, 0, 0.45, 0);
    for (let i = 0; i < 10; i++) ball(g, 0.13, [0xff4fd8, 0xffe066, 0x63ff8f][i % 3], Math.cos(i * 0.628) * 1.42, -0.05, Math.sin(i * 0.628) * 1.42, { emissive: [0xff2fc8, 0xffc93c, 0x30d060][i % 3], emissiveIntensity: 1 });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 2, 7, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x8dff9a, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }));
    this.beam.position.y = -3.6;
    this.beam.visible = false;
    g.add(this.beam);
    g.position.set(...UFO);
    this.scene.add(g);
  }
  /** Ballon-prison : les quatre derniers prisonniers, chacun dans sa cage avec son pseudo. Visible seulement quand la caméra monte. */
  _balloon() {
    const g = (this.balloon = new THREE.Group());
    const fixed = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      const part = new THREE.Mesh(new THREE.SphereGeometry(3, 4, 16, (i / 12) * Math.PI * 2, Math.PI / 6), mat(i % 2 ? YELLOW : 0xe03131));
      part.position.y = 18.9;
      fixed.add(part);
    }
    box(fixed, 5.4, 0.22, 1.7, 0x7a4a24, 0, 15.5, 0);
    for (const x of [-1.2, 1.2]) cone(fixed, 0.04, 0.04, 1.4, 0x343a40, x, 16.1, 0);
    for (const [x, y] of CELLS) {
      cone(fixed, 0.04, 0.04, 15.5 - y - 2.7, 0x343a40, x, (15.5 + y + 2.7) / 2, 0);
      for (const dy of [0, 2.7]) box(fixed, 2.3, 0.16, 1.6, 0x343a40, x, y + dy, 0);
      for (let i = 0; i < 6; i++) for (const z of [-0.72, 0.72]) cone(fixed, 0.04, 0.04, 2.6, 0xced4da, x - 1.05 + i * 0.42, y + 1.35, z);
    }
    mergeByMaterial(fixed);
    g.add(fixed);
    sign(g, 'BALLON-PRISON', 5.2, 0.95, 0, 15.6, 0.95, { size: 0.66 });
    g.position.z = -8;
    g.visible = false;
    this.scene.add(g);
    this.cells = [];
    this.jailed = 0;
  }
  /** Enferme un conducteur ; à partir du cinquième, il prend la place du plus ancien. */
  lockUp(name, look) {
    const at = this.jailed++ % CELLS.length;
    const old = this.cells[at];
    if (old) {
      this.balloon.remove(old.who.root, old.plate);
      old.plate.material.map.dispose();
      old.plate.material.dispose();
    }
    const [x, y] = CELLS[at];
    const who = new Character(look, { scale: 0.92 });
    who.root.position.set(x, y + 0.1, 0);
    who.pose = 'beg';
    this.balloon.add(who.root);
    this.cells[at] = { who, plate: sign(this.balloon, name, 2.9, 0.62, x, y - 0.25, 0.95, { bg: '#ffc83d', fg: '#1b2a6b', line: '#1b2a6b', size: 0.6 }) };
  }
  /** Faisceaux de couleur de la soirée disco. */
  _party() {
    const g = (this.party = new THREE.Group());
    this.beams = [0xff4fa8, 0x4dabf7, 0xffe066, 0x69db7c].map((color, i) => {
      const pivot = new THREE.Group();
      pivot.position.set(-4.4 + i * 2, 8.5, -3);
      const b = new THREE.Mesh(new THREE.ConeGeometry(1.5, 10, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
      b.position.y = -5;
      pivot.add(b);
      g.add(pivot);
      return pivot;
    });
    this.scene.add(g);
  }

  update(dt, time, beat) {
    const o = this.officer;
    o.update(dt, beat);
    this.weather.update(dt, time);
    for (const c of this.clouds.children) if ((c.position.x += dt * 0.22) > 30) c.position.x = -30;
    for (const w of this.walkers) {
      if (!w.who.walking) {
        w.who.walkTo([[w.x, w.to]], w.speed);
        [w.from, w.to] = [w.to, w.from]; // arrivé au bout, il fait demi-tour
      }
      w.who.update(dt);
    }
    if (this.ufo.visible) {
      this.ufo.rotation.y += dt * 1.6;
      if (!this.beam.visible && !this.busyUfo) this.ufo.position.set(UFO[0] + Math.sin(time * 0.7) * 1.6, UFO[1] + Math.sin(time * 1.9) * 0.3, UFO[2]);
    }
    if (this.balloon.visible) for (const c of this.cells) c.who.update(dt);
    if (this.mode === 'disco') {
      this.beams.forEach((p, i) => p.rotation.set(Math.sin(time * 1.7 + i) * 0.35, 0, Math.sin(time * 2.3 + i * 1.9) * 0.5));
      if (!this.alarm) this.hemi.color.setHSL((time * 0.35) % 1, 0.85, 0.7);
    }
    this.bulbs.forEach((g, k) => g.forEach((m) => (m.emissiveIntensity = Math.floor(time * 1.6) % 2 === k ? 1.3 : 0.25)));
    const up = this.open || this.keepOpen;
    this.lift += ((up ? 1.35 : 0) - this.lift) * Math.min(1, dt * 5);
    this.arm.rotation.z = -this.lift;
    this.lamp.emissive.set(up ? 0x20e050 : 0xff2020);
    this.lamp.color.set(up ? 0x40ff70 : 0xff3b3b);
    if (this.wave.visible) this.wave.position.y = Math.sin(time * 6) * 0.15;
    this.film(dt, time);
  }
}
