import React from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Beacon } from '../landmarks/Beacon';
import { KitMeshes, PAINT, oval, type Kit, type Paint } from './kit';
import { LOTUS } from './layout';

const STEM: Paint = { color: '#1f8a3e', rough: 0.6, glow: 0.42 };
const COLLAR: Paint = { color: '#14603a', rough: 0.55, glow: 0.3 };
const PETALS: Paint[] = [
  { color: '#7a2358', rough: 0.6, glow: 0.4 },
  { color: '#94306c', rough: 0.6, glow: 0.42 },
  { color: '#a83c7c', rough: 0.6, glow: 0.42 },
];
/** Edges of the petals: a shade lighter by day, glowing pink at night. */
const PETAL_EDGE: Paint = { color: '#e4489f', rough: 0.5, glow: 1.9 };
const CROWN: Paint = { color: '#cfd0d0', rough: 0.55, metal: 0.2, glow: 0.4 };

const lathe = (points: Array<[number, number]>, sides = 40) =>
  new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);
const turned = (points: Array<[number, number]>, steps = 40, sides = 40) =>
  new THREE.LatheGeometry(new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(steps), sides);

/** Outline of the closed bud: [radius, height]. */
const BUD: Array<[number, number]> = [[0.3, 5.0], [0.4, 5.14], [0.46, 5.36], [0.455, 5.54], [0.39, 5.74], [0.29, 5.9], [0.21, 5.98]];
const budCurve = new THREE.SplineCurve(BUD.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(80);
const budRadius = (y: number) => {
  const i = budCurve.findIndex((p) => p.y >= y);
  if (i <= 0) return i ? BUD[BUD.length - 1][0] : BUD[0][0];
  const a = budCurve[i - 1], b = budCurve[i];
  return THREE.MathUtils.lerp(a.x, b.x, (y - a.y) / (b.y - a.y));
};

/** Where a petal's surface lies: `side` runs -1 to 1 across it, `t` 0 to 1 up to its tip. */
interface Ring { count: number; y0: number; y1: number; turn: number; offset: number; radius?: (y: number) => number; lift?: number }
function petalPoint({ count, y0, y1, turn, offset, radius = budRadius, lift = 0.03 }: Ring, i: number, side: number, t: number) {
  const y = THREE.MathUtils.lerp(y0, y1, t);
  const width = (Math.PI / count) * 1.3 * Math.pow(1 - t, 0.6) * Math.min(1, 0.75 + t);
  const angle = turn + (i / count) * Math.PI * 2 + side * width;
  const r = radius(y) + offset + lift * t ** 3 - side * side * 0.012;
  return new THREE.Vector3(Math.sin(angle) * r, y, Math.cos(angle) * r);
}

/** Ring of pointed petals lying on the bud, tips lifting away from it. */
function createPetals(ring: Ring) {
  const petals = Array.from({ length: ring.count }, (_, i) => {
    const petal = new THREE.PlaneGeometry(1, 1, 6, 10);
    const { position, uv } = petal.attributes as Record<string, THREE.BufferAttribute>;
    for (let k = 0; k < position.count; k++) position.setXYZ(k, ...petalPoint(ring, i, uv.getX(k) * 2 - 1, uv.getY(k)).toArray());
    petal.computeVertexNormals();
    return petal;
  });
  const merged = mergeGeometries(petals);
  petals.forEach((petal) => petal.dispose());
  return merged;
}

function petalRing(kit: Kit, ring: Ring, paint: Paint) {
  kit.solid(createPetals(ring), paint);
  const outlined = { ...ring, offset: ring.offset + 0.004 };
  for (let i = 0; i < ring.count; i++) for (const side of [-1, 1]) {
    kit.line(Array.from({ length: 8 }, (_, k) => petalPoint(outlined, i, side, k / 7)), 0.0065, PETAL_EDGE, [0, 0, 0], false, 10);
  }
}

/** Flared cup that holds the bud. */
const cupRadius = (y: number) => 0.185 + 0.29 * THREE.MathUtils.smoothstep(y, 4.6, 5.3) ** 0.9;

const BASE = 0.5;
function build(kit: Kit) {
  // Wide round entrance hall under a flat roof
  const hall = oval(LOTUS.podium * 2, LOTUS.podium * 2, 64);
  kit.tower(hall, 0, BASE, { color: '#6f7a84', seed: 91, margin: [0.05, 0.07], bright: 0.75, floor: BASE / 2, bay: 0.13 }, [0, 0, 0], PAINT.concrete);
  for (const [y, thick, out] of [[0, 0.06, 0.03], [BASE / 2 - 0.012, 0.024, 0.015], [BASE - 0.02, 0.07, 0.05]]) kit.plate(hall, y, thick, out, PAINT.concrete, [0, 0, 0]);
  const ledge = oval(1.15, 1.15, 48);
  kit.tower(ledge, BASE, BASE + 0.09, { color: '#6f7a84', seed: 92, margin: [0.05, 0.1], bright: 0.6, floor: 0.09, bay: 0.12 }, [0, 0, 0], PAINT.concrete);
  kit.plate(ledge, BASE + 0.08, 0.025, 0.025, PAINT.white, [0, 0, 0]);

  // Smooth shaft, wide at the foot, with rings where the cup begins
  kit.solid(turned([[0.37, BASE + 0.08], [0.31, 0.95], [0.25, 1.7], [0.205, 2.7], [0.18, 3.7], [0.17, 4.5]], 48), STEM, [0, 0, 0], (y) => 0.3 + 0.75 * Math.exp(-(y - BASE) * 0.75));
  kit.solid(turned([[0.17, 4.44], [0.185, 4.6], [0.23, 4.76], [0.31, 4.94], [0.34, 5.04], [0.26, 5.08]], 20), COLLAR);
  for (const [y, r] of [[4.38, 0.2], [4.46, 0.215]]) kit.solid(lathe([[r - 0.05, y - 0.024], [r, y - 0.015], [r, y + 0.015], [r - 0.05, y + 0.024]]), COLLAR);
  kit.solid(createPetals({ count: 9, y0: 4.66, y1: 5.32, turn: 0.2, offset: 0.0, radius: cupRadius, lift: 0.02 }), COLLAR);

  // Bud: rows of pointed petals, each overlapping the one above
  kit.solid(lathe(budCurve.map((p): [number, number] => [p.x - 0.012, p.y]).filter((_, i) => i % 4 === 0)), PETALS[0]);
  petalRing(kit, { count: 10, y0: 5.5, y1: 5.98, turn: 0.31, offset: 0.004 }, PETALS[0]);
  petalRing(kit, { count: 10, y0: 5.26, y1: 5.84, turn: 0, offset: 0.012 }, PETALS[1]);
  petalRing(kit, { count: 10, y0: 5.02, y1: 5.6, turn: 0.31, offset: 0.02 }, PETALS[2]);

  // Pale stepped crown, then the segmented mast
  kit.solid(lathe([[0.19, 5.94], [0.225, 5.95], [0.225, 6.02], [0.185, 6.03], [0.18, 6.11], [0.2, 6.12], [0.2, 6.15], [0.13, 6.16], [0.12, 6.27], [0.06, 6.29]], 28), CROWN);
  const mast: Array<[number, number]> = [];
  const joints = [6.27, 6.62, 7.0, 7.4, 7.78, LOTUS.h - 0.03];
  joints.slice(0, -1).forEach((y, i) => {
    const r = 0.042 - i * 0.007;
    mast.push([r, y], [r, joints[i + 1] - 0.03], [r + 0.016, joints[i + 1] - 0.025], [r + 0.016, joints[i + 1] - 0.004]);
  });
  kit.solid(lathe([...mast, [0, LOTUS.h - 0.03]], 12), { ...CROWN, glow: 0.95 });
}

/** Colombo Lotus Tower: green shaft on a round hall, closed magenta bud, pale crown and mast. */
export const LotusTower: React.FC = () => (
  <group position={[LOTUS.x, 0, LOTUS.z]}>
    <KitMeshes build={build} />
    <Beacon at={[0, LOTUS.h, 0]} r={0.04} slow />
  </group>
);
