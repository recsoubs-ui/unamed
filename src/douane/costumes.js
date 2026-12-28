// Déguisements du douanier et, si on le choisit, des conducteurs. `hair` sert aussi à la photo d'identité.
import { hairdo, box, ball, cone, ring, GLASS } from '../character.js';

const GOLD = [0xffc93c, { metalness: 0.5, roughness: 0.35 }];
const both = (f) => [-1, 1].forEach(f);
const cape = (c, color) => {
  box(c.torso, 0.8, 0.95, 0.08, color, 0, 0.36, -0.28);
  both((s) => box(c.torso, 0.2, 0.14, 0.4, color, s * 0.26, 0.8, -0.04));
};

export const COSTUMES = {
  pirate: { name: 'PIRATE', hair: '#17181c', skin: '#c68642', shirt: '#7a1f2b', pants: '#222222', shoes: '#111', outfit(c) {
    box(c.head, 0.98, 0.1, 0.5, 0x17181c, 0, 0.6, 0);
    cone(c.head, 0.12, 0.34, 0.3, 0x17181c, 0, 0.78, 0);
    ball(c.head, 0.08, 0xffffff, 0, 0.74, 0.27);
    box(c.head, 0.17, 0.15, 0.03, 0x111111, 0.1, 0.35, 0.3);
    box(c.head, 0.62, 0.04, 0.6, 0x111111, 0, 0.44, 0);
    box(c.head, 0.44, 0.16, 0.12, 0x2c1b10, 0, 0.02, 0.28);
    ring(c.head, 0.06, 0.016, GOLD[0], -0.31, 0.16, 0.05, GOLD[1]);
  } },
  roi: { name: 'ROI', hair: '#ffc93c', skin: '#f5d0a9', shirt: '#7a1fd1', pants: '#4a148c', shoes: '#ffc93c', outfit(c) {
    cone(c.head, 0.33, 0.31, 0.16, GOLD[0], 0, 0.67, 0, GOLD[1]);
    for (let i = 0; i < 6; i++) cone(c.head, 0.01, 0.09, 0.2, GOLD[0], Math.cos(i * 1.047) * 0.27, 0.83, Math.sin(i * 1.047) * 0.27, GOLD[1]);
    ball(c.head, 0.06, 0xe03131, 0, 0.68, 0.32);
    cape(c, 0xd11a2a);
    box(c.torso, 0.76, 0.16, 0.5, 0xffffff, 0, 0.8, 0);
    box(c.head, 0.5, 0.24, 0.14, 0xb8895a, 0, 0, 0.26);
  } },
  robot: { name: 'ROBOT', hair: '#55606b', skin: '#b9c6d3', shirt: '#6f8296', pants: '#4c5a68', shoes: '#333', outfit(c) {
    cone(c.head, 0.02, 0.02, 0.26, 0x55606b, 0, 0.74, 0);
    ball(c.head, 0.08, 0xff4040, 0, 0.9, 0, { emissive: 0xff2020, emissiveIntensity: 1 });
    both((s) => (cone(c.head, 0.1, 0.1, 0.12, 0x55606b, s * 0.33, 0.32, 0).rotation.z = Math.PI / 2));
    box(c.torso, 0.4, 0.3, 0.05, 0x2b3440, 0, 0.5, 0.21);
    [0xff5a5f, 0xffd43b, 0x40e070].forEach((k, i) => ball(c.torso, 0.05, k, (i - 1) * 0.12, 0.52, 0.25, { emissive: k, emissiveIntensity: 0.7 }));
  } },
  chef: { name: 'CUISINIER', hair: '#ffffff', skin: '#e8b48a', shirt: '#fbfbfb', pants: '#333333', shoes: '#111', outfit(c) {
    cone(c.head, 0.31, 0.3, 0.26, 0xffffff, 0, 0.7, 0);
    for (let i = 0; i < 5; i++) ball(c.head, 0.2, 0xffffff, Math.cos(i * 1.257) * 0.18, 0.92, Math.sin(i * 1.257) * 0.18);
    both((s) => (box(c.head, 0.2, 0.07, 0.07, 0x2c1b10, s * 0.09, 0.21, 0.31).rotation.z = s * -0.3));
    box(c.torso, 0.5, 0.12, 0.46, 0xe03131, 0, 0.8, 0);
  } },
  astronaute: { name: 'ASTRONAUTE', skin: '#f5d0a9', shirt: '#f1f3f5', pants: '#dfe3e8', shoes: '#adb5bd', hair: '#2c1b10', style: 'short', outfit(c) {
    hairdo(c.head, c.look);
    ball(c.head, 0.56, GLASS, 0, 0.36, 0).castShadow = false;
    ring(c.torso, 0.36, 0.07, 0xadb5bd, 0, 0.88, 0).rotation.x = Math.PI / 2;
    box(c.torso, 0.4, 0.26, 0.08, 0x1c4fc4, 0, 0.44, 0.22);
    box(c.torso, 0.56, 0.7, 0.26, 0xced4da, 0, 0.45, -0.32);
  } },
  chevalier: { name: 'CHEVALIER', hair: '#aeb8c2', skin: '#e8b48a', shirt: '#9aa6b2', pants: '#76828e', shoes: '#55606b', outfit(c) {
    const steel = { metalness: 0.5, roughness: 0.35 };
    box(c.head, 0.66, 0.3, 0.66, 0xaeb8c2, 0, 0.58, 0, steel);
    both((s) => box(c.head, 0.07, 0.6, 0.62, 0xaeb8c2, s * 0.31, 0.3, 0, steel));
    box(c.head, 0.5, 0.12, 0.08, 0xaeb8c2, 0, 0.03, 0.31, steel);
    for (let i = 0; i < 3; i++) ball(c.head, 0.12, 0xd11a2a, 0, 0.82, 0.1 - i * 0.16);
    box(c.torso, 0.1, 0.5, 0.05, 0xd11a2a, 0, 0.44, 0.21);
    box(c.torso, 0.36, 0.1, 0.05, 0xd11a2a, 0, 0.52, 0.21);
  } },
  magicien: { name: 'MAGICIEN', hair: '#4527a0', skin: '#f5d0a9', shirt: '#4527a0', pants: '#311b92', shoes: '#222', outfit(c) {
    cone(c.head, 0.5, 0.5, 0.05, 0x4527a0, 0, 0.6, 0);
    cone(c.head, 0.02, 0.32, 0.72, 0x4527a0, 0, 0.96, 0).rotation.x = -0.1;
    [[0.1, 0.8, 0.26], [-0.13, 0.9, 0.17], [0.03, 1.06, 0.13]].forEach(([x, y, z]) => ball(c.head, 0.045, 0xffd43b, x, y, z, { emissive: 0xffc93c, emissiveIntensity: 0.6 }));
    for (const [w, y] of [[0.5, 0.06], [0.4, -0.1], [0.26, -0.26]]) box(c.head, w, 0.18, 0.14, 0xe9ecef, 0, y, 0.3);
  } },
  ninja: { name: 'NINJA', hair: '#1d1f27', skin: '#e8b48a', shirt: '#1d1f27', pants: '#1d1f27', shoes: '#111', outfit(c) {
    box(c.head, 0.63, 0.24, 0.63, 0x1d1f27, 0, 0.56, 0);
    box(c.head, 0.63, 0.28, 0.63, 0x1d1f27, 0, 0.1, 0);
    box(c.head, 0.65, 0.09, 0.65, 0xd11a2a, 0, 0.5, 0);
    both((s) => (box(c.head, 0.07, 0.34, 0.03, 0xd11a2a, s * 0.07, 0.36, -0.36).rotation.z = s * 0.35));
    box(c.torso, 0.06, 1.0, 0.06, 0xadb5bd, 0.1, 0.6, -0.28).rotation.z = 0.7;
  } },
  clown: { name: 'CLOWN', hair: '#ff4d6d', skin: '#fff4ea', shirt: '#ffd43b', pants: '#e64980', shoes: '#d11a2a', outfit(c) {
    both((s) => [0xff4d6d, 0x4dabf7, 0x51cf66].forEach((k, i) => ball(c.head, 0.19, k, s * (0.32 - i * 0.05), 0.36 + i * 0.17, -0.08)));
    ball(c.head, 0.09, 0xf03e3e, 0, 0.27, 0.34);
    ring(c.torso, 0.3, 0.09, 0xffffff, 0, 0.83, 0).rotation.x = Math.PI / 2;
    for (const y of [0.3, 0.55]) ball(c.torso, 0.07, 0xe64980, 0, y, 0.22);
    cone(c.head, 0.01, 0.14, 0.3, 0x7a1fd1, 0.12, 0.8, 0).rotation.z = -0.3;
  } },
  viking: { name: 'VIKING', hair: '#8d98a8', skin: '#f5d0a9', shirt: '#8a5a2b', pants: '#4a3421', shoes: '#2c1b10', outfit(c) {
    cone(c.head, 0.22, 0.35, 0.28, 0x8d98a8, 0, 0.7, 0, { metalness: 0.5, roughness: 0.4 });
    both((s) => (cone(c.head, 0.01, 0.09, 0.4, 0xfff3d6, s * 0.42, 0.86, 0).rotation.z = s * -0.45));
    for (const [w, y] of [[0.54, 0.06], [0.4, -0.1]]) box(c.head, w, 0.2, 0.16, 0xd9782d, 0, y, 0.28);
    both((s) => (box(c.head, 0.2, 0.08, 0.08, 0xd9782d, s * 0.09, 0.21, 0.32).rotation.z = s * -0.25));
  } },
  sherif: { name: 'SHÉRIF', hair: '#7a4a24', skin: '#e8b48a', shirt: '#b98a4e', pants: '#4a3421', shoes: '#2c1b10', outfit(c) {
    cone(c.head, 0.56, 0.56, 0.06, 0x7a4a24, 0, 0.6, 0);
    cone(c.head, 0.24, 0.33, 0.34, 0x7a4a24, 0, 0.78, 0);
    cone(c.head, 0.34, 0.34, 0.07, 0x2c1b10, 0, 0.66, 0);
    both((s) => (box(c.head, 0.2, 0.08, 0.07, 0x2c1b10, s * 0.09, 0.21, 0.31).rotation.z = s * -0.25));
    box(c.torso, 0.5, 0.14, 0.48, 0xd11a2a, 0, 0.8, 0);
    both((s) => box(c.torso, 0.18, 0.74, 0.05, 0x4a3421, s * 0.23, 0.4, 0.2));
    for (const r of [0, 0.785]) box(c.torso, 0.17, 0.17, 0.04, GOLD[0], 0.2, 0.55, 0.24, GOLD[1]).rotation.z = r; // étoile
  } },
};
