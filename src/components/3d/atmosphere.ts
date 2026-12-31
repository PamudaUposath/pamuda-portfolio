import * as THREE from 'three';
import type { Mood } from './dayNightConfig';

const skyVertexShader = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vDirection = world.xyz - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const skyFragmentShader = /* glsl */ `
  uniform vec3 zenith;
  uniform vec3 mid;
  uniform vec3 horizonCool;
  uniform vec3 horizonWarm;
  uniform vec3 fogTint;
  uniform vec3 sun;
  uniform vec3 sunDirection;
  uniform float sunScatter;
  uniform float stars;
  uniform float skyClouds;
  uniform vec3 cloudLit;
  uniform vec3 cloudShade;
  varying vec3 vDirection;

  #include <common>

  float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }

  float starLayer(vec3 dir, float cells, float density) {
    vec3 p = dir * cells;
    vec3 cell = floor(p);
    float seed = hash13(cell);
    if (seed < 1.0 - density) return 0.0;
    vec3 centre = 0.3 + 0.4 * vec3(hash13(cell + 7.1), hash13(cell + 17.3), hash13(cell + 29.7));
    float d = length(fract(p) - centre);
    return smoothstep(0.17, 0.0, d) * (0.3 + 0.7 * hash13(cell + 41.9));
  }

  float puff(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float puffs(vec3 dir) {
    vec3 p = dir * vec3(9.0, 17.0, 9.0) + 40.0;
    float n = puff(p) * 0.5;
    n += puff(p * 2.1 + n * 1.2) * 0.27;
    n += puff(p * 4.6 + 9.0) * 0.14;
    n += puff(p * 9.7 + 3.0) * 0.07;
    return n + puff(p * 21.0) * 0.035;
  }

  void main() {
    vec3 dir = normalize(vDirection);
    float h = dir.y;

    // 1 on the sun's side of the sky, 0 on the opposite side
    float azimuth = dot(normalize(dir.xz + 1e-5), normalize(sunDirection.xz));
    float towardSun = smoothstep(-0.5, 1.0, azimuth);

    vec3 horizon = mix(horizonCool, horizonWarm, towardSun);
    vec3 sky = mix(horizon, mid, smoothstep(0.0, 0.3, h));
    sky = mix(sky, zenith, smoothstep(0.12, 0.8, h + (1.0 - towardSun) * 0.08));
    // Below the horizon everything settles into the fog colour
    sky = mix(sky, fogTint, smoothstep(0.0, -0.3, h) * 0.8);

    // Forward scattering: broad glow hugging the horizon, tighter aureole at the sun
    float cosSun = max(dot(dir, sunDirection), 0.0);
    float haze = exp(-abs(h) * 5.0);
    float scatter = pow(cosSun, 6.0) * 0.35 * haze + pow(cosSun, 40.0) * 0.45 + pow(cosSun, 400.0) * 0.9;
    sky += sun * scatter * sunScatter;

    if (stars > 0.001) {
      // Finer stars in a dark sky
      float fine = mix(2.1, 1.0, min(1.0, sunScatter));
      float field = starLayer(dir, 130.0 * fine, 0.05) + starLayer(dir, 230.0 * fine, 0.05) * 0.6;
      sky += vec3(0.85, 0.88, 1.0) * field * stars * smoothstep(0.0, mix(0.14, 0.4, min(1.0, sunScatter)), h - 0.05 * sunScatter) * (1.0 - towardSun * 0.9 * min(1.0, sunScatter));
    }

    // Loose fair-weather clouds, lit from the upper left
    if (skyClouds > 0.001 && h > 0.0) {
      float n = puffs(dir);
      float bank = 0.09 * (puff(dir * 3.1 + 7.0) - 0.5);
      float cover = smoothstep(0.57, 0.71, n + bank) * smoothstep(0.0, 0.05, h) * skyClouds;
      if (cover > 0.001) {
        float light = clamp(0.62 + (n - puffs(dir + vec3(-0.018, 0.026, 0.0))) * 7.0, 0.0, 1.0);
        sky = mix(sky, mix(mix(sky, cloudShade, 0.55), cloudLit, light), cover * 0.92);
      }
    }

    // Triangular noise hides 8-bit banding in the slow gradients
    float noise = rand(gl_FragCoord.xy) + rand(gl_FragCoord.xy + 13.7) - 1.0;
    sky += (sky * 0.012 + 0.0004) * noise;

    gl_FragColor = vec4(max(sky, 0.0), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const SKY_KEYS = [
  'zenith', 'mid', 'horizonCool', 'horizonWarm', 'fog', 'sun', 'sunDirection', 'cloudLit', 'cloudShade', 'sunScatter', 'stars', 'skyClouds', 'haze',
] as const;

/** Copies the mood into every uniform of the same name. */
export function applyMood(uniforms: Record<string, THREE.IUniform>, m: Mood) {
  for (const key of SKY_KEYS) {
    const uniform = uniforms[key === 'fog' ? 'fogTint' : key];
    if (!uniform) continue;
    const value = m[key];
    if (typeof value === 'number') uniform.value = value;
    else uniform.value.copy(value);
  }
}

/** Sky dome material, in the colours of `m` until `applyMood` changes them. */
export function createSkyMaterial(m: Mood) {
  return new THREE.ShaderMaterial({
    vertexShader: skyVertexShader,
    fragmentShader: skyFragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: m.zenith.clone() },
      mid: { value: m.mid.clone() },
      horizonCool: { value: m.horizonCool.clone() },
      horizonWarm: { value: m.horizonWarm.clone() },
      fogTint: { value: m.fog.clone() },
      sun: { value: m.sun.clone() },
      sunDirection: { value: m.sunDirection.clone() },
      sunScatter: { value: m.sunScatter },
      stars: { value: m.stars },
      skyClouds: { value: m.skyClouds },
      cloudLit: { value: m.cloudLit.clone() },
      cloudShade: { value: m.cloudShade.clone() },
    },
  });
}
