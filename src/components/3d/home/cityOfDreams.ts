import * as THREE from 'three';
import { createRandom } from '../terrain';
import { PAINT, rect, rounded, type Kit, type Paint } from './kit';
import { DREAMS, DREAMS_PODIUM, type Block } from './layout';

const LINES: Paint = { color: '#d3dbe0', rough: 0.4, metal: 0.25, glow: 0.42 };
const STONE: Paint = { color: '#8a6f50', rough: 0.8, glow: 0.2 };
const LOUVRE: Paint = { color: '#e4ddcf', rough: 0.7, glow: 0.16 };
const RECESS: Paint = { color: '#232a30', rough: 0.6 };
const GLASS = '#2b4a52';

/** The podium's front carries the name. */
export const DREAMS_SIGN = { x: DREAMS_PODIUM.x - 0.13, y: DREAMS_PODIUM.h * 0.56, z: DREAMS_PODIUM.z + DREAMS_PODIUM.d / 2 + 0.012 };

/** Maze of light metal lines over the four walls of a glass volume, drawn on a square grid. */
function maze(kit: Kit, { x, z, w, d }: Block, y0: number, y1: number, seed: number) {
  const random = createRandom(seed);
  const cell = 0.115, t = 0.013;
  const rows = Math.round((y1 - y0) / cell), step = (y1 - y0) / rows;
  for (const [length, across, side] of [[w, d, 1], [w, d, -1], [d, w, 1], [d, w, -1]] as const) {
    const alongX = length === w && across === d;
    const cols = Math.max(2, Math.round(length / cell)), pitch = length / cols;
    const line = (u: number, v: number, du: number, dv: number) => {
      const o = (u + du / 2) * pitch - length / 2, y = y0 + (v + dv / 2) * step, face = side * (across / 2 + 0.004);
      const run = du * pitch + t, rise = dv * step + t;
      kit.box(alongX ? [run, rise, 0.02] : [0.02, rise, run], alongX ? [x + o, y, z + face] : [x + face, y, z + o], LINES);
    };
    // Hooks: along, then up or down, like the real facade
    for (let n = 0; n < (cols * rows) / 7; n++) {
      const u = Math.floor(random() * cols), v = Math.floor(random() * rows);
      const du = Math.min(cols - u, 1 + Math.floor(random() * 4)), dv = Math.min(rows - v, 1 + Math.floor(random() * 4));
      line(u, v, du, 0);
      line(random() < 0.5 ? u : u + du, v, 0, dv);
    }
    line(0, rows, cols, 0);
    line(0, 0, 0, rows);
    line(cols, 0, 0, rows);
  }
}

/** Glass volume between two heights, its middle `dx` and `dz` away from the building's. */
function volume(kit: Kit, dx: number, dz: number, w: number, d: number, y0: number, y1: number, seed: number) {
  const block: Block = { x: DREAMS.x + dx, z: DREAMS.z + dz, w, d, h: y1 };
  kit.tower(rect(w, d, 0.02), y0, y1, { color: GLASS, seed, margin: [0.05, 0.1] }, [block.x, 0, block.z], PAINT.dark);
  maze(kit, block, y0, y1, seed);
}

/** City of Dreams: stepped glass massif in a net of lines, a glass box on one leaning column, and a stone podium by the lagoon. */
export function cityOfDreams(kit: Kit) {
  const { x, z, h } = DREAMS;
  // Two shoulders and a higher crown, all of different depth, around a dark recess
  volume(kit, -0.55, 0.02, 0.6, 0.66, 0, h * 0.74, 71);
  volume(kit, 0.52, 0.06, 0.66, 0.74, 0, h * 0.82, 72);
  volume(kit, -0.04, -0.1, 0.52, 0.52, 0, h * 0.8, 73);
  volume(kit, -0.02, -0.02, 1.16, 0.6, h * 0.76, h * 0.92, 74);
  volume(kit, 0.02, -0.06, 0.74, 0.5, h * 0.92, h, 75);

  // Podium: rounded stone base with louvred parking levels at its right end
  const { x: px, z: pz, w, d, h: ph } = DREAMS_PODIUM;
  const base = rounded(w, d, 0.2);
  kit.tower(base, 0, ph, { color: STONE.color, seed: 76, margin: [0.5, 0.5], bright: -1 }, [px, 0, pz], PAINT.concrete);
  kit.plate(base, ph - 0.01, 0.04, 0.025, LOUVRE, [px, 0, pz]);
  for (let i = 0; i < 4; i++) {
    const y = 0.09 + i * 0.12;
    kit.box([0.2, 0.05, 0.02], [px + w / 2 - 0.3, y, pz + d / 2], RECESS);
    kit.box([0.02, 0.05, d * 0.5], [px + w / 2, y, pz], RECESS);
  }

  // Upper stone box with slanted openings, and the pool on its roof
  const box = { x: px + 0.45, z: pz + 0.08, w: 0.66, d: 0.44, y0: ph + 0.03, y1: ph + 0.3 };
  kit.tower(rect(box.w, box.d, 0.02), box.y0, box.y1, { color: LOUVRE.color, seed: 77, margin: [0.5, 0.5], bright: -1 }, [box.x, 0, box.z], PAINT.concrete);
  for (let i = 0; i < 9; i++) {
    const cx = box.x - 0.27 + i * 0.068, cy = box.y0 + 0.1 + (i % 3) * 0.045, front = box.z + box.d / 2 + 0.004;
    kit.bar([cx - 0.016, cy, front], [cx + 0.016, cy + 0.055, front], 0.02, RECESS, 0.012);
  }
  kit.box([box.w - 0.14, 0.016, box.d - 0.16], [box.x, box.y1 + 0.006, box.z], { color: '#2fb4c4', rough: 0.15, glow: 0.5 });

  // Glass pavilion on the left of the terrace
  const hall: Block = { x: px - 0.55, z: pz + 0.02, w: 0.5, d: 0.46, h: ph + 0.24 };
  kit.tower(rect(hall.w, hall.d, 0.08), ph, hall.h, { color: '#46606a', seed: 78, margin: [0.06, 0.08], bright: 0.4, floor: 0.12 }, [hall.x, 0, hall.z], PAINT.dark);
  kit.box([hall.w + 0.05, 0.025, hall.d + 0.05], [hall.x, hall.h, hall.z], LINES);

  // The glass box above the terrace, carried by one leaning white column
  const cube: Block = { x: x - 0.12, z: z + 0.5, w: 0.46, d: 0.5, h: h * 0.72 };
  const under = h * 0.55;
  kit.tower(rect(cube.w, cube.d, 0.02), under, cube.h, { color: GLASS, seed: 79, margin: [0.05, 0.1], bright: 0.25 }, [cube.x, 0, cube.z], PAINT.dark);
  maze(kit, cube, under, cube.h, 79);
  kit.box([cube.w + 0.03, 0.03, cube.d + 0.03], [cube.x, under, cube.z], LINES);
  kit.bar([cube.x + 0.07, ph, cube.z + 0.15], [cube.x, under, cube.z + 0.12], 0.085, PAINT.white, 0.11);
}
