import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Fall } from './Water';

/** Small seeded generator, so every island looks the same on every visit. */
export function createRandom(seed: number) {
  let state = (seed * 2654435761) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const { lerp, smoothstep } = THREE.MathUtils;

const hash = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Value noise, -1 to 1. */
export function noise(x: number, y: number, z: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t);
  const fx = s(x - ix), fy = s(y - iy), fz = s(z - iz);
  const plane = (k: number) =>
    lerp(
      lerp(hash(ix, iy, k), hash(ix + 1, iy, k), fx),
      lerp(hash(ix, iy + 1, k), hash(ix + 1, iy + 1, k), fx),
      fy
    );
  return lerp(plane(iz), plane(iz + 1), fz) * 2 - 1;
}

export const fbm = (x: number, y: number, z: number) =>
  noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.15;

export interface Basin {
  x: number;
  z: number;
  radius: number;
}

export interface IslandShape {
  seed: number;
  radius: number;
  /** Height of the flat, buildable ground. */
  ground: number;
  /** How far the rock hangs below the ground. */
  depth: number;
  falls: Fall[];
  basin?: Basin;
}

/** Terrain functions of one island, shared by its mesh and by everything planted on it. */
export function createIslandTerrain({ seed, radius, ground, depth, falls, basin }: IslandShape) {
  const s = seed * 17.3;

  /** 1 next to a waterfall, where the rim must stay level and round. */
  const nearFall = (angle: number) => {
    let near = 0;
    for (const fall of falls) {
      const d = Math.abs(Math.atan2(Math.sin(angle - fall.angle), Math.cos(angle - fall.angle))) * radius;
      near = Math.max(near, 1 - smoothstep(d, fall.width * 0.55, fall.width * 0.55 + 1.1));
    }
    return near;
  };

  /** Distance from the centre to the coastline. `angle` is measured around y from +z. */
  const coast = (angle: number) => {
    const x = Math.sin(angle), z = Math.cos(angle);
    const wobble = noise(x * 1.3 + s, z * 1.3, s) * 0.11 + noise(x * 3.4 + s, z * 3.4, s) * 0.055 + noise(x * 8 + s, z * 8, s) * 0.022;
    return radius * (1 + wobble * (1 - nearFall(angle)));
  };

  const height = (x: number, z: number) => {
    const r = Math.hypot(x, z);
    const angle = Math.atan2(x, z);
    const t = r / coast(angle);
    const level = nearFall(angle);
    const hills = Math.max(0, noise(x * 0.75 + s, z * 0.75, s + 9) + 0.25) * 0.42 * smoothstep(t, 0.68, 0.84);
    const rough = noise(x * 2.6 + s, z * 2.6, s) * 0.035 * smoothstep(t, 0.5, 0.8);
    const edge = smoothstep(t, 0.88, 1.0);
    let y = ground + (hills * (1 - edge) + rough - edge * edge * 0.3) * (1 - level);
    // Shallow bed for each stream
    for (const fall of falls) {
      const along = x * Math.sin(fall.angle) + z * Math.cos(fall.angle);
      if (along < radius - fall.run) continue;
      const across = Math.abs(x * Math.cos(fall.angle) - z * Math.sin(fall.angle));
      y -= 0.1 * (1 - smoothstep(across, fall.width * 0.32, fall.width * 0.62));
    }
    if (basin) {
      const d = Math.hypot(x - basin.x, z - basin.z) / basin.radius + noise(x * 0.9 + s, z * 0.9, 3) * 0.05;
      y -= 0.75 * (1 - smoothstep(d, 0.45, 1.06));
    }
    return y;
  };

  return { coast, height, nearFall };
}

export type IslandTerrain = ReturnType<typeof createIslandTerrain>;

/** Profile of the hanging rock: share of the coast radius left at depth `v` (0 = rim, 1 = tip). */
const taper = (v: number) => (1 - 0.52 * smoothstep(v, 0.05, 0.6)) * Math.pow(Math.max(0, 1 - v * v), 0.62);

function setAttributes(geometry: THREE.BufferGeometry, shade: Float32Array, rocky: Float32Array) {
  geometry.setAttribute('shade', new THREE.BufferAttribute(shade, 1));
  geometry.setAttribute('rocky', new THREE.BufferAttribute(rocky, 1));
  return geometry;
}

/** One closed skin: lawn from the centre out, over the rim, down the strata to the hanging tip. */
function createSkin(shape: IslandShape, terrain: IslandTerrain) {
  const { seed, radius, ground, depth } = shape;
  const s = seed * 17.3;
  const around = Math.round(56 + radius * 10);
  const topRings = Math.round(12 + radius * 2.4);
  const sideRings = Math.round(26 + radius * 3);
  const rows = topRings + sideRings;
  const positions = new Float32Array((rows * around + 2) * 3);
  const shade = new Float32Array(rows * around + 2).fill(1);
  const rocky = new Float32Array(rows * around + 2);
  const index: number[] = [];
  const at = (row: number, i: number) => 1 + row * around + (i % around);
  const tip = rows * around + 1;

  positions.set([0, terrain.height(0, 0), 0], 0);
  for (let i = 0; i < around; i++) {
    const angle = (i / around) * Math.PI * 2;
    const sx = Math.sin(angle), sz = Math.cos(angle);
    const rim = terrain.coast(angle);
    const calm = terrain.nearFall(angle);

    for (let row = 0; row < topRings; row++) {
      // Closer together towards the rim, where the ground rolls over
      const t = 1 - Math.pow(1 - (row + 1) / topRings, 1.25);
      const x = sx * rim * t, z = sz * rim * t;
      positions.set([x, terrain.height(x, z), z], at(row, i) * 3);
    }

    const rimY = terrain.height(sx * rim, sz * rim);
    // The rock reaches different depths around the island, so the underside is not a cone
    const reach = depth * (0.86 + 0.2 * noise(sx * 1.7 + s, sz * 1.7, s + 4));
    for (let row = 0; row < sideRings; row++) {
      const v = (row + 1) / (sideRings + 1);
      const drop = Math.pow(v, 1.15);
      const y = rimY - drop * reach;
      // Strata: ledges at irregular heights, cut by vertical buttresses
      const layer = y * 2.1 + noise(sx * 1.2 + s, y * 0.5, sz * 1.2) * 0.9;
      const step = layer - Math.floor(layer);
      const ledge = 0.5 - step + smoothstep(step, 0.72, 1);
      const buttress = 1 - Math.abs(noise(sx * 3.6 + s, y * 0.22, sz * 3.6)) * 2;
      const crag = fbm(sx * 5 + s, y * 1.1, sz * 5);
      const onset = smoothstep(v, 0.0, 0.1) * (1 - calm * (1 - smoothstep(v, 0.3, 0.6)));
      const relief = (ledge * 0.09 + buttress * 0.12 + crag * 0.15) * onset * (1 - 0.45 * (1 - smoothstep(v, 0.05, 0.3)));
      const r = rim * taper(drop) * (1 + relief);
      const lean = drop * drop * radius * 0.16;
      const p = at(topRings + row, i);
      positions.set([sx * r + Math.sin(s) * lean, y + noise(sx * 4 + s, v * 9, sz * 4) * 0.12 * onset, sz * r + Math.cos(s) * lean], p * 3);
      shade[p] = THREE.MathUtils.clamp(0.82 + relief * 1.9 - drop * 0.28, 0.32, 1.1);
      rocky[p] = 0;
    }

    for (let row = 0; row < rows - 1; row++) {
      const a = at(row, i), b = at(row, i + 1), c = at(row + 1, i), d = at(row + 1, i + 1);
      index.push(a, c, b, b, c, d);
    }
    index.push(0, at(0, i), at(0, i + 1), at(rows - 1, i), tip, at(rows - 1, i + 1));
  }
  positions.set([Math.sin(s) * radius * 0.16, ground - depth * 0.98, Math.cos(s) * radius * 0.16], tip * 3);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return setAttributes(geometry, shade, rocky);
}

/** A boulder: a sphere pushed around by noise, with a few planed faces. */
export function createBoulder(size: number, seed: number, detail: number) {
  const ball = new THREE.IcosahedronGeometry(1, detail);
  ball.deleteAttribute('uv');
  ball.deleteAttribute('normal');
  const source = mergeVertices(ball);
  const { position } = source.attributes as Record<string, THREE.BufferAttribute>;
  const v = new THREE.Vector3();
  const shade = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const n = fbm(v.x * 1.3 + seed, v.y * 1.3, v.z * 1.3);
    const plane = Math.min(1, 0.82 / Math.max(Math.abs(v.x), Math.abs(v.y) * 1.15, Math.abs(v.z)));
    v.multiplyScalar(size * plane * (1 + n * 0.45));
    position.setXYZ(i, v.x, v.y * 0.78, v.z);
    shade[i] = THREE.MathUtils.clamp(0.75 + v.y / size * 0.35, 0.4, 1.05);
  }
  source.computeVertexNormals();
  return setAttributes(source, shade, new Float32Array(position.count).fill(1));
}

/** The island and its boulders, as one mesh. */
export function createIslandGeometry(shape: IslandShape, terrain: IslandTerrain) {
  const random = createRandom(shape.seed + 3);
  const parts: THREE.BufferGeometry[] = [createSkin(shape, terrain)];
  const place = (angle: number, r: number, size: number) => {
    const x = Math.sin(angle) * r, z = Math.cos(angle) * r;
    parts.push(
      createBoulder(size, random() * 50, size > 0.2 ? 2 : 1)
        .rotateY(random() * 6.28)
        .translate(x, terrain.height(x, z) + size * 0.12, z)
    );
  };
  const count = Math.round(shape.radius * 4.5);
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    if (terrain.nearFall(angle) > 0.2) continue;
    const size = 0.07 + Math.pow(random(), 2.5) * 0.3;
    place(angle, terrain.coast(angle) * lerp(0.76, 0.95, random()), size);
  }
  // Stones on both banks where a stream meets the edge, and around its source
  for (const fall of shape.falls) {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const r = shape.radius - 0.15 - (k / 3) * (fall.run - 0.2);
        place(fall.angle + (side * (fall.width * 0.52 + random() * 0.12)) / r, r, 0.09 + random() * 0.13);
      }
    }
  }
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return merged;
}

export interface TerrainTextures {
  rock: THREE.Texture;
  rockNormal: THREE.Texture;
  grass: THREE.Texture;
  grassNormal: THREE.Texture;
  soil: THREE.Texture;
}

export const TERRAIN_TEXTURES = {
  rock: '/textures/rock.webp',
  rockNormal: '/textures/rock-normal.webp',
  grass: '/textures/grass.webp',
  grassNormal: '/textures/grass-normal.webp',
  soil: '/textures/soil.webp',
};

/** Triplanar rock, soil and grass, blended by slope and height. One per island, sharing one program. */
export function createTerrainMaterial(textures: TerrainTextures, { seed, ground, basin }: IslandShape) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      rockMap: { value: textures.rock },
      rockNormalMap: { value: textures.rockNormal },
      grassMap: { value: textures.grass },
      grassNormalMap: { value: textures.grassNormal },
      soilMap: { value: textures.soil },
      ground: { value: ground },
      offset: { value: seed * 0.37 },
      basin: { value: new THREE.Vector3(basin?.x ?? 0, basin?.z ?? 0, basin?.radius ?? 0) },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float shade;
        attribute float rocky;
        varying vec3 vLand;
        varying vec3 vLandNormal;
        varying vec2 vLandInfo;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLand = position;
        vLandNormal = normal;
        vLandInfo = vec2(shade, rocky);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D rockMap, rockNormalMap, grassMap, grassNormalMap, soilMap;
        uniform float ground, offset;
        uniform vec3 basin;
        uniform mat3 normalMatrix;
        varying vec3 vLand;
        varying vec3 vLandNormal;
        varying vec2 vLandInfo;
        float landGrass;

        vec3 rockAt(vec3 p, vec3 w) {
          return texture2D(rockMap, p.zy).rgb * w.x + texture2D(rockMap, p.xz).rgb * w.y + texture2D(rockMap, p.xy).rgb * w.z;
        }
        // Whiteout blend of the three projected normal maps, in object space
        vec3 rockNormalAt(vec3 p, vec3 n, vec3 w) {
          vec3 x = texture2D(rockNormalMap, p.zy).xyz * 2.0 - 1.0;
          vec3 y = texture2D(rockNormalMap, p.xz).xyz * 2.0 - 1.0;
          vec3 z = texture2D(rockNormalMap, p.xy).xyz * 2.0 - 1.0;
          x = vec3(x.xy + n.zy, abs(x.z) * n.x);
          y = vec3(y.xy + n.xz, abs(y.z) * n.y);
          z = vec3(z.xy + n.xy, abs(z.z) * n.z);
          return normalize(x.zyx * w.x + y.xzy * w.y + z.xyz * w.z);
        }`
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        vec3 landN = normalize(vLandNormal);
        vec3 landW = pow(abs(landN), vec3(4.0));
        landW /= landW.x + landW.y + landW.z;
        vec3 rockP = vec3(vLand.x, vLand.y, vLand.z) * 0.3 + offset;
        vec2 topP = vLand.xz * 0.24 + offset;

        vec3 rock = rockAt(rockP, landW);
        float stone = dot(rock, vec3(0.3, 0.6, 0.1));
        // The scan is very orange; pull it towards weathered brown
        rock = mix(vec3(stone), rock, 0.3) * vec3(2.05, 1.8, 1.6);
        vec3 soil = texture2D(soilMap, vLand.xz * 0.5 + vLand.y * 0.4 + offset).rgb;
        vec3 grass = texture2D(grassMap, topP).rgb;
        float patches = texture2D(soilMap, topP * 0.33).r;
        float blades = dot(grass, vec3(0.3, 0.6, 0.1));
        grass = mix(grass * 1.6, blades * mix(vec3(1.5, 2.6, 0.75), vec3(2.6, 2.7, 0.9), smoothstep(0.25, 0.55, patches)), 0.75);

        float up = landN.y;
        float below = ground - vLand.y;
        landGrass = smoothstep(0.62, 0.86, up + (stone - 0.25) * 0.5) * (1.0 - smoothstep(0.3, 0.75, below)) * (1.0 - vLandInfo.y);
        // Moss on ledges, less of it further down
        float moss = smoothstep(0.3, 0.75, up + (stone - 0.25) * 0.9) * (1.0 - smoothstep(0.2, 3.6, below)) * 0.7;
        float earth = (1.0 - smoothstep(0.25, 1.0, below + (stone - 0.25) * 1.2)) * (1.0 - vLandInfo.y);

        vec3 land = mix(rock, soil * vec3(0.62, 0.44, 0.33), earth * 0.8);
        land = mix(land, grass * 0.85, moss * (1.0 - vLandInfo.y * 0.6));
        land = mix(land, grass, landGrass);
        if (basin.z > 0.0) {
          float shore = length(vLand.xz - basin.xy) / basin.z + (patches - 0.35) * 0.35;
          float sand = (1.0 - smoothstep(1.06, 1.2, shore)) * step(below, 1.2);
          land = mix(land, soil * vec3(1.75, 1.55, 1.25), sand);
          landGrass *= 1.0 - sand;
        }
        diffuseColor.rgb = land * vLandInfo.x;`
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        vec3 grassN = texture2D(grassNormalMap, topP).xyz * 2.0 - 1.0;
        vec3 detailed = mix(rockNormalAt(rockP, landN, landW), normalize(landN + vec3(grassN.x, 0.0, -grassN.y) * 0.8), landGrass);
        normal = normalize(normalMatrix * detailed);`
      );
  };
  material.customProgramCacheKey = () => 'terrain';
  return material;
}
