import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useQuality } from '../../../hooks/useQuality';
import { PlantBuilder, createFoliageMaterial, palm, shrub, tuft, vine } from '../foliage';
import { getFoliageTexture } from '../FloatingIslandBase';
import { createRandom } from '../terrain';
import { cityGLSL, cityUniforms } from './cityLight';
import { LAMPS, PATH_WIDTH, coast, groundHeight, isBuilt, lagoonRatio, landRatio, onPath, pathHeight, pathPoint, scatter, streamDistance } from './ground';
import { KitMeshes, PAINT, type Kit } from './kit';
import { DREAMS_PODIUM, LAGOON, LAND } from './layout';

/** Promenade as a strip draped over the ground, with skirts so it reads as a kerbed slab. */
function createPath() {
  const steps = 150;
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const half = PATH_WIDTH / 2;
    const [cx, cz] = pathPoint(i / steps);
    const y = pathHeight(cx, cz);
    for (const [out, drop] of [[-half, 0.07], [-half, 0], [half, 0], [half, 0.07]]) {
      const [x, z] = pathPoint(i / steps, out);
      position.push(x, y - drop, z);
    }
    if (i) for (let k = 0; k < 3; k++) {
      const a = (i - 1) * 4 + k, b = i * 4 + k;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const strip = new THREE.BufferGeometry();
  strip.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  strip.setIndex(index);
  const flat = strip.toNonIndexed();
  flat.computeVertexNormals();
  strip.dispose();
  return flat;
}

function buildPath(kit: Kit) {
  kit.solid(createPath(), { color: '#a89c8a', rough: 0.85, glow: 0.14 });
}

/** Stones, lamps and kerbs: too small to matter from the overview. */
function buildDetails(kit: Kit) {
  const random = createRandom(77);
  const stones = 118;
  for (let i = 0; i < stones; i++) {
    const a = ((i + random() * 0.5) / stones) * Math.PI * 2;
    const x = LAGOON.x + Math.sin(a) * LAGOON.rx * 1.025, z = LAGOON.z + Math.cos(a) * LAGOON.rz * 1.03;
    if (streamDistance(x, z) < 0.03) continue;
    kit.stone([x, 0, z], 0.1 + random() * 0.08, 0.75 + random() * 0.5);
  }
  // Larger rocks where water leaves, and along the front edge
  scatter(19, 46, (r) => {
    const a = (r() - 0.5) * Math.PI * 1.5;
    const [cx, cz] = coast(a);
    const t = 0.9 + r() * 0.08;
    const x = LAND.x + (cx - LAND.x) * t, z = LAND.z + (cz - LAND.z) * t;
    return streamDistance(x, z) < 0.12 || lagoonRatio(x, z) < 1.1 || onPath(x, z) ? null : [x, z];
  }, (x, z, r) => kit.stone([x, groundHeight(x, z) + 0.01, z], 0.13 + r() ** 2 * 0.3, 0.6 + r() * 0.45));

  for (const [x, y, z] of LAMPS) {
    kit.box([0.014, 0.17, 0.014], [x, y + 0.08, z], PAINT.dark);
    kit.box([0.034, 0.036, 0.034], [x, y + 0.18, z], { ...PAINT.goldLight, glow: 4 });
    kit.box([0.046, 0.008, 0.046], [x, y + 0.203, z], PAINT.dark);
  }
}

/** The islands' foliage, with warm uplight from the lamps at night. */
function createLitFoliage() {
  const material = createFoliageMaterial(getFoliageTexture());
  const base = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    base.call(material, shader, renderer);
    Object.assign(shader.uniforms, cityUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vPlaceX;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPlaceX = transformed.x;\n#ifdef USE_INSTANCING\nvPlaceX = instanceMatrix[3].x;\n#endif');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vPlaceX;\n${cityGLSL}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.3) * 0.5 * cityAt(vPlaceX).y;');
  };
  material.customProgramCacheKey = () => 'home-foliage';
  return material;
}

type Place = (random: () => number) => [number, number] | null;
const lawn = (from: number, to: number, margin: number): Place => (random) => {
  const a = random() * Math.PI * 2;
  const t = Math.sqrt(THREE.MathUtils.lerp(from * from, to * to, random()));
  const x = LAND.x + Math.sin(a) * LAND.rx * t, z = LAND.z + Math.cos(a) * LAND.rz * t;
  if (z < -2.6 || isBuilt(x, z, margin) || onPath(x, z) || lagoonRatio(x, z) < 1.07 + margin * 0.3 || streamDistance(x, z) < margin + 0.05) return null;
  return [x, z];
};
/** Strip between the promenade and the buildings. */
const frontage: Place = (random) => {
  const x = THREE.MathUtils.lerp(-6.8, 5, random()), z = THREE.MathUtils.lerp(-0.95, -0.4, random());
  return isBuilt(x, z, 0.06) || onPath(x, z) || landRatio(x, z) > 0.92 ? null : [x, z];
};

const PALM_KINDS = 2;
function createPalms(material: THREE.Material) {
  const spots: Array<{ at: THREE.Vector3; height: number; turn: number }> = [];
  const plant = (x: number, z: number, random: () => number) => {
    // Nothing tall in front of the name on City of Dreams
    if (Math.abs(x - DREAMS_PODIUM.x + 0.15) < 0.95 && z > DREAMS_PODIUM.z && z < 2.2) return;
    if (spots.some(({ at }) => Math.hypot(at.x - x, at.z - z) < 0.3)) return;
    spots.push({ at: new THREE.Vector3(x, groundHeight(x, z), z), height: 0.5 + random() * 0.32, turn: random() * 6.283 });
  };
  scatter(5, 22, lawn(0.55, 0.9, 0.12), plant);
  scatter(6, 11, frontage, plant);

  const matrix = new THREE.Matrix4(), spin = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  return Array.from({ length: PALM_KINDS }, (_, kind) => {
    const builder = new PlantBuilder();
    palm(builder, new THREE.Vector3(), 1, createRandom(40 + kind * 3));
    const mine = spots.filter((_, i) => i % PALM_KINDS === kind);
    const mesh = new THREE.InstancedMesh(builder.build(), material, mine.length);
    mine.forEach(({ at, height, turn }, i) => mesh.setMatrixAt(i, matrix.compose(at, spin.setFromAxisAngle(up, turn), new THREE.Vector3().setScalar(height))));
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  });
}

/** Shrubs and ferns first, then grass, so lower quality can draw less. */
function createGreenery() {
  const builder = new PlantBuilder();
  const at = (x: number, z: number) => new THREE.Vector3(x, groundHeight(x, z), z);
  const random = createRandom(9);

  // Vines and ferns over the rim, densest at the front
  const strands = 84;
  for (let i = 0; i < strands; i++) {
    const a = ((i + random()) / strands) * Math.PI * 2;
    const [x, z] = coast(a);
    if (z < -2 || streamDistance(x, z) < 0.12 || noiseGap(a)) continue;
    const long = 0.25 + random() * random() * 1.1;
    vine(builder, new THREE.Vector3(LAND.x + (x - LAND.x) * 1.012, groundHeight(x, z) + 0.04 - long * 0.42, LAND.z + (z - LAND.z) * 1.012), new THREE.Vector3(Math.sin(a), 0.15, Math.cos(a)).normalize(), 0.34 + random() * 0.35, long, random);
    shrub(builder, new THREE.Vector3(LAND.x + (x - LAND.x) * 0.985, groundHeight(x, z) + 0.05, LAND.z + (z - LAND.z) * 0.985), 0.16 + random() * 0.2, random);
  }
  scatter(13, 110, lawn(0.5, 0.95, 0.05), (x, z, r) => shrub(builder, at(x, z), 0.1 + r() * 0.17, r));
  scatter(14, 60, frontage, (x, z, r) => shrub(builder, at(x, z), 0.09 + r() * 0.12, r));
  const essentials = builder.index.length;
  scatter(15, 420, lawn(0.35, 0.95, 0.02), (x, z, r) => tuft(builder, at(x, z), 0.05 + r() * 0.07, r));
  const geometry = builder.build();
  geometry.userData = { essentials, total: builder.index.length };
  return geometry;
}
const noiseGap = (a: number) => Math.sin(a * 7.3) + Math.sin(a * 3.1 + 1) > 0.15;

/** Everything outdoors: promenade, lamps, stones, palms and shrubs. `near` adds what only shows up close. */
export const Grounds: React.FC<{ nearRef: React.RefObject<THREE.Group | null> }> = ({ nearRef }) => {
  const { planting } = useQuality();
  const { material, palms, greenery } = useMemo(() => {
    const material = createLitFoliage();
    return { material, palms: createPalms(material), greenery: createGreenery() };
  }, []);
  useEffect(
    () => () => {
      palms.forEach((mesh) => {
        mesh.geometry.dispose();
        mesh.dispose();
      });
      [greenery, material].forEach((r) => r.dispose());
    },
    [palms, greenery, material]
  );
  useEffect(() => {
    const { essentials, total } = greenery.userData as { essentials: number; total: number };
    greenery.setDrawRange(0, Math.floor((essentials + (total - essentials) * planting) / 6) * 6);
  }, [greenery, planting]);

  return (
    <>
      <KitMeshes build={buildPath} />
      {palms.map((mesh, i) => <primitive key={i} object={mesh} />)}
      <mesh geometry={greenery} material={material} receiveShadow />
      <group ref={nearRef}>
        <KitMeshes build={buildDetails} />
      </group>
    </>
  );
};
