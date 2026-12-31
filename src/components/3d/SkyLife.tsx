import React, { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { prefersReducedMotion } from '../../utils/motion';
import { live } from './dayNight';
import { createRandom } from './terrain';

const time = { value: 0 };
const fogUniforms = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);

// ==================== BIRDS ====================

/** Flocks circling the archipelago: centre, orbit radius, height, speed (negative is clockwise), size of the flock. */
const FLOCKS = [
  { x: -4, z: -14, radius: 25, y: 17, speed: 0.07, count: 9 },
  { x: 10, z: -32, radius: 34, y: 21, speed: -0.05, count: 7 },
];

const birdVertexShader = /* glsl */ `
  uniform float time;
  attribute vec4 flight;
  attribute vec4 place;
  #include <fog_pars_vertex>
  void main() {
    float angle = place.w + time * flight.z;
    float beat = time * (7.0 + fract(place.w * 7.0) * 2.5) + place.w * 40.0;
    // Bursts of wing beats between glides
    float effort = smoothstep(-0.2, 0.5, sin(time * 0.5 + place.w * 9.0));
    float wing = abs(position.x);
    vec3 p = position;
    p.y += wing * (0.1 + sin(beat - wing * 1.6) * 0.36 * effort);

    vec3 radial = vec3(sin(angle), 0.0, cos(angle));
    vec3 ahead = vec3(cos(angle), 0.0, -sin(angle)) * sign(flight.z);
    vec3 up = normalize(vec3(0.0, 1.0, 0.0) - radial * 0.85);
    vec3 side = normalize(cross(up, ahead));
    vec3 center = vec3(flight.x, place.y + sin(time * 0.4 + place.w * 5.0) * 0.5, flight.y) + radial * (flight.w + place.x) + ahead * place.z;
    vec3 world = center + (side * p.x + up * p.y + ahead * p.z) * 0.3;

    vec4 mvPosition = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const birdFragmentShader = /* glsl */ `
  uniform vec3 color;
  #include <fog_pars_fragment>
  void main() {
    gl_FragColor = vec4(color, 1.0);
    #include <fog_fragment>
  }
`;

/** Two bent wings and a body, seven triangles. Wing span lies along x, heading along +z. */
function createBirdGeometry() {
  const body = [0, 0, 0.42, -0.09, 0, -0.05, 0.09, 0, -0.05, -0.09, 0, -0.05, 0, 0, -0.5, 0.09, 0, -0.05, 0, 0.07, 0, 0, 0, 0.42, 0, 0, -0.5];
  const wing = (s: number) => [
    0, 0, 0.2, s * 0.62, 0, 0.16, 0, 0, -0.16,
    0, 0, -0.16, s * 0.62, 0, 0.16, s * 0.6, 0, -0.1,
  ];
  const tip = (s: number) => [s * 0.62, 0, 0.16, s * 1.35, 0, -0.2, s * 0.6, 0, -0.1];
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...body, ...wing(1), ...wing(-1), ...tip(1), ...tip(-1)], 3));

  const random = createRandom(77);
  const flight: number[] = [], place: number[] = [];
  for (const { x, z, radius, y, speed, count } of FLOCKS) {
    for (let i = 0; i < count; i++) {
      // Loose V, one bird leading
      const row = Math.ceil(i / 2);
      const side = i % 2 ? 1 : -1;
      flight.push(x, z, speed, radius);
      place.push(side * row * 0.8 + (random() - 0.5) * 0.5, y + (random() - 0.5) * 0.8, -row * 0.8 + (random() - 0.5) * 0.5, (random() - 0.5) * 0.02);
    }
  }
  geometry.setAttribute('flight', new THREE.InstancedBufferAttribute(new Float32Array(flight), 4));
  geometry.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
  geometry.instanceCount = flight.length / 4;
  return geometry;
}

// ==================== MOTES ====================

const MOTES = 160;

const moteVertexShader = /* glsl */ `
  uniform float time;
  uniform float pixels;
  attribute vec2 seed;
  varying float vAlpha;
  #include <fog_pars_vertex>
  void main() {
    vec3 p = position + vec3(sin(time * 0.21 + seed.y), sin(time * 0.17 + seed.y * 2.0) * 0.6, cos(time * 0.19 + seed.y * 3.0)) * 1.6;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp(pixels * (0.1 + seed.x * 0.14) / -mvPosition.z, 1.0, 14.0);
    // Twinkle, and vanish before they get large in front of the lens
    vAlpha = (0.35 + 0.65 * pow(0.5 + 0.5 * sin(time * (0.6 + seed.x) + seed.y * 6.0), 2.0)) * smoothstep(6.0, 14.0, -mvPosition.z);
    #include <fog_vertex>
  }
`;

const moteFragmentShader = /* glsl */ `
  uniform vec3 color;
  varying float vAlpha;
  #include <fog_pars_fragment>
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float soft = 1.0 - smoothstep(0.0, 1.0, r);
    gl_FragColor = vec4(color, soft * soft * vAlpha * 0.6);
    #include <fog_fragment>
  }
`;

function createMoteGeometry() {
  const random = createRandom(31);
  const position: number[] = [], seed: number[] = [];
  for (let i = 0; i < MOTES; i++) {
    position.push((random() - 0.5) * 84, random() * 20 - 1, (random() - 0.5) * 84);
    seed.push(random(), random() * 6.283);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 2));
  return geometry;
}

const ignoreRaycast = () => {};

/** Bird flocks and drifting motes of light: one draw call each, moved entirely on the GPU. */
export const SkyLife: React.FC = () => {
  const { birds, birdMaterial, motes, moteMaterial } = useMemo(
    () => ({
      birds: createBirdGeometry(),
      motes: createMoteGeometry(),
      birdMaterial: new THREE.ShaderMaterial({
        vertexShader: birdVertexShader,
        fragmentShader: birdFragmentShader,
        side: THREE.DoubleSide,
        fog: true,
        uniforms: { ...fogUniforms(), time, color: { value: new THREE.Color() } },
      }),
      moteMaterial: new THREE.ShaderMaterial({
        vertexShader: moteVertexShader,
        fragmentShader: moteFragmentShader,
        transparent: true,
        depthWrite: false,
        fog: true,
        uniforms: { ...fogUniforms(), time, pixels: { value: 1000 }, color: { value: new THREE.Color() } },
      }),
    }),
    []
  );

  useEffect(() => () => [birds, birdMaterial, motes, moteMaterial].forEach((r) => r.dispose()), [birds, birdMaterial, motes, moteMaterial]);

  useFrame(({ gl }, delta) => {
    if (!prefersReducedMotion()) time.value += delta;
    moteMaterial.uniforms.pixels.value = gl.domElement.height * 1.18;
    moteMaterial.uniforms.color.value.copy(live.sun).multiplyScalar(live.motes);
    // Silhouettes: a dark shade of the haze behind them
    birdMaterial.uniforms.color.value.copy(live.fog).multiplyScalar(0.22);
  });

  return (
    <>
      <mesh geometry={birds} material={birdMaterial} frustumCulled={false} raycast={ignoreRaycast} />
      <points geometry={motes} material={moteMaterial} frustumCulled={false} renderOrder={0.2} raycast={ignoreRaycast} />
    </>
  );
};
