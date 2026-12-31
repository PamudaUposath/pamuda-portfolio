import * as THREE from 'three';
import { FLOOR } from './facadeMaterial';
import { PAINT, oval, rounded, type Kit, type Outline, type Paint } from './kit';
import { CURVED_SHORT, CURVED_TALL, RATNADIPA_PODIUM, SKY_BRIDGE, type Block } from './layout';

const EDGE: Paint = { color: '#36465a', rough: 0.45, metal: 0.4 };
/** Pale metal by day, a warm line of light at night. */
const SWEEP: Paint = { color: '#cfc9bd', rough: 0.4, metal: 0.35, glow: 1.5 };
const FIN: Paint = { color: '#b9b4aa', rough: 0.75, glow: 0.12 };

/** Height of the sliced roof: low on the left, rising in a curve to the right. */
export const slicedTop = ({ w, h }: Block, slope: number) => (px: number) => h - slope * Math.pow(Math.max(0, 0.5 - px / w), 1.5);
export const SHORT_SLOPE = 0.42;
/** Plain glass left under the short tower's roof for its name. */
export const SIGN_BAND = 0.34;
const TALL_SLOPE = 0.6;

/** Drop of the diagonal lines per radian around the tower. */
const FALL = 0.72;

/** Dark glass tower on an oval plan, wrapped in parallel lines that all sweep down the same way. */
function ovalTower(kit: Kit, block: Block, slope: number, lines: number, band: number, seed: number) {
  const { x, z, w, d, h } = block;
  const outline = oval(w, d);
  const top = slicedTop(block, slope);
  kit.tower(outline, 0, top, { color: '#26364a', seed, margin: [0.05, 0.1] }, [x, 0, z]);
  for (let y = FLOOR; y < h; y += FLOOR) kit.plate(outline, y - 0.008, 0.016, 0.016, EDGE, [x, 0, z], top);
  const rim = outline.filter((_, i) => i % 2 === 0).map(([px, pz]) => new THREE.Vector3(px * 1.03, top(px) + 0.01, pz * 1.03));
  kit.line(rim, 0.016, SWEEP, [x, 0, z], true, 64);
  for (let i = 0; i < lines; i++) {
    const points: THREE.Vector3[] = [];
    for (let y = h; y > RATNADIPA_PODIUM.h - 0.05; y -= 0.09) {
      const a = (i / lines) * Math.PI * 2 + (h - y) / FALL;
      const px = Math.cos(a) * w * 0.5;
      if (y < top(px) - band) points.push(new THREE.Vector3(px * 1.045, y, -Math.sin(a) * d * 0.5 * 1.045));
    }
    kit.line(points, 0.0105, SWEEP, [x, 0, z], false, points.length);
  }
}

/** Shared base with vertical fins, running from one tower to the other. */
function podium(kit: Kit) {
  const { x, z, w, d, h } = RATNADIPA_PODIUM;
  const turn = Math.atan2(CURVED_SHORT.z - CURVED_TALL.z, CURVED_TALL.x - CURVED_SHORT.x);
  const cos = Math.cos(turn), sin = Math.sin(turn);
  const outline = rounded(w, d, d * 0.42, 8).map(([px, pz]): [number, number] => [px * cos + pz * sin, -px * sin + pz * cos]);
  // Reaches into the ground, which falls away towards the shore
  kit.tower(outline, -0.25, h, { color: '#4b5058', seed: 12, margin: [0.05, 0.06], bright: 0.45, floor: 0.25, bay: 0.14 }, [x, 0, z], PAINT.concrete);
  kit.plate(outline, h - 0.03, 0.05, 0.05, PAINT.concrete, [x, 0, z]);
  kit.plate(outline, h * 0.5, 0.025, 0.025, FIN, [x, 0, z]);
  outline.forEach(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length];
    const length = Math.hypot(bx - ax, bz - az);
    const count = Math.max(1, Math.round(length / 0.075));
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count;
      kit.box([0.022, h + 0.2, 0.035], [x + ax + (bx - ax) * t, h / 2 - 0.12, z + az + (bz - az) * t], FIN, -Math.atan2(bz - az, bx - ax));
    }
  });
}

function skyBridge(kit: Kit) {
  const a = CURVED_SHORT, b = CURVED_TALL;
  const turn = Math.atan2(a.z - b.z, b.x - a.x);
  const length = Math.hypot(b.x - a.x, b.z - a.z) - 0.72;
  const { h, height, depth } = SKY_BRIDGE;
  const x = (a.x + b.x) / 2 + 0.01, z = (a.z + b.z) / 2;
  const half = length / 2, side = depth / 2;
  const walls: Outline = [[half, side], [half, -side], [-half, -side], [-half, side]];
  const turned = walls.map(([px, pz]): [number, number] => [px * Math.cos(turn) + pz * Math.sin(turn), -px * Math.sin(turn) + pz * Math.cos(turn)]);
  kit.tower(turned, h - height / 2, h + height / 2, { color: '#5c87a3', seed: 5, margin: [0.06, 0.08], bright: 0.8, floor: height, bay: 0.09 }, [x, 0, z], PAINT.dark);
  for (const y of [h - height / 2 - 0.02, h + height / 2 + 0.02]) kit.box([length + 0.06, 0.045, depth + 0.06], [x, y, z], EDGE, turn);
  const lift = Math.cos(turn), into = Math.sin(turn);
  for (let i = 0; i <= 6; i++) {
    const along = (i / 6 - 0.5) * length;
    kit.box([0.018, height, 0.018], [x + along * lift + (side + 0.012) * into, h, z - along * into + (side + 0.012) * lift], EDGE, turn);
  }
}

/** ITC Ratnadipa: two sliced glass towers joined by a glass bridge and a finned podium. */
export function curvedTowers(kit: Kit) {
  ovalTower(kit, CURVED_SHORT, SHORT_SLOPE, 9, SIGN_BAND, 31);
  ovalTower(kit, CURVED_TALL, TALL_SLOPE, 9, 0, 32);
  podium(kit);
  skyBridge(kit);
}
