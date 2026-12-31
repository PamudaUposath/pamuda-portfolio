import * as THREE from 'three';
import { createRandom } from '../terrain';
import { BAY, FLOOR } from './facadeMaterial';
import { PAINT as BASE, rect, type Kit, type Paint } from './kit';
import { LEANING, STRAIGHT } from './layout';

/** The pair is floodlit at night. */
const PAINT = { ...BASE, white: { ...BASE.white, glow: 0.2 } };

const { baseX, topX, w, d, h, z, reach } = LEANING;
const FRONT = z + d / 2;
const slope = (topX - baseX) / h;
const leftAt = (y: number) => baseX - w / 2 + slope * y;
/** The leaning front laps over the straight tower, then stops level with it. */
const rightAt = (y: number) => Math.min(baseX + w / 2 + slope * y, reach);

/** Upright neighbour: a white concrete grid with deep-set windows. */
function straightTower(kit: Kit) {
  const { x, z: sz, w: sw, d: sd, h: sh } = STRAIGHT;
  const outline = rect(sw, sd, 0.02);
  kit.tower(outline, 0, sh, { color: '#cfc9be', seed: 61, margin: [0.12, 0.14] }, [x, 0, sz], PAINT.concrete);
  for (let y = FLOOR; y < sh; y += FLOOR) kit.box([sw + 0.05, 0.024, sd + 0.05], [x, y, sz], PAINT.white);
  const bays = Math.round((sw - 0.04) / BAY);
  for (let i = 0; i <= bays; i++) {
    const o = (i / bays - 0.5) * (sw - 0.04);
    const wide = i % 2 ? 0.02 : 0.034;
    for (const side of [-1, 1]) {
      kit.box([wide, sh, 0.05], [x + o, sh / 2, sz + (side * sd) / 2], PAINT.white);
      kit.box([0.05, sh, wide], [x + (side * sw) / 2, sh / 2, sz + o], PAINT.white);
    }
  }
  kit.box([sw + 0.07, 0.07, sd + 0.07], [x, sh + 0.02, sz], PAINT.white);
  kit.box([sw * 0.62, 0.17, sd * 0.7], [x + sw * 0.17, sh + 0.12, sz], PAINT.white);
  kit.box([sw * 0.66, 0.03, sd * 0.74], [x + sw * 0.17, sh + 0.21, sz], PAINT.concrete);
}

/** Body of the leaning tower, its windows slanting with it. */
function leaningBody(kit: Kit) {
  const meet = (reach - baseX - w / 2) / slope;
  const outline: Array<[number, number]> = [[leftAt(0), 0], [rightAt(0), 0], [reach, meet], [reach, h], [leftAt(h), h]];
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const extruded = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
  const body = extruded.index ? extruded.toNonIndexed() : extruded;
  const { position, normal, uv } = body.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i);
    const across = Math.abs(normal.getZ(i)) > 0.5 ? x - slope * y + 10 : position.getZ(i) + 20;
    uv.setXY(i, across / BAY, y / FLOOR);
  }
  body.clearGroups();
  kit.windowed(body, { color: '#4a4f57', seed: 71, margin: [0.05, 0.1] }, [0, 0, z - d / 2]);
}

/** Net of white triangles standing just in front of the glass. */
function triangleNet(kit: Kit) {
  const rows = 26, rise = h / rows;
  const cell = w / 5;
  const front = FRONT + 0.03;
  const net: Paint = { color: '#f3e9d8', rough: 0.7, glow: 0.42 };
  const inside = (x: number, y: number) => x >= leftAt(y) - 0.001 && x <= rightAt(y) + 0.001;
  const node = (row: number, k: number): [number, number] => [leftAt(row * rise) + (k + (row % 2) * 0.5) * cell, row * rise];

  for (let row = 0; row <= rows; row++) {
    const y = row * rise;
    kit.bar([leftAt(y), y, front], [rightAt(y), y, front], 0.022, net, 0.03);
    if (row === rows) break;
    for (let k = -1; k <= 6; k++) {
      const [x, y0] = node(row, k);
      for (const step of [0, 1]) {
        const [x1, y1] = node(row + 1, k + step - (row % 2 ? 0 : 1));
        // Cut diagonals off where they leave the slanting face
        let from = 0, to = 1;
        const steps = 24;
        while (from < 1 && !inside(x + (x1 - x) * from, y0 + (y1 - y0) * from)) from += 1 / steps;
        while (to > from && !inside(x + (x1 - x) * to, y0 + (y1 - y0) * to)) to -= 1 / steps;
        if (to - from < 0.1) continue;
        kit.bar([x + (x1 - x) * from, y0 + (y1 - y0) * from, front], [x + (x1 - x) * to, y0 + (y1 - y0) * to, front], 0.026, net, 0.03);
      }
    }
  }
  // Frame around the face
  const meet = (reach - baseX - w / 2) / slope;
  kit.bar([leftAt(0), 0, front], [leftAt(h), h, front], 0.045, PAINT.white, 0.07);
  kit.bar([rightAt(0), 0, front], [reach, meet, front], 0.045, PAINT.white, 0.07);
  kit.bar([reach, meet, front], [reach, h, front], 0.04, PAINT.white, 0.07);
  kit.bar([leftAt(h), h, front], [reach, h, front], 0.045, PAINT.white, 0.07);
}

/** Planted steps climbing the outer edge, and a garden on the roof. */
function terraces(kit: Kit) {
  const random = createRandom(7);
  const steps = 17;
  for (let i = 1; i <= steps; i++) {
    const y = (i / (steps + 0.6)) * h;
    const x = leftAt(y);
    kit.box([0.26, 0.035, d + 0.02], [x - 0.07, y, z], PAINT.white);
    kit.box([0.012, 0.055, d + 0.02], [x - 0.19, y + 0.035, z], PAINT.concrete);
    kit.box([0.1, 0.008, d * 0.9], [x - 0.08, y - 0.022, z], { ...PAINT.goldLight, glow: 1.3 });
    for (let k = 0; k < 6; k++) {
      kit.shrub([x - 0.12 + random() * 0.05, y + 0.06 + random() * 0.02, z + (k / 5 - 0.5) * (d - 0.08)], 0.1 + random() * 0.06, 0.8 + random() * 0.6);
    }
  }
  const from = leftAt(h) + 0.04, to = STRAIGHT.x - STRAIGHT.w / 2 - 0.03;
  for (let i = 0; i < 16; i++) kit.shrub([from + random() * (to - from), h + 0.05 + random() * 0.04, z + (random() - 0.5) * (d - 0.12)], 0.12 + random() * 0.12, 0.8 + random() * 0.6);
}

/** The signature pair: a latticed tower leaning on a straight one, with an open triangle between them. */
export function leaningTower(kit: Kit) {
  straightTower(kit);
  leaningBody(kit);
  triangleNet(kit);
  terraces(kit);
}
