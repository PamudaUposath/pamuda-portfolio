import * as THREE from 'three';
import { createRandom, type Basin, type IslandTerrain } from './terrain';

type Random = () => number;
/** Atlas region: left, top, right, bottom, in texture space (row 0 at v = 0). */
type Cell = [number, number, number, number];

const SIZE = 1024;
const LEAVES: Cell = [0.005, 0.005, 0.495, 0.495];
const GRASS: Cell = [0.505, 0.005, 0.995, 0.495];
const FROND: Cell = [0.005, 0.505, 0.495, 0.745];
const VINE: Cell = [0.505, 0.505, 0.745, 0.995];
const BARK: Cell = [0.76, 0.51, 0.99, 0.99];

function leaf(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, length: number, width: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.45, -width, length, 0);
  ctx.quadraticCurveTo(length * 0.45, width, 0, 0);
  ctx.fill();
  ctx.restore();
}

const green = (hue: number, lightness: number, saturation = 38) => `hsl(${hue} ${saturation}% ${lightness}%)`;

/** Leaves, grass, a palm frond, vines and bark, painted once so nothing has to be downloaded. */
export function createFoliageTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const random = createRandom(11);

  // Broadleaf cluster: dark leaves behind, bright ones in front
  for (let i = 0; i < 210; i++) {
    const front = i / 210;
    const a = random() * 6.283;
    const r = Math.sqrt(random()) * 185;
    leaf(ctx, 256 + Math.cos(a) * r, 256 + Math.sin(a) * r, a + (random() - 0.5) * 2, 40 + random() * 26, 11 + random() * 5, green(82 + random() * 24, 17 + front * 22 + random() * 8));
  }

  // Grass tuft
  for (let i = 0; i < 54; i++) {
    const x = 768 + (random() - 0.5) * 190;
    const tall = 190 + random() * 270;
    const lean = (x - 768) * (0.5 + random() * 1.1) + (random() - 0.5) * 60;
    const shade = ctx.createLinearGradient(0, 506, 0, 506 - tall);
    shade.addColorStop(0, green(88, 16));
    shade.addColorStop(1, green(70 + random() * 22, 36 + random() * 14, 42));
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(x - 6, 508);
    ctx.quadraticCurveTo(x, 508 - tall * 0.6, x + lean, 508 - tall);
    ctx.quadraticCurveTo(x + 9, 508 - tall * 0.55, x + 6, 508);
    ctx.fill();
  }

  // Palm frond, stem along x, leaflets swept towards the tip
  for (let i = 0; i < 62; i++) {
    const t = i / 61;
    const x = 12 + t * 440;
    const reach = 118 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.86)) + 12;
    for (const side of [-1, 1]) {
      const swept = side * (1.12 - t * 0.55 + random() * 0.12);
      leaf(ctx, x, 640, swept, reach / Math.sin(Math.abs(swept)), 7, green(80 + random() * 16, 22 + random() * 14 + t * 6, 42));
    }
  }
  ctx.strokeStyle = green(66, 40, 36);
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(6, 640);
  ctx.lineTo(470, 640);
  ctx.stroke();

  // Hanging vines
  for (let strand = 0; strand < 9; strand++) {
    let x = 540 + strand * 24 + random() * 10;
    const length = 180 + random() * 310;
    for (let y = 0; y < length; y += 9) {
      x += (random() - 0.5) * 6;
      const small = 1 - (y / length) * 0.45;
      leaf(ctx, x, 518 + y, 1.57 + (random() - 0.5) * 2.6, 36 * small, 13 * small, green(84 + random() * 20, 26 + random() * 20));
    }
  }

  // Bark: ringed, fibrous
  ctx.fillStyle = 'hsl(28 22% 34%)';
  ctx.fillRect(774, 512, 250, 512);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `hsl(${24 + random() * 12} 20% ${18 + random() * 30}% / 0.5)`;
    ctx.fillRect(774 + random() * 250, 512 + random() * 512, 3 + random() * 4, 10 + random() * 46);
  }
  for (let y = 516; y < 1024; y += 26) {
    ctx.fillStyle = 'hsl(26 24% 16% / 0.6)';
    ctx.fillRect(774, y + random() * 6, 250, 5);
  }

  // Give clear pixels a leaf colour: black there would draw dark rims around distant leaves
  const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 8) {
      data[i] = 66;
      data[i + 1] = 84;
      data[i + 2] = 40;
      data[i + 3] = 0;
    }
  }
  const texture = new THREE.DataTexture(new Uint8Array(data.buffer), SIZE, SIZE);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** Strength of the breeze; 0 when the visitor prefers reduced motion. */
const windUniforms = { time: { value: 0 }, wind: { value: 1 } };

export function updateWind(time: number, strength: number) {
  windUniforms.time.value = time;
  windUniforms.wind.value = strength;
}

export function createFoliageMaterial(map: THREE.Texture) {
  const material = new THREE.MeshStandardMaterial({ map, alphaTest: 0.38, side: THREE.DoubleSide, vertexColors: true, roughness: 0.82, envMapIntensity: 0.7 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = windUniforms.time;
    shader.uniforms.wind = windUniforms.wind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float sway;\nuniform float time;\nuniform float wind;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        float gust = 0.65 + 0.35 * sin(time * 0.37 + position.x * 0.25);
        vec3 rooted = position;
        #ifdef USE_INSTANCING
        rooted += instanceMatrix[3].xyz;
        #endif
        float phase = rooted.x * 1.7 + rooted.z * 1.3;
        transformed.x += (sin(time * 1.5 + phase) + 0.35 * sin(time * 4.1 + phase * 2.3)) * sway * gust * wind;
        transformed.z += (cos(time * 1.2 + phase * 1.4) + 0.3 * sin(time * 3.6 + phase)) * sway * gust * wind * 0.7;`
      );
    // Cards keep the rounded normal of their crown on both faces, so a tree shades as one volume
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;'
    );
  };
  return material;
}

/** Collects the plants of one mesh. */
export class PlantBuilder {
  position: number[] = [];
  normal: number[] = [];
  uv: number[] = [];
  color: number[] = [];
  sway: number[] = [];
  index: number[] = [];

  vertex(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, c: THREE.Color, sway: number) {
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    this.uv.push(u, v);
    this.color.push(c.r, c.g, c.b);
    this.sway.push(sway);
    return this.position.length / 3 - 1;
  }

  /** Two triangles; vertices given as (left bottom, right bottom, left top, right top). */
  quad(a: number, b: number, c: number, d: number) {
    this.index.push(a, b, c, c, b, d);
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    geometry.setAttribute('sway', new THREE.Float32BufferAttribute(this.sway, 1));
    geometry.setIndex(this.index);
    return geometry;
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const p = new THREE.Vector3();
const n = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3();

/** Flat card with a given facing; `normalAt` lets a whole crown share rounded shading. */
function card(b: PlantBuilder, center: THREE.Vector3, facing: THREE.Vector3, roll: number, w: number, h: number, cell: Cell, color: THREE.Color, sway: [number, number], normalAt?: (v: THREE.Vector3) => THREE.Vector3) {
  right.crossVectors(Math.abs(facing.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : UP, facing).normalize();
  up.crossVectors(facing, right).normalize();
  const c = Math.cos(roll), s = Math.sin(roll);
  const rx = right.clone().multiplyScalar(c).addScaledVector(up, s);
  const ry = up.clone().multiplyScalar(c).addScaledVector(right, -s);
  const corner = (i: number, j: number) => {
    p.copy(center).addScaledVector(rx, (i - 0.5) * w).addScaledVector(ry, (j - 0.5) * h);
    const normal = normalAt ? normalAt(p) : facing;
    return b.vertex(p, normal, i ? cell[2] : cell[0], j ? cell[1] : cell[3], color, sway[j]);
  };
  b.quad(corner(0, 0), corner(1, 0), corner(0, 1), corner(1, 1));
}

/** Tapered tube along a curve. */
function trunk(b: PlantBuilder, path: (t: number) => THREE.Vector3, segments: number, sides: number, r0: number, r1: number, color: THREE.Color, swayTop: number) {
  const rows: number[][] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const at = path(t);
    const r = THREE.MathUtils.lerp(r0, r1, t) * (i === 0 ? 1.45 : 1);
    rows.push(
      Array.from({ length: sides + 1 }, (_, k) => {
        const a = (k / sides) * Math.PI * 2;
        n.set(Math.cos(a), 0, Math.sin(a));
        p.copy(at).addScaledVector(n, r);
        return b.vertex(p, n, THREE.MathUtils.lerp(BARK[0], BARK[2], k / sides), THREE.MathUtils.lerp(BARK[1], BARK[3], t), color, swayTop * t * t);
      })
    );
  }
  for (let i = 0; i < segments; i++) for (let k = 0; k < sides; k++) b.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k], rows[i + 1][k + 1]);
}

const tint = (random: Random, hue: number, lightness: number) =>
  new THREE.Color().setHSL(hue + (random() - 0.5) * 0.07, 0.3, lightness + random() * 0.16);

function tree(b: PlantBuilder, base: THREE.Vector3, height: number, random: Random) {
  const lean = new THREE.Vector3((random() - 0.5) * 0.3, 0, (random() - 0.5) * 0.3).multiplyScalar(height);
  const path = (t: number) => base.clone().add(new THREE.Vector3(lean.x * t * t, height * 0.72 * t - 0.05, lean.z * t * t));
  trunk(b, path, 3, 5, height * 0.045, height * 0.025, new THREE.Color('#b9a48e'), 0.008);
  const crown = path(1);
  const radius = height * (0.34 + random() * 0.08);
  const squash = 0.72 + random() * 0.25;
  const hue = 0.24 + random() * 0.06;
  const lightness = 0.6 + random() * 0.16;
  const inner = new THREE.Vector3();
  const normalAt = (v: THREE.Vector3) => inner.copy(v).sub(crown).setY((v.y - crown.y) * 1.2 + radius * 0.3).normalize();
  // A few lobes make an uneven silhouette
  const lobes = Array.from({ length: 4 }, () => new THREE.Vector3((random() - 0.5) * 1.1, (random() - 0.3) * 0.7, (random() - 0.5) * 1.1).multiplyScalar(radius));
  for (let i = 0; i < 40; i++) {
    const dir = new THREE.Vector3(random() - 0.5, random() * 0.95 - 0.35, random() - 0.5).normalize();
    const center = crown.clone().add(lobes[i % 4]).addScaledVector(dir, radius * (0.35 + random() * 0.4));
    center.y = crown.y + (center.y - crown.y) * squash;
    const depth = THREE.MathUtils.clamp((center.y - crown.y) / radius, -0.6, 0.8);
    const color = tint(random, hue, lightness).multiplyScalar(0.98 + depth * 0.42);
    card(b, center, dir, random() * 6.28, radius * 1.15, radius * 1.15, LEAVES, color, [0.018, 0.026], normalAt);
  }
}

export function palm(b: PlantBuilder, base: THREE.Vector3, height: number, random: Random) {
  const a = random() * 6.283;
  const bend = height * (0.16 + random() * 0.2);
  const path = (t: number) => base.clone().add(new THREE.Vector3(Math.cos(a) * bend * t * t, height * t - 0.06, Math.sin(a) * bend * t * t));
  trunk(b, path, 8, 6, height * 0.034, height * 0.02, new THREE.Color('#cdbba6'), 0.035);
  const crown = path(1);
  const fronds = 13;
  const color = new THREE.Color();
  for (let i = 0; i < fronds; i++) {
    const heading = (i / fronds) * 6.283 * 2.0 + random() * 0.5;
    const layer = i / fronds; // young fronds stand up, old ones hang
    const rise = 0.95 - layer * 1.15;
    const length = height * (0.44 + random() * 0.16);
    const droop = 0.55 + layer * 0.35 + random() * 0.15;
    color.setHSL(0.245 - layer * 0.04, 0.32, 0.8 - layer * 0.2 + random() * 0.08);
    const out = new THREE.Vector3(Math.cos(heading), 0, Math.sin(heading));
    const across = new THREE.Vector3(-out.z, 0, out.x);
    const rows: number[][] = [];
    const steps = 7;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const mid = crown.clone().addScaledVector(out, length * Math.cos(rise) * t).addScaledVector(UP, length * (Math.sin(rise) * t - droop * t * t));
      const width = length * 0.27;
      const u = THREE.MathUtils.lerp(FROND[0], FROND[2], t);
      n.copy(UP).addScaledVector(out, 0.35 * t).normalize();
      const sway = 0.03 + 0.05 * t * t;
      rows.push(
        [-1, 0, 1].map((side) => {
          // Leaflets fold down from the stem
          p.copy(mid).addScaledVector(across, side * width).addScaledVector(UP, -Math.abs(side) * width * 0.55);
          return b.vertex(p, n, u, THREE.MathUtils.lerp(FROND[1], FROND[3], (side + 1) / 2), color, sway);
        })
      );
    }
    for (let k = 0; k < steps; k++) for (const s of [0, 1]) b.quad(rows[k][s], rows[k][s + 1], rows[k + 1][s], rows[k + 1][s + 1]);
  }
}

export function shrub(b: PlantBuilder, base: THREE.Vector3, size: number, random: Random) {
  const hue = 0.23 + random() * 0.08;
  const lightness = 0.55 + random() * 0.2;
  const v = new THREE.Vector3();
  const normalAt = (at: THREE.Vector3) => v.copy(at).sub(base).setY(at.y - base.y + size * 0.4).normalize();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + random();
    const dir = new THREE.Vector3(Math.cos(a), 0.35 + random() * 0.7, Math.sin(a)).normalize();
    const center = base.clone().addScaledVector(dir, size * 0.42);
    card(b, center, dir, random() * 6.28, size, size, LEAVES, tint(random, hue, lightness).multiplyScalar(0.7 + dir.y * 0.4), [0.006, 0.01], normalAt);
  }
}

export function tuft(b: PlantBuilder, base: THREE.Vector3, size: number, random: Random) {
  const a = random() * 3.14;
  const color = tint(random, 0.21, 0.86);
  for (const turn of [0, 1.57]) {
    const facing = new THREE.Vector3(Math.cos(a + turn), 0, Math.sin(a + turn));
    card(b, base.clone().setY(base.y + size * 0.44), facing, 0, size * 1.1, size, GRASS, color, [0, size * 0.09], () => UP);
  }
}

/** Strand hanging from a rim, facing `out`. */
export function vine(b: PlantBuilder, at: THREE.Vector3, out: THREE.Vector3, width: number, long: number, random: Random) {
  card(b, at, out, (random() - 0.5) * 0.2, width, long, VINE, tint(random, 0.24, 0.8), [0.015, 0]);
}

export interface PlantingPlan {
  seed: number;
  radius: number;
  palms: number;
  trees: number;
  shrubs: number;
  tufts: number;
  /** Size of the plants relative to the buildings around them. */
  scale: number;
  basin?: Basin;
  /** Where nothing may grow, such as under buildings. */
  isBuilt: (x: number, z: number) => boolean;
}

/**
 * Everything that grows on one island as a single mesh, most important plants first,
 * so lower quality levels can simply draw less of it.
 */
export function createPlanting(plan: PlantingPlan, terrain: IslandTerrain, streamAt: (x: number, z: number) => boolean) {
  const { seed, radius, basin, scale, isBuilt } = plan;
  const random = createRandom(seed + 101);
  const b = new PlantBuilder();

  /** `front` keeps that many radians either side of +z free, so tall plants never hide a landmark. */
  const spot = (from: number, to: number, clearance: number, front: number) => {
    for (let attempt = 0; attempt < 30; attempt++) {
      const angle = front + random() * (Math.PI * 2 - front * 2);
      const r = terrain.coast(angle) * Math.sqrt(THREE.MathUtils.lerp(from * from, to * to, random()));
      const x = Math.sin(angle) * r, z = Math.cos(angle) * r;
      if (isBuilt(x, z) || streamAt(x, z)) continue;
      if (basin && Math.hypot(x - basin.x, z - basin.z) < basin.radius * 1.12 + clearance) continue;
      return new THREE.Vector3(x, terrain.height(x, z), z);
    }
    return null;
  };
  const scatter = (count: number, from: number, to: number, clearance: number, front: number, grow: (at: THREE.Vector3) => void) => {
    for (let i = 0; i < count; i++) {
      const at = spot(from, to, clearance, front);
      if (at) grow(at);
    }
  };

  scatter(plan.palms, 0.68, 0.9, 0.1, 0.95, (at) => palm(b, at, (1.35 + random() * 0.9) * scale, random));
  scatter(plan.trees, 0.74, 0.9, 0.3, 0.75, (at) => tree(b, at, (0.75 + random() * 0.65) * scale, random));

  // Greenery spilling over the rim
  const vines = Math.round(radius * 9);
  for (let i = 0; i < vines; i++) {
    const angle = ((i + random()) / vines) * Math.PI * 2;
    if (terrain.nearFall(angle) > 0.05 || random() < 0.25) continue;
    const r = terrain.coast(angle);
    const out = new THREE.Vector3(Math.sin(angle), 0.12, Math.cos(angle)).normalize();
    const long = 0.5 + random() * 0.9;
    const top = terrain.height(out.x * r, out.z * r);
    const at = new THREE.Vector3(Math.sin(angle) * (r + 0.05), top - long * 0.42, Math.cos(angle) * (r + 0.05));
    vine(b, at, out, 0.5 + random() * 0.4, long, random);
  }
  const essentials = b.index.length;

  scatter(plan.shrubs, 0.62, 0.97, 0.0, 0, (at) => shrub(b, at, (0.2 + random() * 0.26) * scale, random));
  scatter(plan.tufts, 0.2, 0.96, -0.05, 0, (at) => tuft(b, at, (0.1 + random() * 0.14) * scale, random));

  const geometry = b.build();
  geometry.userData = { essentials, total: b.index.length };
  return geometry;
}
