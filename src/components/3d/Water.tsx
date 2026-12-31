import React, { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { prefersReducedMotion } from '../../utils/motion';
import { updateWind } from './foliage';
import { noRaycast } from './StaticBatch';
import { live } from './dayNight';

export const noiseGLSL = /* glsl */ `
  float wHash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float wNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), f.x), f.y);
  }
`;

/** Shared by all water: one clock, and the colour of the light falling on foam and spray. */
export const waterTime = { value: 0 };
const waterLight = { value: live.cloud };
/** Falls are floodlit from below after dark. */
const waterGlow = { value: 0 };

/** Advances every water surface and the wind in the plants. Mount once. */
export const WaterClock: React.FC = () => {
  useFrame(({ clock }) => {
    waterTime.value = clock.elapsedTime;
    updateWind(clock.elapsedTime, prefersReducedMotion() ? 0 : 1);
    waterGlow.value = live.waterGlow;
  });
  return null;
};

export interface Fall {
  /** Direction from the island centre, radians around y (0 = +z). */
  angle: number;
  width: number;
  /** Length of the stream feeding the fall across the island. */
  run: number;
  /** Distance from the centre to this fall's edge, on islands that are not round. */
  lip?: number;
  /** Shift along the shore. */
  offset?: number;
}

const ACROSS = 10;
const ALONG = 44;
const FALL_REACH = 0.75;

/** A sheet that runs over the ground, bends across the lip and falls along a parabola. */
function createFallGeometry({ angle, width, run, lip, offset = 0 }: Fall, radius: number, top: number, bottom: number) {
  const lipRadius = lip ?? radius;
  const drop = top - bottom;
  const geometry = new THREE.PlaneGeometry(1, 1, ACROSS, ALONG);
  const { position, uv } = geometry.attributes as Record<string, THREE.BufferAttribute>;
  const fall = new Float32Array(position.count);
  const shift = new Float32Array(position.count);
  const phase = new Float32Array(position.count);
  const total = run + drop;
  for (let i = 0; i < position.count; i++) {
    const side = uv.getX(i) * 2 - 1;
    const along = (1 - uv.getY(i)) * total;
    const f = Math.max(0, along - run) / drop;
    // Slight meander on land, gentle spread and rounded cross-section in the air
    const meander = along < run ? Math.sin((along / run) * Math.PI) * 0.18 : 0;
    const spread = width * (along < run ? 0.78 + 0.22 * (along / run) : 1 + f * 0.22);
    const round = (1 - side * side) * 0.24 * Math.min(1, f * 5);
    const z = lipRadius + (along < run ? along - run : Math.sqrt(f) * FALL_REACH) + round;
    const y = along < run ? top + 0.035 : top + 0.035 - f * drop;
    position.setXYZ(i, side * spread * 0.5 + meander + offset, y, z);
    uv.setXY(i, side, along);
    fall[i] = along < run ? (along - run) / run : f;
    shift[i] = angle * 7 + offset;
    // Pattern coordinate along the flow: slow on land, then stretched as the water accelerates
    phase[i] = along < run ? along * 2.4 : run * 2.4 + (Math.sqrt(f + 0.02) - Math.sqrt(0.02)) * 8;
  }
  geometry.setAttribute('fall', new THREE.BufferAttribute(fall, 1));
  geometry.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
  geometry.setAttribute('shift', new THREE.BufferAttribute(shift, 1));
  return geometry.rotateY(angle);
}

const fallVertexShader = /* glsl */ `
  attribute float fall;
  attribute float shift;
  attribute float phase;
  varying vec2 vFlow;
  varying float vFall;
  varying float vShift;
  #include <fog_pars_vertex>
  void main() {
    vFlow = vec2(uv.x, phase);
    vFall = fall;
    vShift = shift;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const fallFragmentShader = /* glsl */ `
  uniform float time;
  uniform vec3 light;
  uniform float glow;
  varying vec2 vFlow;
  varying float vFall;
  varying float vShift;
  ${noiseGLSL}
  #include <fog_pars_fragment>

  void main() {
    float inAir = smoothstep(-0.02, 0.06, vFall);
    float down = max(vFall, 0.0);
    float travel = vFlow.y - time * 2.6;
    float x = vFlow.x + vShift;

    float strands = wNoise(vec2(x * 9.0, travel * 0.55));
    float threads = wNoise(vec2(x * 26.0, travel * 0.9 + 5.0));
    float clumps = wNoise(vec2(x * 3.0, travel * 0.8 + 11.0));
    float streaks = strands * 0.5 + threads * 0.3 + clumps * 0.2;

    float lip = exp(-pow((vFall - 0.015) * 16.0, 2.0));
    float white = smoothstep(0.35, 0.72, streaks + lip * 0.45 + down * 0.16);
    white *= mix(0.45, 1.0, inAir);

    vec3 water = mix(vec3(0.03, 0.2, 0.3), vec3(0.26, 0.56, 0.74), inAir);
    vec3 color = mix(water, vec3(1.02, 1.05, 1.08), white) * light;

    color += mix(vec3(0.02, 0.1, 0.24), vec3(0.3, 0.62, 1.0), white * strands * 1.5) * glow * 0.5 * inAir * (1.0 - down * 0.35);

    // Ragged sides, thinning strands, and a tail that dissolves into the mist
    float side = 1.0 - smoothstep(0.62, 1.0, abs(vFlow.x) + (streaks - 0.5) * 0.7);
    float body = mix(0.88, mix(0.74, 1.0, smoothstep(0.25, 0.65, streaks)), inAir * smoothstep(0.05, 0.6, down));
    float tail = 1.0 - smoothstep(0.62, 0.98, down + (clumps - 0.5) * 0.25);
    float source = smoothstep(-1.0, -0.8, vFall);

    gl_FragColor = vec4(color, side * body * tail * source);
    #include <fog_fragment>
  }
`;

const mistVertexShader = /* glsl */ `
  uniform float time;
  uniform float pixels;
  attribute vec4 seed;
  varying float vAlpha;
  #include <fog_pars_vertex>
  void main() {
    float life = fract(time * (0.1 + seed.x * 0.12) + seed.y);
    float atLip = step(0.8, seed.w);
    vec3 p = position;
    p.y += mix(life * 2.1, 0.12 + life * 0.35 - life * life * 1.8, atLip);
    float spread = mix(0.35 + life * 1.3, 0.12 + life * 0.3, atLip);
    p.x += cos(seed.z * 6.283 + life) * spread;
    p.z += sin(seed.z * 6.283 + life) * spread;
    vAlpha = smoothstep(0.0, 0.2, life) * (1.0 - life) * mix(0.17, 0.3, atLip);
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = pixels * mix(0.7 + life * 1.1, 0.22, atLip) / -mvPosition.z;
    #include <fog_vertex>
  }
`;

const mistFragmentShader = /* glsl */ `
  uniform vec3 light;
  varying float vAlpha;
  #include <fog_pars_fragment>
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float soft = 1.0 - smoothstep(0.0, 1.0, r);
    gl_FragColor = vec4(light, soft * soft * vAlpha);
    #include <fog_fragment>
  }
`;

const MIST_PER_FALL = 60;

/** Every waterfall of an island as one sheet mesh plus one spray point cloud. */
export const Waterfalls: React.FC<{ falls: Fall[]; lipRadius: number; top: number; bottom: number }> = ({
  falls,
  lipRadius,
  top,
  bottom,
}) => {
  const { sheet, mist, sheetMaterial, mistMaterial } = useMemo(() => {
    const parts = falls.map((fall) => createFallGeometry(fall, lipRadius, top, bottom));
    const sheet = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());

    const count = falls.length * MIST_PER_FALL;
    const position = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const { angle, width, lip = lipRadius, offset = 0 } = falls[Math.floor(i / MIST_PER_FALL)];
      for (let k = 0; k < 4; k++) seed[i * 4 + k] = (Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
      for (let k = 0; k < 4; k++) seed[i * 4 + k] = Math.abs(seed[i * 4 + k]);
      const atLip = seed[i * 4 + 3] >= 0.8;
      const across = (seed[i * 4 + 2] - 0.5) * width + offset;
      const out = lip + (atLip ? 0.1 : FALL_REACH);
      position[i * 3] = Math.sin(angle) * out + Math.cos(angle) * across;
      position[i * 3 + 1] = atLip ? top : THREE.MathUtils.lerp(top, bottom, 0.82);
      position[i * 3 + 2] = Math.cos(angle) * out - Math.sin(angle) * across;
    }
    const mist = new THREE.BufferGeometry();
    mist.setAttribute('position', new THREE.BufferAttribute(position, 3));
    mist.setAttribute('seed', new THREE.BufferAttribute(seed, 4));

    const fogUniforms = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
    const shared = { transparent: true, depthWrite: false, fog: true } as const;
    return {
      sheet,
      mist,
      sheetMaterial: new THREE.ShaderMaterial({
        ...shared,
        side: THREE.DoubleSide,
        vertexShader: fallVertexShader,
        fragmentShader: fallFragmentShader,
        uniforms: { ...fogUniforms(), time: waterTime, light: waterLight, glow: waterGlow },
      }),
      mistMaterial: new THREE.ShaderMaterial({
        ...shared,
        vertexShader: mistVertexShader,
        fragmentShader: mistFragmentShader,
        uniforms: { ...fogUniforms(), time: waterTime, light: waterLight, pixels: { value: 1000 } },
      }),
    };
  }, [falls, lipRadius, top, bottom]);

  useEffect(() => () => [sheet, mist, sheetMaterial, mistMaterial].forEach((r) => r.dispose()), [sheet, mist, sheetMaterial, mistMaterial]);

  useFrame(({ gl }) => {
    // World units to pixels at distance 1, for the 46 degree lens
    mistMaterial.uniforms.pixels.value = gl.domElement.height * 1.18;
  });

  return (
    <>
      <mesh geometry={sheet} material={sheetMaterial} renderOrder={-0.2} />
      <points geometry={mist} material={mistMaterial} renderOrder={0.1} raycast={noRaycast} />
    </>
  );
};

