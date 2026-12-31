import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useTerrainTextures } from '../FloatingIslandBase';
import { createTerrainMaterial, fbm, noise } from '../terrain';
import { cityGLSL, cityUniforms } from './cityLight';
import { CREVICES, LAMPS, coast, groundHeight, streamDistance } from './ground';
import { LAND } from './layout';

const { lerp, smoothstep, clamp } = THREE.MathUtils;

/** Share of the shoreline left at depth `v` (0 rim, 1 tip): steep cliffs, then a long taper. */
const taper = (v: number) => Math.pow(Math.max(0, 1 - Math.pow(v, 1.4)), 0.95);

const hash = (x: number, y: number, z: number, k: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 53.3) * 43758.5453;
  return s - Math.floor(s);
};

/** Broken rock: every cell of space is a boulder with its own flat, tilted face. Returns [height, distance to the next crack]. */
function boulders(x: number, y: number, z: number): [number, number] {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let first = 9, second = 9, height = 0;
  for (let i = ix - 1; i <= ix + 1; i++) for (let j = iy - 1; j <= iy + 1; j++) for (let k = iz - 1; k <= iz + 1; k++) {
    const dx = x - i - hash(i, j, k, 1), dy = y - j - hash(i, j, k, 2), dz = z - k - hash(i, j, k, 3);
    const d = Math.hypot(dx, dy, dz);
    if (d < first) {
      second = first;
      first = d;
      height = (hash(i, j, k, 4) - 0.5) * 0.9 + dx * (hash(i, j, k, 5) - 0.5) * 1.5 + dy * (hash(i, j, k, 6) - 0.25) * 1.3 + dz * (hash(i, j, k, 7) - 0.5) * 1.5;
    } else if (d < second) second = d;
  }
  return [height, second - first];
}

/** One closed skin: lawn, lagoon bed, rim, and craggy layered rock down to an off-centre point. */
function createLand(detail: number) {
  const around = Math.round(230 * detail), topRings = Math.round(44 * detail), sideRings = Math.round(46 * detail);
  const rows = topRings + sideRings;
  const count = rows * around + 2;
  const position = new Float32Array(count * 3);
  const shade = new Float32Array(count).fill(1);
  const lamp = new Float32Array(count);
  const index: number[] = [];
  const at = (row: number, i: number) => 1 + row * around + (i % around);
  position.set([LAND.x, groundHeight(LAND.x, LAND.z), LAND.z], 0);

  for (let i = 0; i < around; i++) {
    const a = (i / around) * Math.PI * 2;
    const [cx, cz] = coast(a);
    const sx = Math.sin(a), sz = Math.cos(a);
    for (let row = 0; row < topRings; row++) {
      const t = (row + 1) / topRings;
      const x = lerp(LAND.x, cx, t), z = lerp(LAND.z, cz, t);
      const p = at(row, i);
      position.set([x, groundHeight(x, z), z], p * 3);
      // Pools of light around the lamps, and spill from the lobbies
      for (const [lx, , lz] of LAMPS) lamp[p] += 1.5 * Math.exp(-((x - lx) ** 2 + (z - lz) ** 2) / 0.07);
      lamp[p] += 0.55 * smoothstep(z, -2.2, -0.9) * (1 - smoothstep(z, -0.5, 0.5));
    }

    const rimY = groundHeight(cx, cz);
    const calm = 1 - smoothstep(streamDistance(cx, cz), 0, 0.6);
    const reach = LAND.depth * (0.88 + 0.16 * noise(sx * 1.7, sz * 1.7, 4));
    for (let row = 0; row < sideRings; row++) {
      const v = (row + 1) / (sideRings + 1);
      const drop = Math.pow(v, 1.1);
      const y = rimY - drop * reach;
      // Big boulders and smaller ones between them, on broad buttresses
      const wide = LAND.rx * taper(drop);
      const [big, crack] = boulders(sx * wide * 0.8, y * 0.95, sz * wide * 0.8);
      const [small, chip] = boulders(sx * wide * 2.1 + 9, y * 2.4, sz * wide * 2.1);
      const buttress = 0.5 - Math.abs(noise(sx * 3.1 + 2, y * 0.3, sz * 3.1)) * 2;
      const crag = fbm(sx * 11, y * 2.2, sz * 11);
      const onset = smoothstep(v, 0, 0.08) * (1 - calm * (1 - smoothstep(v, 0.2, 0.5)));
      const relief = (big * 0.34 + small * 0.11 + buttress * 0.16 + crag * 0.1 - 0.04 * (1 - smoothstep(crack, 0, 0.2))) * onset;
      const r = taper(drop) * (1 + Math.min(relief, 0.2 * smoothstep(v, 0.12, 0.45)));
      const lean = drop ** 1.6;
      const p = at(topRings + row, i);
      position.set([LAND.x + (cx - LAND.x) * r + (LAND.tipX - LAND.x) * lean, y + noise(sx * 5, v * 11, sz * 5) * 0.12 * onset, LAND.z * (1 - lean * 0.5) + (cz - LAND.z) * r], p * 3);
      shade[p] = clamp((0.95 + relief * 0.9 - drop * 0.1) * lerp(1, lerp(0.42, 1, smoothstep(crack, 0, 0.22)) * lerp(0.75, 1, smoothstep(chip, 0, 0.16)), onset), 0.2, 1.3);
      for (const [ca, depth, radius, strength] of CREVICES) {
        const da = Math.atan2(Math.sin(a - ca), Math.cos(a - ca)) * 5 * r;
        const dy = rimY - y - depth;
        // Light spreads upwards from the crevice
        const d = Math.hypot(da, dy > 0 ? dy * 1.9 : dy * 0.8) / radius;
        lamp[p] += 0.7 * strength * Math.exp(-d * d * 3) * clamp(0.6 - relief * 2.6, 0.15, 1.3);
      }
    }
    for (let row = 0; row < rows - 1; row++) {
      const p = at(row, i), q = at(row, i + 1), s = at(row + 1, i), t = at(row + 1, i + 1);
      index.push(p, s, q, q, s, t);
    }
    index.push(0, at(0, i), at(0, i + 1), at(rows - 1, i), count - 1, at(rows - 1, i + 1));
  }
  position.set([LAND.tipX, -LAND.depth, LAND.z * 0.5], (count - 1) * 3);
  shade[count - 1] = 0.6;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('shade', new THREE.BufferAttribute(shade, 1));
  geometry.setAttribute('rocky', new THREE.BufferAttribute(new Float32Array(count), 1));
  geometry.setAttribute('lamp', new THREE.BufferAttribute(lamp, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The islands' shared terrain material, plus lamplight stored per vertex. */
function createLandMaterial(textures: Parameters<typeof createTerrainMaterial>[0]) {
  const material = createTerrainMaterial(textures, { seed: 1, radius: LAND.rx, ground: 0, depth: LAND.depth, falls: [] });
  const base = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    base.call(material, shader, renderer);
    Object.assign(shader.uniforms, cityUniforms);
    shader.vertexShader = `attribute float lamp;\nvarying float vLamp;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLamp = lamp;')}`;
    shader.fragmentShader = `varying float vLamp;\n${shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${cityGLSL}`)
      // Harder, plainer brown stone than on the smaller islands
      .replace(
        '#include <roughnessmap_fragment>',
        `float cliff = smoothstep(0.12, 0.7, -vLand.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.35, 0.5, 0.15))) * vec3(1.1, 0.9, 0.72), cliff * 0.7);
        // Moonlight takes the warmth out of the stone
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.6, 0.74, 1.0), cliff * cityAt(vLand.x).y);
        #include <roughnessmap_fragment>`
      )
      // Hewn faces: part of each cliff triangle keeps its own flat normal
      .replace(
        '#include <emissivemap_fragment>',
        `normal = normalize(mix(normal, normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), cliff * 0.6));
        #include <emissivemap_fragment>`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `// Lamplight, and a little city glow in the shade
        totalEmissiveRadiance += diffuseColor.rgb * (vec3(1.0, 0.56, 0.24) * vLamp + vec3(0.13, 0.15, 0.2)) * cityAt(vLand.x).y;`
      )}`;
  };
  material.customProgramCacheKey = () => 'home-land';
  return material;
}

export const Land: React.FC<{ detail: number }> = ({ detail }) => {
  const textures = useTerrainTextures();
  const geometry = useMemo(() => createLand(detail), [detail]);
  const material = useMemo(() => createLandMaterial(textures), [textures]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  return <mesh geometry={geometry} material={material} castShadow receiveShadow />;
};
