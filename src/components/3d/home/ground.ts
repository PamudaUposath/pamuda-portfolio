import * as THREE from 'three';
import { createRandom, noise } from '../terrain';
import { CURVED_SHORT, CURVED_TALL, DARK_ANNEX, DARK_TOWER, DREAMS, DREAMS_PODIUM, FALLS, LAGOON, LAND, LOTUS, RATNADIPA_PODIUM, ROUND_TWINS, SHANGRI_LA, SHANGRI_LA_PODIUM, STRAIGHT, WATERFALL, WHITE_PODIUM, type Block } from './layout';

const { smoothstep } = THREE.MathUtils;

/** Below 1 inside the lagoon, 1 on its shore. */
export const lagoonRatio = (x: number, z: number) => Math.hypot((x - LAGOON.x) / LAGOON.rx, (z - LAGOON.z) / LAGOON.rz);

/** How far a point lies outside the nearest stream or waterfall mouth, across the flow. */
export function streamDistance(x: number, z: number) {
  let nearest = Infinity;
  for (const { angle, width, run, lip = 0, offset = 0 } of FALLS) {
    const lz = z - LAND.z;
    const lx = x - LAND.x;
    const along = lx * Math.sin(angle) + lz * Math.cos(angle);
    const across = Math.abs(lx * Math.cos(angle) - lz * Math.sin(angle) - offset);
    if (along > lip - run) nearest = Math.min(nearest, across - width * 0.5);
  }
  return nearest;
}

const footprints: Block[] = [
  CURVED_SHORT, CURVED_TALL, RATNADIPA_PODIUM, DREAMS, DREAMS_PODIUM, SHANGRI_LA, SHANGRI_LA_PODIUM, DARK_TOWER, DARK_ANNEX, WHITE_PODIUM, ...ROUND_TWINS, STRAIGHT,
  { x: LOTUS.x, z: LOTUS.z, w: LOTUS.podium * 2, d: LOTUS.podium * 2, h: 0 },
  { x: 3.0, z: -1.02, w: 1.7, d: 0.8, h: 0 },
];
/** Distance to the nearest building, 0 inside one. */
const builtDistance = (x: number, z: number) =>
  Math.min(...footprints.map((b) => Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), Math.max(0, Math.abs(z - b.z) - b.d / 2))));
export const isBuilt = (x: number, z: number, margin: number) =>
  footprints.some((b) => Math.abs(x - b.x) < b.w / 2 + margin && Math.abs(z - b.z) < b.d / 2 + margin);

/** Shoreline of the island: the planned ellipse with coves cut into it, whole at the waterfalls and beside buildings. */
export function coast(a: number): [number, number] {
  const sx = Math.sin(a), sz = Math.cos(a);
  const x = LAND.x + sx * LAND.rx, z = LAND.z + sz * LAND.rz;
  const cove = 0.05 + 0.05 * noise(sx * 2.1 + 4, sz * 2.1, 3) + 0.035 * noise(sx * 6 + 4, sz * 6, 9);
  const cut = 1 - Math.max(0, cove) * smoothstep(streamDistance(x, z), 0.1, 0.9) * smoothstep(builtDistance(x, z), 0.3, 1.1);
  return [LAND.x + sx * LAND.rx * cut, LAND.z + sz * LAND.rz * cut];
}

/** 0 in the middle of the land, 1 on its planned edge. */
export const landRatio = (x: number, z: number) => Math.hypot((x - LAND.x) / LAND.rx, (z - LAND.z) / LAND.rz);

export function groundHeight(x: number, z: number) {
  const stream = streamDistance(x, z);
  const edge = smoothstep(landRatio(x, z), 0.86, 0.99);
  const open = smoothstep(stream, 0, 0.5) * smoothstep(lagoonRatio(x, z), 1.05, 1.3);
  const rise = Math.max(0, noise(x * 0.8 + 3, z * 0.8, 5) + 0.2) * 0.16 * smoothstep(landRatio(x, z), 0.62, 0.82) * smoothstep(z, -0.9, 0.3);
  let y = (rise * (1 - edge) - edge * edge * 0.2) * open;
  y -= 0.12 * (1 - smoothstep(stream, -0.12, 0.06));
  y -= 0.4 * (1 - smoothstep(lagoonRatio(x, z), 0.97, 1.03));
  return y;
}

/** Promenade around the lagoon, open where the water leaves over the front edge. */
const PATH = 1.17;
const PATH_FROM = 0.29, PATH_TO = Math.PI * 2 - 0.26;
export const PATH_WIDTH = 0.17;
export const pathPoint = (t: number, out = 0): [number, number] => {
  const a = THREE.MathUtils.lerp(PATH_FROM, PATH_TO, t);
  return [LAGOON.x + Math.sin(a) * (LAGOON.rx * PATH + out), LAGOON.z + Math.cos(a) * (LAGOON.rz * PATH + out)];
};
/** The path climbs a little where it bridges a stream. */
export const pathHeight = (x: number, z: number) => Math.max(groundHeight(x, z), 0) + 0.018 + 0.07 * (1 - smoothstep(streamDistance(x, z), 0, 0.35));
export const onPath = (x: number, z: number) => Math.abs(lagoonRatio(x, z) - PATH) < 0.075;

/** Lamps along the outer edge of the promenade: [x, ground, z]. */
export const LAMPS: Array<[number, number, number]> = Array.from({ length: 26 }, (_, i): [number, number, number] => {
  const [x, z] = pathPoint((i + 0.5) / 26, 0.17);
  return [x, groundHeight(x, z), z];
}).filter(([x, , z]) => streamDistance(x, z) > 0.08);

/** Hidden warm lights in the rock: [angle, depth below the rim, radius, strength]. */
export const CREVICES: Array<[number, number, number, number]> = [
  [-1.0, 0.9, 0.8, 1], [-0.62, 1.7, 0.9, 1.1], [-0.25, 1.15, 0.7, 0.8], [-0.1, 2.7, 0.8, 1], [0.62, 1.0, 0.75, 0.9], [0.95, 0.8, 0.7, 1], [0.45, 2.2, 0.7, 0.8],
];

/** Repeats `find` until it returns a free place to plant. */
export function scatter(seed: number, count: number, find: (random: () => number) => [number, number] | null, place: (x: number, z: number, random: () => number) => void) {
  const random = createRandom(seed);
  for (let i = 0; i < count; i++) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const at = find(random);
      if (!at) continue;
      place(at[0], at[1], random);
      break;
    }
  }
}

export const LIP = LAND.z + LAND.rz * Math.sqrt(1 - ((WATERFALL.x - LAND.x + WATERFALL.w / 2) / LAND.rx) ** 2);
