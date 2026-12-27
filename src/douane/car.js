// Voitures décapotables : carrosserie, conducteur, conduite, et les effets de départ.
import * as THREE from 'three';
import { Character, box, ball, cone, ring, ICE, GLASS } from '../character.js';
import { canvasPlane, font, mergeByMaterial } from '../scene.js';
import { guestLook } from './heroes.js';

const COLORS = [0x3ec46d, 0xff8a3d, 0xa35bff, 0x3d8bfd, 0xff5a5f, 0xffb400, 0xff7ac6, 0x24c6c8, 0xf4f1e8];
const DARK = 0x23252b;
export const LENGTH = 3.6; // d'un pare-chocs à l'autre

/** Chaque modèle est construit et fusionné une seule fois, puis copié. */
const models = new Map();
function body(color, police) {
  const key = `${color}|${police}`;
  if (!models.has(key)) {
    const g = new THREE.Group();
    const hood = police ? 0x1f3fae : color;
    box(g, 1.9, 0.42, 3.5, color, 0, 0.55, 0);
    box(g, 1.8, 0.24, 1.15, hood, 0, 0.86, 1.12).rotation.x = 0.07;
    box(g, 1.8, 0.24, 0.7, hood, 0, 0.88, -1.35);
    for (const s of [-1, 1]) {
      box(g, 0.13, 0.32, 1.75, color, s * 0.87, 0.88, -0.2);
      // Phares, feux arrière, rétroviseurs
      box(g, 0.42, 0.19, 0.08, 0xfff6c9, s * 0.62, 0.66, 1.75, { emissive: 0xffe9a0, emissiveIntensity: 0.6 });
      box(g, 0.36, 0.16, 0.08, 0xd11a2a, s * 0.65, 0.66, -1.75);
      box(g, 0.2, 0.14, 0.08, DARK, s * 1.03, 1.12, 0.5);
      box(g, 0.68, 0.62, 0.2, 0x4a2c1d, s * 0.42, 1.0, -0.85).rotation.x = -0.12;
      // Montants du pare-brise
      box(g, 0.07, 0.62, 0.07, DARK, s * 0.84, 1.28, 0.5).rotation.x = -0.22;
    }
    box(g, 1.62, 0.12, 1.1, 0x4a2c1d, 0, 0.8, -0.3);
    box(g, 1.75, 0.07, 0.07, DARK, 0, 1.57, 0.43);
    box(g, 0.6, 0.17, 0.06, 0x17181c, 0, 0.66, 1.76);
    for (const z of [1.78, -1.78]) box(g, 1.94, 0.17, 0.16, 0x9aa1ab, 0, 0.4, z);
    ring(g, 0.2, 0.035, DARK, 0.42, 1.17, 0.3).rotation.x = -0.35;
    if (police) {
      box(g, 0.45, 0.16, 0.2, 0xff2d3d, -0.3, 1.68, 0.42, { emissive: 0xff1020, emissiveIntensity: 1.2 });
      box(g, 0.45, 0.16, 0.2, 0x2d6bff, 0.3, 1.68, 0.42, { emissive: 0x1050ff, emissiveIntensity: 1.2 });
    }
    mergeByMaterial(g);
    models.set(key, g);
  }
  return models.get(key).clone();
}
const plates = [];
function plate() {
  if (plates.length < 10) {
    const l = () => 'ABCDEFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 22)];
    const text = `${l()}${l()}-${100 + Math.floor(Math.random() * 899)}-${l()}${l()}`;
    plates.push(canvasPlane(new THREE.Group(), 0.82, 0.2, 0, 0.42, 1.875, (c, w, h) => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#1c4fc4'; c.fillRect(0, 0, w * 0.09, h); c.fillRect(w * 0.91, 0, w * 0.09, h);
      c.fillStyle = '#16181d'; c.font = font(h * 0.72); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(text, w / 2, h * 0.55, w * 0.78);
    }, 256));
  }
  return plates[Math.floor(Math.random() * plates.length)].clone();
}

/** Points d'une courbe douce passant par [x, z]. */
export const curve = (points) => new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal').getPoints(points.length * 8).map((v) => [v.x, v.z]);

let lastColor = -1;
export class Car {
  constructor({ look = guestLook(), kind = 'guest', color = null } = {}) {
    if (color === null) color = COLORS[(lastColor = (lastColor + 1 + Math.floor(Math.random() * (COLORS.length - 1))) % COLORS.length)];
    this.root = new THREE.Group();
    this.rig = new THREE.Group();
    this.root.add(this.rig);
    this.rig.add(body(color, kind === 'cop'), plate());
    this.wheels = [];
    for (const [x, z] of [[-0.88, 1.1], [0.88, 1.1], [-0.88, -1.15], [0.88, -1.15]]) {
      const w = new THREE.Group();
      w.position.set(x, 0.36, z);
      cone(w, 0.36, 0.36, 0.26, 0x1b1c20).rotation.z = Math.PI / 2;
      cone(w, 0.17, 0.17, 0.28, 0xd5d9de).rotation.z = Math.PI / 2;
      box(w, 0.29, 0.09, 0.3, 0x9aa1ab); // la jante fait voir que la roue tourne
      this.rig.add(w);
      this.wheels.push(w);
    }
    this.driver = new Character({ ...look, bag: null }, { kind });
    this.driver.pose = 'drive';
    this.driver.legL.visible = this.driver.legR.visible = false;
    this.driver.root.position.set(0.42, 0.06, -0.38);
    this.rig.add(this.driver.root);
    this.path = [];
    this.v = 0;
    this.size = 1;
    this.squash = 1; // écrasée par le tampon : 0,15
    this.alt = 0;
    this.pitch = 0;
    this.spin = 0; // tours de toupie par seconde
    this.turn = 0;
    this.rock = 0;
    this.t = Math.random() * 9;
  }
  /** Suit les points [x, z] en freinant avant le dernier (sauf stop = false) ; résout la promesse à l'arrivée. */
  drive(points, { speed = 11, accel = 9, stop = true } = {}) {
    this.path = points.map(([x, z]) => new THREE.Vector3(x, 0, z));
    Object.assign(this, { max: speed, accel, stop });
    this._arrived?.();
    return new Promise((r) => (this._arrived = r));
  }
  _move(dt) {
    if (!this.path.length) return;
    const pos = this.root.position;
    let left = pos.distanceTo(this.path[0]);
    for (let i = 1; i < this.path.length; i++) left += this.path[i].distanceTo(this.path[i - 1]);
    const want = this.stop ? Math.min(this.max, Math.sqrt(2 * this.accel * left) + 0.15) : this.max;
    this.v = this.v < want ? Math.min(want, this.v + this.accel * dt) : want;
    let step = Math.min(this.v * dt, left);
    this.wheels.forEach((w) => (w.rotation.x += step / 0.36));
    while (this.path.length && step >= 0) {
      const to = this.path[0].clone().sub(pos);
      const d = to.length();
      if (d > 1e-4) this.heading = Math.atan2(to.x, to.z);
      if (d > step + 1e-4) {
        pos.addScaledVector(to, step / d);
        break;
      }
      pos.copy(this.path.shift());
      step -= d;
    }
    const diff = Math.atan2(Math.sin(this.heading - this.root.rotation.y), Math.cos(this.heading - this.root.rotation.y));
    this.root.rotation.y += diff * Math.min(1, dt * 9);
    if (this.path.length) return;
    if (this.stop) this.v = 0;
    const done = this._arrived;
    this._arrived = null;
    done?.();
  }
  freeze() {
    this.driver.frozen = true;
    this.rig.traverse((m) => {
      if (m.isMesh && m !== this.driver.face && !m.material.map) m.material = ICE;
    });
    this.block = new THREE.Group();
    this.root.add(this.block);
    box(this.block, 2.3, 2.45, 4.0, GLASS, 0, 1.22, 0);
    for (const [x, z, h] of [[-0.8, 1.4, 0.45], [0.1, 0.7, 0.6], [0.85, 1.6, 0.36], [-0.5, -0.8, 0.5]]) cone(this.block, 0.01, 0.24, h, GLASS, x, 2.45 + h / 2, z);
    box(this.block, 2.7, 0.1, 4.4, ICE, 0, 0.05, 0);
    this.block.traverse((m) => (m.castShadow = false));
  }
  addRocket() {
    this.flames = [];
    for (const s of [-1, 1]) {
      const tank = new THREE.Group();
      tank.position.set(s * 1.2, 0.8, -0.3);
      tank.rotation.x = Math.PI / 2;
      this.rig.add(tank);
      cone(tank, 0.26, 0.26, 1.7, 0xe03131);
      cone(tank, 0.01, 0.26, 0.5, 0xf8f9fa, 0, 1.1, 0);
      cone(tank, 0.2, 0.3, 0.25, 0x495057, 0, -0.95, 0);
      for (const [r, h, color] of [[0.3, 2.2, 0xff7a1a], [0.17, 1.4, 0xffe066]]) {
        const f = cone(tank, r, 0.01, h, color, 0, -1.05 - h / 2, 0, { emissive: color, emissiveIntensity: 1 });
        f.castShadow = false;
        this.flames.push(f);
      }
    }
  }
  /** Bouquet de ballons accroché à la voiture. */
  addBalloons() {
    const g = (this.balloons = new THREE.Group());
    [[-0.9, 4.3, 0.2, 0xff4d6d], [0, 4.9, -0.2, 0xffd43b], [0.9, 4.35, 0.1, 0x4dabf7], [-0.45, 5.4, 0.3, 0x69db7c], [0.5, 5.5, -0.1, 0xcc5de8]].forEach(([x, y, z, color]) => {
      ball(g, 0.55, color, x, y, z, { roughness: 0.25 }).scale.y = 1.15;
      const rope = new THREE.Vector3(x, y - 0.6, z).sub(new THREE.Vector3(0, 1.4, 0));
      const r = cone(g, 0.015, 0.015, 1, 0xffffff, rope.x / 2, 1.4 + rope.y / 2, rope.z / 2);
      r.scale.y = rope.length();
      r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), rope.normalize());
    });
    this.rig.add(g);
  }
  /** Cage de la police : elle tombe du ciel puis remonte avec la voiture. */
  addCage() {
    const g = (this.cage = new THREE.Group());
    for (const y of [0.08, 2.6]) for (const s of [-1, 1]) {
      box(g, 2.5, 0.14, 0.14, 0x343a40, 0, y, s * 1.95);
      box(g, 0.14, 0.14, 4.0, 0x343a40, s * 1.2, y, 0);
    }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      cone(g, 0.045, 0.045, 2.6, 0x868e96, -1.2 + i * 0.48, 1.32, s * 1.95);
      cone(g, 0.045, 0.045, 2.6, 0x868e96, s * 1.2, 1.32, -1.95 + i * 0.78);
    }
    box(g, 2.5, 0.1, 0.5, 0x343a40, 0, 2.6, 0);
    ring(g, 0.24, 0.07, 0x343a40, 0, 2.9, 0);
    cone(g, 0.05, 0.05, 12, 0x343a40, 0, 9, 0);
    this.root.add(g);
  }
  get top() {
    return (this.squash < 0.5 ? 0.9 : 2.4) * this.size + this.alt;
  }
  get x() {
    return this.root.position.x + 0.42 * this.size * Math.cos(this.root.rotation.y);
  }
  update(dt, beat = null) {
    this.t += dt;
    this._move(dt);
    this.driver.update(dt, beat);
    this.root.scale.setScalar(this.size);
    this.flames?.forEach((f, i) => (f.scale.y = 0.75 + Math.sin(this.t * 45 + i) * 0.25));
    if (this.spin) this.turn += dt * this.spin * Math.PI * 2;
    // À l'arrêt le moteur fait vibrer la voiture ; pendant une danse elle rebondit
    const idle = this.driver.frozen ? 0 : Math.sin(this.t * 38) * 0.006;
    const bounce = beat !== null ? Math.abs(Math.sin(beat * 7.85)) * 0.09 : 0;
    this.rig.position.y = this.alt + idle + bounce;
    this.rig.rotation.set(this.pitch, this.turn, Math.sin(this.t * 5) * this.rock);
    this.rig.scale.y = this.squash;
    if (this.block) this.block.position.y = this.alt;
  }
}

/** Tampon géant « REFUSÉ » qui s'écrase sur la voiture. */
export function giantStamp() {
  const g = new THREE.Group();
  box(g, 3.1, 0.5, 4.2, 0xd11a2a, 0, 0.25, 0);
  box(g, 3.0, 0.7, 4.0, 0x8a4a26, 0, 0.8, 0);
  cone(g, 0.42, 0.6, 1.5, 0x6b3a1c, 0, 1.8, 0);
  ball(g, 0.75, 0x8a4a26, 0, 2.9, 0);
  return g;
}
