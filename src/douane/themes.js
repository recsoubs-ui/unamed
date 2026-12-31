// Couleurs du décor selon les choix de l'épisode, et météo.
import * as THREE from 'three';
import { mat } from '../character.js';

/** top, mid, haze : dégradé du ciel ; town : silhouette au loin ; lit : fenêtres et lampadaires allumés. */
export const SKIES = {
  day: { top: '#1f86f2', mid: '#7cc4ff', haze: '#d9f1ff', town: ['#b7d9f5', '#a3cbed'], cloud: '#ffffffee', hemi: 0xeaf4ff, sun: 0xfff3dc, power: 2.3 },
  sunset: { top: '#5a3f94', mid: '#f2766b', haze: '#ffb35c', town: ['#a8577a', '#94486f'], cloud: '#ffd0a8b0', hemi: 0xffd9c2, sun: 0xffa45c, power: 2.2, orb: '#fff0b0' },
  night: { top: '#0b1236', mid: '#1d2b66', haze: '#34437f', town: ['#1a2350', '#212c60'], cloud: '#6f7fc040', hemi: 0x93a4ec, sun: 0xaebcff, power: 1.15, orb: '#f4f1dc', stars: true, lit: true },
  storm: { top: '#39434f', mid: '#5f6b78', haze: '#8b949c', town: ['#5f6871', '#6a737c'], cloud: '#2f3842c0', hemi: 0xc3d0dc, sun: 0xcdd8e4, power: 1.2, lit: true },
  pink: { top: '#ff8fcf', mid: '#ffc2e6', haze: '#fff0dc', town: ['#f3b3d6', '#e6a0cc'], cloud: '#ffffffe0', hemi: 0xffe6f5, sun: 0xffe3ee, power: 2.2 },
  red: { top: '#2c0a14', mid: '#8f1d1d', haze: '#e2562a', town: ['#4a1218', '#3a0e14'], cloud: '#1c080ca0', hemi: 0xffb3a0, sun: 0xff8a5c, power: 1.9, lit: true },
};
export function paintSky(c, w, h, s) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, s.top); g.addColorStop(0.5, s.mid); g.addColorStop(0.72, s.haze); g.addColorStop(1, s.haze);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fffbe8';
  if (s.stars) for (let i = 0; i < 260; i++) c.fillRect((i * 0.6180339 % 1) * w, (i * 0.7548776 % 1) * h * 0.62, 1.5 + (i % 3), 1.5 + (i % 3));
  if (s.orb) { c.fillStyle = s.orb; c.beginPath(); c.arc(w * 0.44, h * (s.stars ? 0.36 : 0.52), 17, 0, 7); c.fill(); }
  c.fillStyle = s.cloud;
  for (const [x, y, r] of [[0.36, 0.3, 26], [0.39, 0.28, 34], [0.42, 0.31, 24], [0.6, 0.18, 30], [0.63, 0.2, 24], [0.57, 0.2, 20]]) { c.beginPath(); c.ellipse(x * w, y * h, r * 1.5, r * 0.6, 0, 0, 7); c.fill(); }
  for (let i = 0; i < 60; i++) {
    const H = 20 + ((i * 53) % 47) + (Math.abs(i - 30) < 6 ? 26 : 0);
    c.fillStyle = s.town[i % 2];
    c.fillRect((i / 60) * w, h * 0.8 - H, w / 60 + 1, h);
  }
}

// Les matières du décor sont partagées par couleur : les retrouver suffit pour les repeindre
const CITY = { grass: 0x62cc4c, leaf: 0x3fa34d, leaf2: 0x57bf5f, walk: 0xc9c3b6, road: 0x343845 };
const GROUNDS = {
  city: { grass: 0x69d048, leaf: 0x2fb148, leaf2: 0x5fd05c, walk: 0xe3dccb, road: 0x565d78 },
  desert: { grass: 0xe3b768, leaf: 0x6f9440, leaf2: 0x8fae52, walk: 0xd9b98a, road: 0x5c5048 },
  snow: { grass: 0xf1f6fb, leaf: 0xd3e6f1, leaf2: 0xffffff, walk: 0xdfe7ee, road: 0x4a5262 },
  autumn: { grass: 0xc9a24a, leaf: 0xd9622b, leaf2: 0xf09a2e },
  candy: { grass: 0xffb3d9, leaf: 0xff6fbf, leaf2: 0xb58cff, walk: 0xfff0fa, road: 0x7b5a8c },
  moon: { grass: 0x9a9fac, leaf: 0x6f7585, leaf2: 0x868c9c, walk: 0xb9bdc8, road: 0x2a2d38 },
};
/** [murs, toit et bandeaux] de la cabine. */
export const BOOTHS = { blue: [0x223a94, 0x1b2a6b], red: [0xb02a30, 0x7d1a20], green: [0x1f7a45, 0x14532d], purple: [0x6a2fa8, 0x43206f], pink: [0xd6498f, 0x96265e], orange: [0xc9601a, 0x7d380c], black: [0x33363f, 0x17181d] };
export const CARS = { mix: null, gold: [0xffc93c, 0xf2b01e], red: [0xe03131, 0xff5a5f], pink: [0xff7ac6, 0xf0509f], blue: [0x3d8bfd, 0x24c6c8], white: [0xf8f9fa, 0xe6e9ee], black: [0x2b2d35, 0x3d404a] };

export function repaint(ground, booth, lit) {
  const colors = { ...CITY, ...GROUNDS[ground] };
  for (const k in CITY) mat(CITY[k]).color.set(colors[k]);
  BOOTHS.blue.forEach((c, i) => mat(c).color.set(BOOTHS[booth][i]));
  // La nuit : fenêtres et lampadaires allumés
  mat(0x3f6fa8).color.set(lit ? 0xffd27a : 0x3f6fa8);
  for (const c of [0x3f6fa8, 0xfff2b8]) mat(c).emissive.set(lit ? 0xb8842c : 0x000000);
}

// n : combien ; fall : chute (négatif : monte) ; sway : balancement
const KINDS = {
  rain: { n: 420, colors: [0xbcd9f2], fall: 17, sway: 0, size: 0, opacity: 0.55 },
  snow: { n: 420, colors: [0xffffff], fall: 1.5, sway: 0.7, size: 0.15, opacity: 0.95 },
  petals: { n: 170, colors: [0xffa9cf, 0xff7fb4, 0xffd3e6], fall: 1.1, sway: 1.1, size: 0.2, opacity: 0.95 },
  embers: { n: 190, colors: [0xff8a2a, 0xffc93c, 0xff4d2a], fall: -1.7, sway: 0.6, size: 0.13, opacity: 0.95 },
  stars: { n: 170, colors: [0xffe98a, 0xffffff, 0x9fd8ff], fall: 0.35, sway: 0.3, size: 0.14, opacity: 0.95, blink: true },
};
const TOP = 11;
/** Pluie, neige… : des points (ou des traits) qui tournent en boucle autour de la cabine. */
export class Weather {
  constructor(scene) { this.scene = scene; this.kind = null; }
  set(kind) {
    if (this.kind === kind) return;
    this.kind = kind;
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
    const k = (this.k = KINDS[kind]);
    if (!k) return;
    const each = kind === 'rain' ? 2 : 1;
    const color = new THREE.Color();
    this.seeds = Array.from({ length: k.n }, () => ({ x: Math.random() * 15 - 7.5, y: Math.random() * TOP, z: Math.random() * 22 - 16, p: Math.random() * 6.3 }));
    const colors = this.seeds.flatMap((_, i) => Array(each).fill(color.set(k.colors[i % k.colors.length]).toArray()).flat());
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(k.n * each * 3), 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const look = { vertexColors: true, transparent: true, opacity: k.opacity, depthWrite: false };
    this.mesh = kind === 'rain' ? new THREE.LineSegments(geo, new THREE.LineBasicMaterial(look)) : new THREE.Points(geo, new THREE.PointsMaterial({ ...look, size: k.size, map: dot() }));
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }
  update(dt, time) {
    if (!this.mesh) return;
    const { k, mesh } = this;
    const pos = mesh.geometry.attributes.position;
    this.seeds.forEach((s, i) => {
      s.y = (((s.y - k.fall * dt) % TOP) + TOP) % TOP;
      const x = s.x + Math.sin(time * 0.9 + s.p) * k.sway;
      if (k.size) pos.setXYZ(i, x, s.y, s.z);
      else {
        pos.setXYZ(i * 2, x, s.y, s.z);
        pos.setXYZ(i * 2 + 1, x + 0.06, s.y + 0.5, s.z);
      }
    });
    if (k.blink) mesh.material.opacity = 0.65 + Math.sin(time * 2.4) * 0.3;
    pos.needsUpdate = true;
  }
}
let round = null;
function dot() {
  if (round) return round;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 32;
  const c = cv.getContext('2d');
  c.fillStyle = '#fff';
  c.beginPath(); c.arc(16, 16, 14, 0, 7); c.fill();
  return (round = new THREE.CanvasTexture(cv));
}
