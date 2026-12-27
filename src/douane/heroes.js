// Personnages spéciaux au volant : chacun a ses couleurs et habille la tête et le buste de base.
import { randomLook, hairdo, copOutfit, box, ball, cone, ring, GLASS } from '../character.js';

const GOLD = [0xffc93c, { metalness: 0.5, roughness: 0.35 }];
const both = (f) => [-1, 1].forEach(f);
const ears = (c, color, inner, y = 0.68) => both((s) => {
  ball(c.head, 0.15, color, s * 0.24, y, -0.02);
  if (inner) ball(c.head, 0.08, inner, s * 0.24, y, 0.1);
});
const pointed = (c, color, inner) => both((s) => {
  cone(c.head, 0.01, 0.15, 0.3, color, s * 0.2, 0.74, 0);
  cone(c.head, 0.01, 0.08, 0.2, inner, s * 0.2, 0.72, 0.09);
});
const glasses = (c, color) => {
  both((s) => ring(c.head, 0.1, 0.018, color, s * 0.1, 0.34, 0.31));
  box(c.head, 0.06, 0.02, 0.02, color, 0, 0.35, 0.32);
};
const cape = (c, color) => {
  box(c.torso, 0.8, 0.95, 0.08, color, 0, 0.36, -0.28);
  both((s) => box(c.torso, 0.2, 0.14, 0.4, color, s * 0.26, 0.8, -0.04));
};

export const HEROES = {
  robot: { skin: '#b9c6d3', shirt: '#6f8296', pants: '#4c5a68', shoes: '#333', odd: true, outfit(c) {
    cone(c.head, 0.02, 0.02, 0.26, 0x55606b, 0, 0.74, 0);
    ball(c.head, 0.08, 0xff4040, 0, 0.9, 0, { emissive: 0xff2020, emissiveIntensity: 1 });
    both((s) => (cone(c.head, 0.1, 0.1, 0.12, 0x55606b, s * 0.33, 0.32, 0).rotation.z = Math.PI / 2));
    box(c.torso, 0.4, 0.3, 0.05, 0x2b3440, 0, 0.5, 0.21);
    [0xff5a5f, 0xffd43b, 0x40e070].forEach((k, i) => ball(c.torso, 0.05, k, (i - 1) * 0.12, 0.52, 0.25, { emissive: k, emissiveIntensity: 0.7 }));
  } },
  mamie: { skin: '#f5d0a9', shirt: '#c77dba', pants: '#5b3a5e', shoes: '#333', hair: '#e9ecef', style: 'bun', woman: true, outfit(c) {
    hairdo(c.head, c.look);
    glasses(c, 0x8a5a2b);
    for (let i = 0; i < 7; i++) ball(c.torso, 0.045, 0xffffff, (i - 3) * 0.075, 0.74 - (3 - Math.abs(i - 3)) * 0.035, 0.24);
  } },
  chef: { skin: '#e8b48a', shirt: '#fbfbfb', pants: '#333333', shoes: '#111', outfit(c) {
    cone(c.head, 0.31, 0.3, 0.26, 0xffffff, 0, 0.7, 0);
    for (let i = 0; i < 5; i++) ball(c.head, 0.2, 0xffffff, Math.cos(i * 1.257) * 0.18, 0.92, Math.sin(i * 1.257) * 0.18);
    both((s) => (box(c.head, 0.2, 0.07, 0.07, 0x2c1b10, s * 0.09, 0.21, 0.31).rotation.z = s * -0.3));
    box(c.torso, 0.5, 0.12, 0.46, 0xe03131, 0, 0.8, 0);
  } },
  pirate: { skin: '#c68642', shirt: '#7a1f2b', pants: '#222222', shoes: '#111', odd: true, outfit(c) {
    box(c.head, 0.98, 0.1, 0.5, 0x17181c, 0, 0.6, 0);
    cone(c.head, 0.12, 0.34, 0.3, 0x17181c, 0, 0.78, 0);
    ball(c.head, 0.08, 0xffffff, 0, 0.74, 0.27);
    box(c.head, 0.17, 0.15, 0.03, 0x111111, 0.1, 0.35, 0.3);
    box(c.head, 0.62, 0.04, 0.6, 0x111111, 0, 0.44, 0);
    box(c.head, 0.44, 0.16, 0.12, 0x2c1b10, 0, 0.02, 0.28);
    ring(c.head, 0.06, 0.016, GOLD[0], -0.31, 0.16, 0.05, GOLD[1]);
  } },
  astronaute: { skin: '#f5d0a9', shirt: '#f1f3f5', pants: '#dfe3e8', shoes: '#adb5bd', hair: '#2c1b10', style: 'short', outfit(c) {
    hairdo(c.head, c.look);
    ball(c.head, 0.56, GLASS, 0, 0.36, 0).castShadow = false;
    ring(c.torso, 0.36, 0.07, 0xadb5bd, 0, 0.88, 0).rotation.x = Math.PI / 2;
    box(c.torso, 0.4, 0.26, 0.08, 0x1c4fc4, 0, 0.44, 0.22);
    box(c.torso, 0.56, 0.7, 0.26, 0xced4da, 0, 0.45, -0.32);
  } },
  clown: { skin: '#fff4ea', shirt: '#ffd43b', pants: '#e64980', shoes: '#d11a2a', odd: true, outfit(c) {
    both((s) => [0xff4d6d, 0x4dabf7, 0x51cf66].forEach((k, i) => ball(c.head, 0.19, k, s * (0.32 - i * 0.05), 0.36 + i * 0.17, -0.08)));
    ball(c.head, 0.09, 0xf03e3e, 0, 0.27, 0.34);
    ring(c.torso, 0.3, 0.09, 0xffffff, 0, 0.83, 0).rotation.x = Math.PI / 2;
    for (const y of [0.3, 0.55]) ball(c.torso, 0.07, 0xe64980, 0, y, 0.22);
    cone(c.head, 0.01, 0.14, 0.3, 0x7a1fd1, 0.12, 0.8, 0).rotation.z = -0.3;
  } },
  heros: { skin: '#e8b48a', shirt: '#1c5fd4', pants: '#c1121f', shoes: '#c1121f', hair: '#111111', style: 'spiky', outfit(c) {
    hairdo(c.head, c.look);
    cape(c, 0xd11a2a);
    box(c.head, 0.6, 0.17, 0.02, 0xd11a2a, 0, 0.34, 0.285);
    cone(c.torso, 0.18, 0.18, 0.04, 0xffd43b, 0, 0.5, 0.22).rotation.x = Math.PI / 2;
    box(c.torso, 0.06, 0.2, 0.05, 0xd11a2a, 0, 0.5, 0.25).rotation.z = -0.4;
  } },
  zombie: { skin: '#8fbf6a', shirt: '#5a4a6b', pants: '#3b3a2c', shoes: '#222', odd: true, outfit(c) {
    box(c.head, 0.5, 0.12, 0.5, 0x3a4a2a, -0.05, 0.6, -0.04);
    ball(c.head, 0.16, 0xff8fa3, 0.16, 0.6, 0.06);
    box(c.head, 0.16, 0.03, 0.02, 0x7a1f1f, -0.17, 0.46, 0.3).rotation.z = 0.5;
    for (let i = 0; i < 3; i++) box(c.head, 0.02, 0.09, 0.02, 0x7a1f1f, -0.2 + i * 0.04, 0.46, 0.305);
    box(c.torso, 0.24, 0.16, 0.05, 0x8fbf6a, 0.14, 0.3, 0.2).rotation.z = 0.5;
  } },
  roi: { skin: '#f5d0a9', shirt: '#7a1fd1', pants: '#4a148c', shoes: '#ffc93c', outfit(c) {
    cone(c.head, 0.33, 0.31, 0.16, GOLD[0], 0, 0.67, 0, GOLD[1]);
    for (let i = 0; i < 6; i++) cone(c.head, 0.01, 0.09, 0.2, GOLD[0], Math.cos(i * 1.047) * 0.27, 0.83, Math.sin(i * 1.047) * 0.27, GOLD[1]);
    ball(c.head, 0.06, 0xe03131, 0, 0.68, 0.32);
    cape(c, 0xd11a2a);
    box(c.torso, 0.76, 0.16, 0.5, 0xffffff, 0, 0.8, 0);
    box(c.head, 0.5, 0.24, 0.14, 0xb8895a, 0, 0, 0.26);
  } },
  panda: { skin: '#fbfbfb', shirt: '#1b1c20', pants: '#1b1c20', shoes: '#1b1c20', odd: true, outfit(c) {
    ears(c, 0x1b1c20);
    both((s) => (box(c.head, 0.17, 0.2, 0.02, 0x1b1c20, s * 0.11, 0.33, 0.283).rotation.z = s * -0.35));
    ball(c.head, 0.05, 0x1b1c20, 0, 0.24, 0.31);
    box(c.torso, 0.42, 0.5, 0.05, 0xfbfbfb, 0, 0.36, 0.2);
  } },
  dino: { skin: '#4fb35a', shirt: '#4fb35a', pants: '#3c8f47', shoes: '#ffe066', odd: true, outfit(c) {
    box(c.head, 0.46, 0.2, 0.26, 0x66c86f, 0, 0.13, 0.36);
    both((s) => ball(c.head, 0.03, 0x1f4d26, s * 0.08, 0.2, 0.5));
    for (let i = 0; i < 4; i++) cone(c.head, 0.01, 0.1, 0.24, 0xffd43b, 0, 0.7 - i * 0.16, 0.12 - i * 0.16).rotation.x = -0.5 * i;
    box(c.torso, 0.4, 0.6, 0.05, 0xd8f5a2, 0, 0.4, 0.2);
  } },
  ninja: { skin: '#e8b48a', shirt: '#1d1f27', pants: '#1d1f27', shoes: '#111', outfit(c) {
    box(c.head, 0.63, 0.24, 0.63, 0x1d1f27, 0, 0.56, 0);
    box(c.head, 0.63, 0.28, 0.63, 0x1d1f27, 0, 0.1, 0);
    box(c.head, 0.65, 0.09, 0.65, 0xd11a2a, 0, 0.5, 0);
    both((s) => (box(c.head, 0.07, 0.34, 0.03, 0xd11a2a, s * 0.07, 0.36, -0.36).rotation.z = s * 0.35));
    box(c.torso, 0.06, 1.0, 0.06, 0xadb5bd, 0.1, 0.6, -0.28).rotation.z = 0.7;
  } },
  princesse: { skin: '#ffdbac', shirt: '#ff8fc7', pants: '#ff8fc7', shoes: '#fff', hair: '#e8b830', style: 'long', woman: true, outfit(c) {
    hairdo(c.head, c.look);
    ring(c.head, 0.26, 0.03, GOLD[0], 0, 0.71, 0, GOLD[1]).rotation.x = Math.PI / 2;
    cone(c.head, 0.01, 0.07, 0.2, GOLD[0], 0, 0.82, 0.25, GOLD[1]);
    ball(c.head, 0.045, 0xff4d8d, 0, 0.74, 0.3);
    both((s) => ball(c.torso, 0.17, 0xffc2e0, s * 0.42, 0.72, 0));
  } },
  chevalier: { skin: '#e8b48a', shirt: '#9aa6b2', pants: '#76828e', shoes: '#55606b', outfit(c) {
    const steel = { metalness: 0.5, roughness: 0.35 };
    box(c.head, 0.66, 0.3, 0.66, 0xaeb8c2, 0, 0.58, 0, steel);
    both((s) => box(c.head, 0.07, 0.6, 0.62, 0xaeb8c2, s * 0.31, 0.3, 0, steel));
    box(c.head, 0.5, 0.12, 0.08, 0xaeb8c2, 0, 0.03, 0.31, steel);
    for (let i = 0; i < 3; i++) ball(c.head, 0.12, 0xd11a2a, 0, 0.82, 0.1 - i * 0.16);
    box(c.torso, 0.1, 0.5, 0.05, 0xd11a2a, 0, 0.44, 0.21);
    box(c.torso, 0.36, 0.1, 0.05, 0xd11a2a, 0, 0.52, 0.21);
  } },
  licorne: { skin: '#fff5fb', shirt: '#e5dbff', pants: '#d0bfff', shoes: '#ffc9e3', woman: true, outfit(c) {
    cone(c.head, 0.01, 0.08, 0.42, GOLD[0], 0, 0.82, 0.18, GOLD[1]).rotation.x = 0.35;
    pointed(c, 0xfff5fb, 0xffb3d9);
    [0xff6b9d, 0xffd43b, 0x63e6be, 0x74c0fc].forEach((k, i) => ball(c.head, 0.15, k, 0, 0.66 - i * 0.17, -0.18 - Math.sin(i) * 0.12));
    box(c.head, 0.34, 0.18, 0.12, 0xffd6ea, 0, 0.12, 0.31);
  } },
  renard: { skin: '#f08030', shirt: '#2f5d1a', pants: '#5b3a1e', shoes: '#222', odd: true, outfit(c) {
    pointed(c, 0xf08030, 0x2c1b10);
    both((s) => box(c.head, 0.16, 0.22, 0.06, 0xfff3e0, s * 0.2, 0.14, 0.28));
    box(c.head, 0.2, 0.13, 0.2, 0xfff3e0, 0, 0.19, 0.37);
    ball(c.head, 0.05, 0x111111, 0, 0.25, 0.48);
  } },
  poulet: { skin: '#fffaf0', shirt: '#fffaf0', pants: '#ffb300', shoes: '#ffb300', odd: true, outfit(c) {
    for (let i = 0; i < 3; i++) ball(c.head, 0.1, 0xe03131, 0, 0.68 - Math.abs(i - 1) * 0.04, 0.16 - i * 0.15);
    cone(c.head, 0.01, 0.11, 0.24, 0xffa51f, 0, 0.23, 0.4).rotation.x = Math.PI / 2;
    ball(c.head, 0.07, 0xe03131, 0, 0.08, 0.32);
    for (const a of [c.armL, c.armR]) box(a, 0.1, 0.5, 0.4, 0xf1e6d2, 0, -0.25, -0.05);
  } },
  neige: { skin: '#ffffff', shirt: '#ffffff', pants: '#ffffff', shoes: '#e7f5ff', odd: true, outfit(c) {
    cone(c.head, 0.01, 0.06, 0.34, 0xff7a1a, 0, 0.27, 0.45).rotation.x = Math.PI / 2;
    cone(c.head, 0.42, 0.42, 0.05, 0x17181c, 0, 0.6, 0);
    cone(c.head, 0.28, 0.28, 0.38, 0x17181c, 0, 0.8, 0);
    box(c.torso, 0.6, 0.15, 0.5, 0xd11a2a, 0, 0.8, 0);
    box(c.torso, 0.14, 0.4, 0.06, 0xd11a2a, 0.16, 0.56, 0.24);
  } },
  magicien: { skin: '#f5d0a9', shirt: '#4527a0', pants: '#311b92', shoes: '#222', outfit(c) {
    cone(c.head, 0.5, 0.5, 0.05, 0x4527a0, 0, 0.6, 0);
    cone(c.head, 0.02, 0.32, 0.72, 0x4527a0, 0, 0.96, 0).rotation.x = -0.1;
    [[0.1, 0.8, 0.26], [-0.13, 0.9, 0.17], [0.03, 1.06, 0.13]].forEach(([x, y, z]) => ball(c.head, 0.045, 0xffd43b, x, y, z, { emissive: 0xffc93c, emissiveIntensity: 0.6 }));
    for (const [w, y] of [[0.5, 0.06], [0.4, -0.1], [0.26, -0.26]]) box(c.head, w, 0.18, 0.14, 0xe9ecef, 0, y, 0.3);
  } },
  viking: { skin: '#f5d0a9', shirt: '#8a5a2b', pants: '#4a3421', shoes: '#2c1b10', outfit(c) {
    cone(c.head, 0.22, 0.35, 0.28, 0x8d98a8, 0, 0.7, 0, { metalness: 0.5, roughness: 0.4 });
    both((s) => (cone(c.head, 0.01, 0.09, 0.4, 0xfff3d6, s * 0.42, 0.86, 0).rotation.z = s * -0.45));
    for (const [w, y] of [[0.54, 0.06], [0.4, -0.1]]) box(c.head, w, 0.2, 0.16, 0xd9782d, 0, y, 0.28);
    both((s) => (box(c.head, 0.2, 0.08, 0.08, 0xd9782d, s * 0.09, 0.21, 0.32).rotation.z = s * -0.25));
  } },
};
const beard = (c) => box(c.head, 0.52, 0.2, 0.12, 0x2c1b10, 0, 0.02, 0.27);
/** Petits plus des conducteurs ordinaires, pour que deux visages se ressemblent moins. */
const EXTRAS = [
  (c) => glasses(c, 0x1b1c20),
  (c) => both((s) => box(c.head, 0.2, 0.15, 0.03, 0x111111, s * 0.12, 0.35, 0.31)), // lunettes de soleil
  beard,
  (c) => { ring(c.head, 0.36, 0.04, 0x1b1c20, 0, 0.38, 0); both((s) => box(c.head, 0.1, 0.24, 0.22, 0xe03131, s * 0.34, 0.32, 0)); }, // casque audio
  (c) => box(c.torso, 0.56, 0.15, 0.5, 0xe8590c, 0, 0.82, 0), // écharpe
];

export const ALIEN = { skin: '#7ddb4f', shirt: '#3b2a7a', pants: '#2a1d5c', shoes: '#111', outfit(c) {
  c.head.scale.setScalar(1.16);
  both((s) => {
    cone(c.head, 0.02, 0.02, 0.34, 0x4f9e2f, s * 0.17, 0.76, 0).rotation.z = s * -0.3;
    ball(c.head, 0.09, 0xff4fd8, s * 0.23, 0.94, 0, { emissive: 0xff2fc8, emissiveIntensity: 1 });
    const eye = ball(c.head, 0.12, 0x0b0b14, s * 0.13, 0.36, 0.29, { roughness: 0.1 });
    eye.scale.set(0.95, 1.3, 0.35);
    eye.rotation.z = s * -0.35;
    ball(c.head, 0.03, 0xffffff, s * 0.13 + 0.03, 0.42, 0.34);
  });
  box(c.torso, 0.7, 0.08, 0.46, 0x63ff8f, 0, 0.12, 0, { emissive: 0x30d060, emissiveIntensity: 0.6 });
  cone(c.torso, 0.14, 0.14, 0.05, 0x63ff8f, 0, 0.52, 0.22, { emissive: 0x30d060, emissiveIntensity: 0.8 }).rotation.x = Math.PI / 2;
} };

let bag = [];
/** Un conducteur : une fois sur deux un personnage spécial, jamais deux fois le même de suite. */
export function guestLook(rand = Math.random) {
  if (rand() < 0.5) {
    if (!bag.length) bag = Object.keys(HEROES).sort(() => rand() - 0.5);
    const id = bag.pop();
    return { ...HEROES[id], id };
  }
  const look = randomLook();
  look.woman = look.style === 'long' || look.style === 'bun';
  if (rand() < 0.5) {
    const list = look.woman ? EXTRAS.filter((f) => f !== beard) : EXTRAS;
    const plus = list[Math.floor(rand() * list.length)];
    look.outfit = (c) => { hairdo(c.head, look); plus(c); };
  }
  return look;
}
/** Le même spectateur, en uniforme de douanier. */
export function inUniform(look) {
  const special = !!look.id;
  return { ...look, bag: null, shirt: '#1f2f7a', pants: '#14204f', shoes: '#0b0b0b', outfit(c) {
    if (special) look.outfit(c); // un roi ou un robot garde sa tête, avec l'insigne en plus
    else if (look.style === 'long') hairdo(c.head, look);
    copOutfit(c, !special);
  } };
}
