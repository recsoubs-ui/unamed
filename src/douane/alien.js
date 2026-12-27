// Le douanier transformé en extraterrestre.
import { box, ball, cone } from '../character.js';

const both = (f) => [-1, 1].forEach(f);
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
