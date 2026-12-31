import type { Fall } from '../Water';

/**
 * Plan of the Home Island, matched to docs/reference/home-day.png and home-night.png.
 * x runs left to right, z towards the viewer, h is height above the ground (y = 0).
 */
export interface Block {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

/** Land outline: an ellipse, pushed forward so the lagoon has room in front of the skyline. */
export const LAND = { x: -0.7, z: 0.7, rx: 6.8, rz: 4.9, depth: 4.5, tipX: -1.1 };

export const LAGOON = { x: 0, z: 2.4, rx: 4.1, rz: 2.2 };
export const WATERFALL = { x: 0.25, w: 1.7 };

/** Distance from the land's centre to its shore. */
const shoreAt = (angle: number) => 1 / Math.hypot(Math.sin(angle) / LAND.rx, Math.cos(angle) / LAND.rz);

/** Distance from the land's centre to the far bank of the lagoon. */
function bankAt(angle: number) {
  let t = shoreAt(angle);
  while (t > 0 && Math.hypot((LAND.x + Math.sin(angle) * t - LAGOON.x) / LAGOON.rx, (LAND.z + Math.cos(angle) * t - LAGOON.z) / LAGOON.rz) > 1) t -= 0.02;
  return t;
}

const side = (angle: number, width: number): Fall => {
  const lip = shoreAt(angle) + 0.05;
  return { angle, width, run: lip - bankAt(angle) + 0.12, lip };
};

/** The wide fall over the front edge, and a narrow one on either side. All three drain the lagoon. */
export const FALLS: Fall[] = [
  { angle: 0, width: WATERFALL.w, run: 0.9, offset: WATERFALL.x - LAND.x, lip: LAND.rz * Math.sqrt(1 - ((WATERFALL.x - LAND.x) / LAND.rx) ** 2) + 0.05 },
  side(-0.8, 0.7),
  side(0.8, 0.7),
];

// ITC Ratnadipa
export const CURVED_SHORT: Block = { x: -6.35, z: -0.35, w: 0.98, d: 0.86, h: 3.43 };
export const CURVED_TALL: Block = { x: -5.22, z: -0.85, w: 1.08, d: 0.94, h: 5.44 };
export const SKY_BRIDGE = { h: 2.02, height: 0.26, depth: 0.3 };
/** `w` runs along the line between the two towers. */
export const RATNADIPA_PODIUM: Block = { x: -5.76, z: -0.58, w: 2.42, d: 1.16, h: 0.5 };

// City of Dreams (Cinnamon Life), its podium towards the lagoon
export const DREAMS: Block = { x: -3.8, z: -0.62, w: 1.66, d: 0.8, h: 2.9 };
export const DREAMS_PODIUM: Block = { x: -3.8, z: 0.2, w: 1.76, d: 0.86, h: 0.56 };

export const SHANGRI_LA: Block = { x: -2.26, z: -1.0, w: 1.46, d: 0.8, h: 3.54 };
export const SHANGRI_LA_PODIUM: Block = { x: -1.86, z: -0.42, w: 1.36, d: 0.44, h: 0.3 };

export const DARK_TOWER: Block = { x: -1.2, z: -2.6, w: 1.4, d: 0.8, h: 4.35 };
export const DARK_ANNEX: Block = { x: -0.28, z: -2.8, w: 0.86, d: 0.56, h: 0.62 };

export const LOTUS = { x: 0.24, z: -1.5, h: 8.16, podium: 0.95 };

export const WHITE_TWINS: Block[] = [
  { x: 0.9, z: -3.0, w: 0.6, d: 0.56, h: 4.24 },
  { x: 1.6, z: -3.0, w: 0.6, d: 0.56, h: 4.24 },
];
export const WHITE_PODIUM: Block = { x: 1.27, z: -2.88, w: 1.6, d: 0.86, h: 0.5 };

/** Stand behind the foot of the leaning tower, clear of it. */
export const ROUND_TWINS: Block[] = [
  { x: 1.8, z: -1.98, w: 0.5, d: 0.48, h: 2.83 },
  { x: 2.33, z: -1.98, w: 0.5, d: 0.48, h: 2.83 },
];

export const STRAIGHT: Block = { x: 4.4, z: -1.1, w: 0.85, d: 0.85, h: 5.2 };
/** Leans right until it meets the straight tower, leaving a triangular opening underneath. */
export const LEANING = { baseX: 2.7, topX: 4.0, z: -1.02, w: 0.85, d: 0.78, h: 4.8, reach: 4.25 };
