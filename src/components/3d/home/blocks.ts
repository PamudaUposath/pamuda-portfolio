import * as THREE from 'three';
import { createRandom } from '../terrain';
import { FLOOR } from './facadeMaterial';
import { PAINT, oval, rect, type Kit, type Paint } from './kit';
import { DARK_ANNEX, DARK_TOWER, ROUND_TWINS, SHANGRI_LA, SHANGRI_LA_PODIUM, STRAIGHT, WHITE_PODIUM, WHITE_TWINS, type Block } from './layout';

const PALE: Paint = { color: '#d9d3c8', rough: 0.75, glow: 0.16 };
const FRAME: Paint = { color: '#dedcd6', rough: 0.7, glow: 0.16 };
const STEEL: Paint = { color: '#3a4350', rough: 0.4, metal: 0.5 };

/** Glazed ground floor under a slab, a little wider than the building. */
function lobby(kit: Kit, { x, z, w, d }: Block, h: number, out: number, paint: Paint, seed: number) {
  kit.tower(rect(w + out, d + out), 0, h, { color: paint.color, seed, margin: [0.06, 0.08], bright: 0.75, floor: h, bay: 0.13 }, [x, 0, z], PAINT.concrete);
  kit.box([w + out + 0.08, 0.035, d + out + 0.08], [x, h + 0.01, z], paint);
}

/** Posts around a recessed storey, holding up the roof. `o` counts from the middle, -0.5 to 0.5. */
function posts(kit: Kit, { x, z, w, d }: Block, y0: number, y1: number, across: number[], size = 0.045) {
  for (const o of across) for (const side of [-1, 1]) kit.box([size, y1 - y0, size], [x + o * (w - size), (y0 + y1) / 2, z + side * (d - size) * 0.5], FRAME);
}

/** Front and back piers over the full height, and the four corners. */
function piers(kit: Kit, { x, z, w, d }: Block, y0: number, y1: number, items: Array<[number, number]>, depth: number, paint = FRAME) {
  for (const [o, width] of items) for (const side of [-1, 1]) kit.box([width, y1 - y0, depth], [x + o * (w - width), (y0 + y1) / 2, z + side * (d / 2)], paint);
}

/** Shangri-La: wide white slab with bands of windows, a dark sign storey and a stepped canopy. */
function shangriLa(kit: Kit) {
  const { x, z, w, d, h } = SHANGRI_LA;
  const body = h - 0.66, sign = h - 0.3;
  const storey = body / 17;
  kit.tower(rect(w - 0.06, d - 0.06), 0, body, { color: '#cfccc4', seed: 21, margin: [0.03, 0.2], floor: storey, bay: 0.1 }, [x, 0, z]);
  for (let k = 1; k <= 17; k++) kit.box([w - 0.02, 0.05, d - 0.02], [x, k * storey, z], FRAME);
  piers(kit, SHANGRI_LA, 0, body, [[-0.5, 0.11], [-0.3, 0.06], [0.37, 0.05], [0.5, 0.09]], 0.07);
  for (const side of [-1, 1]) for (const o of [-0.5, 0, 0.5]) kit.box([0.06, body, 0.09], [x + side * (w / 2), body / 2, z + o * (d - 0.09)], FRAME);

  // Sign storey in a white frame
  kit.tower(rect(w - 0.1, d - 0.1), body, sign, { color: '#28313d', seed: 22, margin: [0.06, 0.04], bright: -1, floor: sign - body, bay: 0.12 }, [x, 0, z]);
  posts(kit, SHANGRI_LA, body, sign, [-0.5, -0.32, 0.5], 0.07);
  kit.box([w + 0.12, 0.045, d + 0.14], [x, sign, z], FRAME);

  // Upper canopy, set to the left
  const top: Block = { x: x - 0.12, z, w: w * 0.74, d: d * 0.72, h: 0 };
  kit.tower(rect(top.w - 0.12, top.d - 0.12), sign, h - 0.05, { color: '#39424e', seed: 23, margin: [0.06, 0.08], floor: 0.24 }, [top.x, 0, z]);
  posts(kit, top, sign, h - 0.05, [-0.5, -0.17, 0.17, 0.5], 0.035);
  kit.box([top.w + 0.16, 0.04, top.d + 0.16], [top.x, h - 0.03, z], FRAME);
  kit.box([top.w - 0.1, 0.03, top.d - 0.1], [top.x, h + 0.005, z], PAINT.concrete);

  // Low wing in front, with a garden on its roof
  const { x: px, z: pz, w: pw, d: pd, h: ph } = SHANGRI_LA_PODIUM;
  const random = createRandom(31);
  kit.tower(rect(pw, pd), 0, ph, { color: '#cfccc4', seed: 24, margin: [0.05, 0.14], bright: 0.5, floor: ph, bay: 0.13 }, [px, 0, pz], PAINT.concrete);
  kit.box([pw + 0.07, 0.045, pd + 0.07], [px, ph, pz], FRAME);
  kit.box([pw * 0.45, 0.04, 0.3], [px + pw * 0.24, 0.2, pz + pd / 2 + 0.05], FRAME);
  for (let i = 0; i < 26; i++) kit.shrub([px + (random() - 0.5) * (pw - 0.14), ph + 0.05, pz + pd / 2 - 0.07 - random() * 0.2], 0.09 + random() * 0.07, 0.8 + random() * 0.5);
}

/** Navy glass tower with pale corners under a wide flat roof. */
function darkTower(kit: Kit) {
  const { x, z, w, d, h } = DARK_TOWER;
  const shoulder = h - 0.36;
  kit.tower(rect(w - 0.04, d - 0.04), 0, shoulder, { color: '#1b2636', seed: 51, margin: [0.045, 0.1] }, [x, 0, z]);
  for (let y = FLOOR * 2; y < shoulder - 0.5; y += FLOOR * 2) kit.box([w - 0.01, 0.018, d - 0.01], [x, y, z], STEEL);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box([0.07, shoulder, 0.07], [x + sx * (w / 2 - 0.025), shoulder / 2, z + sz * (d / 2 - 0.025)], FRAME);
  for (const side of [-1, 1]) kit.box([0.045, shoulder, 0.05], [x - w * 0.3, shoulder / 2, z + side * (d / 2)], FRAME);

  // Plain band with a ring emblem
  kit.box([w * 0.72, 0.4, 0.03], [x + w * 0.09, shoulder - 0.24, z + d / 2], { color: '#2a3850', rough: 0.45, glow: 0.35 });
  kit.solid(new THREE.TorusGeometry(0.062, 0.015, 8, 28), { ...PAINT.white, glow: 1.3 }, [x + w * 0.26, shoulder - 0.22, z + d / 2 + 0.025]);

  // Recessed top storey between white posts, then the overhanging roof
  kit.box([w + 0.08, 0.04, d + 0.08], [x, shoulder, z], FRAME);
  kit.tower(rect(w - 0.24, d - 0.2), shoulder, h - 0.06, { color: '#2a3340', seed: 52, margin: [0.05, 0.08], floor: 0.3, bay: 0.11 }, [x, 0, z]);
  posts(kit, { ...DARK_TOWER, w: w - 0.06, d: d - 0.06 }, shoulder, h - 0.05, [-0.5, -0.34, 0.5]);
  kit.box([w + 0.3, 0.045, d + 0.3], [x, h - 0.05, z], FRAME);
  kit.box([w * 0.74, 0.045, d * 0.72], [x - w * 0.07, h + 0.005, z], PAINT.concrete);

  const { x: ax, z: az, w: aw, d: ad, h: ah } = DARK_ANNEX;
  kit.tower(rect(aw, ad), 0, ah, { color: '#5b636d', seed: 53, margin: [0.05, 0.12], bright: 0.3, floor: ah / 2, bay: 0.12 }, [ax, 0, az], PAINT.concrete);
  for (const y of [ah / 2, ah]) kit.box([aw + 0.05, 0.045, ad + 0.05], [ax, y, az], PALE);
}

/** Slim white twins: blue glass behind upright frames, on a shared podium. */
function whiteTwins(kit: Kit) {
  WHITE_TWINS.forEach((block, i) => {
    const { x, z, w, d, h } = block;
    const roof = h - 0.16;
    kit.tower(rect(w - 0.05, d - 0.05), 0, roof, { color: '#8e9aa6', seed: 41 + i, margin: [0.05, 0.1] }, [x, 0, z]);
    for (let y = FLOOR * 2; y < roof - 0.05; y += FLOOR * 2) kit.box([w - 0.025, 0.018, d - 0.025], [x, y, z], FRAME);
    piers(kit, block, 0, roof, [[-0.5, 0.065], [-0.24, 0.024], [0, 0.05], [0.24, 0.024], [0.5, 0.065]], 0.05);
    for (const side of [-1, 1]) for (const o of [-0.5, 0, 0.5]) kit.box([0.05, roof, 0.05], [x + side * (w / 2), roof / 2, z + o * (d - 0.05)], FRAME);
    kit.box([w + 0.06, 0.06, d + 0.06], [x, roof, z], FRAME);
    kit.box([w * 0.68, 0.1, d * 0.68], [x, roof + 0.07, z], FRAME);
    kit.box([w * 0.34, 0.07, d * 0.4], [x - w * 0.08, roof + 0.145, z], PAINT.concrete);
  });
  const { x, z, w, d, h } = WHITE_PODIUM;
  kit.tower(rect(w, d), 0, h, { color: '#c9c6be', seed: 45, margin: [0.05, 0.14], bright: 0.4, floor: h / 2, bay: 0.13 }, [x, 0, z], PAINT.concrete);
  for (const y of [h / 2, h]) kit.box([w + 0.06, 0.05, d + 0.06], [x, y, z], FRAME);
}

/** Pair of rounded glass towers, their roofs curving down towards each other, with a round entrance between them. */
function roundTwins(kit: Kit) {
  ROUND_TWINS.forEach((block, i) => {
    const { x, z, w, d, h } = block;
    const outer = i ? 1 : -1;
    const outline = oval(w, d, 36);
    const top = (px: number) => h - 0.3 * Math.pow(Math.max(0, 0.5 - (outer * px) / w), 1.8);
    kit.tower(outline, 0, top, { color: '#33465a', seed: 58 + i, margin: [0.05, 0.14] }, [x, 0, z]);
    for (let y = FLOOR; y < h; y += FLOOR) kit.plate(outline, y - 0.012, 0.024, 0.02, { color: '#8593a0', rough: 0.5, metal: 0.3 }, [x, 0, z], top);
    const rim = outline.filter((_, k) => k % 2 === 0).map(([px, pz]) => new THREE.Vector3(px * 1.03, top(px) + 0.008, pz * 1.03));
    kit.line(rim, 0.02, FRAME, [x, 0, z], true, 48);
  });
  const [a, b] = ROUND_TWINS;
  const x = (a.x + b.x) / 2 - 0.12, z = a.z + 0.3;
  const hall = oval(0.42, 0.24, 28);
  kit.tower(hall, 0, 0.3, { color: '#4a5765', seed: 60, margin: [0.05, 0.1], bright: 0.7, floor: 0.3, bay: 0.09 }, [x, 0, z], PAINT.concrete);
  kit.plate(hall, 0.28, 0.035, 0.03, FRAME, [x, 0, z]);
}

export function blocks(kit: Kit) {
  shangriLa(kit);
  darkTower(kit);
  whiteTwins(kit);
  roundTwins(kit);
  lobby(kit, STRAIGHT, 0.26, 0.1, PALE, 62);
}
