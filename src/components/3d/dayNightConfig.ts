import * as THREE from 'three';
import type { CloudTheme } from '../../types';

/** Every colour and strength that differs between day, night and the incident states. */
export type MoodId = CloudTheme | 'incident' | 'resolved';

export interface Mood {
  /** Sky gradient, zenith to horizon. The horizon differs towards and away from the sun. */
  zenith: THREE.Color;
  mid: THREE.Color;
  horizonCool: THREE.Color;
  horizonWarm: THREE.Color;
  /** Haze colour: average of the two horizons, so distant geometry always dissolves into the sky. */
  fog: THREE.Color;
  sun: THREE.Color;
  sunDirection: THREE.Vector3;
  sunScatter: number;
  /** Strength of the sun sprite; 0 hides it. */
  sunDisc: number;
  /** Procedural stars on the side of the sky facing away from the sun. */
  stars: number;
  key: THREE.Color;
  keyIntensity: number;
  rim: THREE.Color;
  rimIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  ambient: THREE.Color;
  ambientIntensity: number;
  envIntensity: number;
  /** Cloud tufts, waterfall foam and spray, before scene lighting. */
  cloud: THREE.Color;
  /** Cloud sea: sunlit tops and shaded undersides. */
  cloudLit: THREE.Color;
  cloudShade: THREE.Color;
  /** Distance at which the cloud sea begins to dissolve into the haze. */
  haze: number;
  /** Cover of the small clouds in the sky. */
  skyClouds: number;
  /** Final picture: brightness before tone mapping, and added colour strength after it. */
  exposure: number;
  saturation: number;
  /** Colombo: share of lit windows, strength of all artificial light, share of alarm windows. */
  city: [number, number, number];
  /** Glow of the waterfalls. */
  waterGlow: number;
  /** Brightness of the drifting motes. */
  motes: number;
}

const c = (hex: string) => new THREE.Color(hex);

/** Unit vector for a sun `azimuth` degrees right of straight back (-z) at `elevation` degrees. */
const sunAt = (azimuth: number, elevation: number) => {
  const a = THREE.MathUtils.degToRad(azimuth);
  const e = THREE.MathUtils.degToRad(elevation);
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
};

/** Sunlight and moonlight both come from the upper front left. */
export const KEY_POSITION: [number, number, number] = [-31, 28, 28];
const SUN = new THREE.Vector3(...KEY_POSITION).normalize();

const mood = (m: Omit<Mood, 'fog'>): Mood => ({
  ...m,
  fog: m.horizonCool.clone().lerp(m.horizonWarm, 0.5),
});

export const MOODS: Record<MoodId, Mood> = {
  daylight: mood({
    zenith: c('#1a50b4'),
    mid: c('#3878d6'),
    horizonCool: c('#69a4ec'),
    horizonWarm: c('#74acee'),
    sun: c('#fff3dc'),
    sunDirection: SUN,
    sunScatter: 0.25,
    sunDisc: 0,
    stars: 0,
    key: c('#fff0d8'),
    keyIntensity: 4.4,
    rim: c('#e8f1ff'),
    rimIntensity: 0.9,
    hemiSky: c('#8fc0f5'),
    hemiGround: c('#d5dde2'),
    hemiIntensity: 0.5,
    ambient: c('#a9c4e6'),
    ambientIntensity: 0.12,
    envIntensity: 0.65,
    cloud: c('#ffffff'),
    cloudLit: c('#ffffff'),
    cloudShade: c('#3a72b8'),
    haze: 40,
    skyClouds: 1,
    exposure: 1.12,
    saturation: 0.24,
    city: [0, 0, 0],
    waterGlow: 0,
    motes: 0.5,
  }),
  night: mood({
    zenith: c('#020a12'),
    mid: c('#04131f'),
    horizonCool: c('#08233a'),
    horizonWarm: c('#0a2740'),
    sun: c('#9db8ea'),
    sunDirection: SUN,
    sunScatter: 0.05,
    sunDisc: 0,
    stars: 2.2,
    key: c('#b9cdf5'),
    keyIntensity: 1.6,
    rim: c('#8fb2ff'),
    rimIntensity: 1.6,
    hemiSky: c('#5f78b0'),
    hemiGround: c('#24324f'),
    hemiIntensity: 0.6,
    ambient: c('#50648f'),
    ambientIntensity: 0.16,
    envIntensity: 1.0,
    cloud: c('#24406a'),
    cloudLit: c('#3b5f94'),
    cloudShade: c('#040e1a'),
    haze: 45,
    skyClouds: 0.15,
    exposure: 1.1,
    saturation: 0.12,
    city: [0.23, 1, 0],
    waterGlow: 1,
    motes: 0.06,
  }),
  incident: mood({
    zenith: c('#07080f'),
    mid: c('#1a1729'),
    horizonCool: c('#2c2433'),
    horizonWarm: c('#6e3a36'),
    sun: c('#d9583f'),
    sunDirection: sunAt(31, 6),
    sunScatter: 0.35,
    sunDisc: 0,
    stars: 0,
    key: c('#e6b8ac'),
    keyIntensity: 1.9,
    rim: c('#ff5a40'),
    rimIntensity: 1.6,
    hemiSky: c('#585270'),
    hemiGround: c('#4a3030'),
    hemiIntensity: 0.3,
    ambient: c('#4a4070'),
    ambientIntensity: 0.12,
    envIntensity: 0.9,
    cloud: c('#8f8289'),
    cloudLit: c('#8d6f70'),
    cloudShade: c('#2a2230'),
    haze: 55,
    skyClouds: 0,
    exposure: 1,
    saturation: 0.135,
    city: [0.05, 0.42, 0.05],
    waterGlow: 0.3,
    motes: 0.5,
  }),
  resolved: mood({
    zenith: c('#2a66b4'),
    mid: c('#7fb6e0'),
    horizonCool: c('#c3dbe8'),
    horizonWarm: c('#ffe2a6'),
    sun: c('#fff0c8'),
    sunDirection: sunAt(31, 14),
    sunScatter: 0.8,
    sunDisc: 1,
    stars: 0,
    key: c('#ffeccb'),
    keyIntensity: 3.4,
    rim: c('#ffd590'),
    rimIntensity: 1.6,
    hemiSky: c('#9cc0ea'),
    hemiGround: c('#e0d2b8'),
    hemiIntensity: 0.4,
    ambient: c('#9ab4da'),
    ambientIntensity: 0.1,
    envIntensity: 0.85,
    cloud: c('#fbf3e6'),
    cloudLit: c('#fff3dc'),
    cloudShade: c('#93a9bd'),
    haze: 50,
    skyClouds: 0.7,
    exposure: 1.1,
    saturation: 0.25,
    city: [0.4, 0.75, 0],
    waterGlow: 0.1,
    motes: 0.5,
  }),
};

/** The change between day and night. `lamps` and `windows` are the part of it in which each comes on. */
export const TRANSITION = {
  seconds: 2,
  lamps: [0.15, 0.6] as [number, number],
  windows: [0.35, 1] as [number, number],
};

/** Artificial light, all scaled by the strength in `city`. Linear RGB. */
export const LIGHTS = {
  /** Windows range between these two. */
  windowDeep: [1.0, 0.44, 0.1],
  windowPale: [1.0, 0.64, 0.28],
  /** Blue held by unlit glass at night. */
  windowDark: [0.009, 0.019, 0.036],
  /** Lamps and light lines; `neutral` is the soft floodlight on white structures. */
  lamp: [1.15, 0.62, 0.24],
  neutral: [0.8, 0.86, 1.0],
};

export const glsl3 = ([r, g, b]: number[]) => `vec3(${r.toFixed(3)}, ${g.toFixed(3)}, ${b.toFixed(3)})`;
