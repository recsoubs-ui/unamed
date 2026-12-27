// Troupeau qui traverse la frontière en sautillant.
import * as THREE from 'three';
import { box, ball } from '../character.js';
import { mergeByMaterial } from '../scene.js';

let model = null;
export function sheep() {
  if (!model) {
    model = new THREE.Group();
    for (const [x, y, z, r] of [[0, 0.75, 0, 0.42], [0, 0.78, -0.38, 0.36], [0, 0.78, 0.36, 0.34], [0.22, 0.86, 0.05, 0.3], [-0.22, 0.86, -0.1, 0.3]]) ball(model, r, 0xffffff, x, y, z);
    box(model, 0.32, 0.36, 0.36, 0x2a2a30, 0, 0.98, 0.72);
    ball(model, 0.2, 0xffffff, 0, 1.2, 0.62);
    for (const s of [-1, 1]) {
      box(model, 0.2, 0.09, 0.1, 0x2a2a30, s * 0.24, 1.04, 0.66);
      ball(model, 0.055, 0xffffff, s * 0.09, 1.04, 0.9);
      for (const z of [-0.3, 0.3]) box(model, 0.12, 0.45, 0.12, 0x2a2a30, s * 0.2, 0.22, z);
    }
    mergeByMaterial(model);
  }
  return model.clone();
}
