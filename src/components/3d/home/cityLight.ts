import * as THREE from 'three';
import { prefersReducedMotion } from '../../../utils/motion';
import { live, view, type Alert } from '../dayNight';
import { MOODS } from '../dayNightConfig';

const EAST = 8;
const SWEEP_SPEED = 4;

/** `cityNow` applies left of `cityFront`, `cityBefore` still applies right of it. */
export const cityUniforms = {
  cityNow: { value: new THREE.Vector3(...MOODS.daylight.city) },
  cityBefore: { value: new THREE.Vector3(...MOODS.daylight.city) },
  cityFront: { value: EAST },
  cityTime: { value: 0 },
};

/** Declares `cityAt(x)`: the light state at a place on the island. */
export const cityGLSL = /* glsl */ `
  uniform vec3 cityNow;
  uniform vec3 cityBefore;
  uniform float cityFront;
  uniform float cityTime;
  vec3 cityAt(float x) {
    return mix(cityNow, cityBefore, smoothstep(cityFront - 0.7, cityFront + 0.7, x));
  }
`;

let current: Alert = null;

/** Follows the view of the world. After an incident, the lights come back in a wave from left to right. */
export function updateCityLight(delta: number) {
  const { alert } = view;
  const { cityNow, cityBefore, cityFront, cityTime } = cityUniforms;
  const still = prefersReducedMotion();
  if (alert !== current) {
    const recovers = alert === 'resolved' && current === 'incident' && !still;
    if (recovers) cityBefore.value.copy(cityNow.value);
    cityFront.value = recovers ? -EAST : EAST;
    current = alert;
  }
  if (!still) cityTime.value += delta;
  cityFront.value = Math.min(EAST, cityFront.value + delta * SWEEP_SPEED);
  cityNow.value.fromArray(cityFront.value < EAST ? MOODS.resolved.city : live.city);
}
