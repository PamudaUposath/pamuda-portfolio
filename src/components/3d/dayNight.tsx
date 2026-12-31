import React, { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Clouds } from '@react-three/drei';
import * as THREE from 'three';
import type { CloudTheme } from '../../types';
import { prefersReducedMotion } from '../../utils/motion';
import { MOODS, TRANSITION, type Mood } from './dayNightConfig';

/** Overrides the chosen view while the CloudOps game has the world in its hands. */
export type Alert = 'incident' | 'resolved' | null;

/** `nightAmount` is the one value behind the Day/Night switch: 0 is day, 1 is night. */
export const view: { nightAmount: number; alert: Alert } = { nightAmount: 0, alert: null };

/** Share of each alert mood laid over the chosen view. */
const alertAmount = { incident: 0, resolved: 0 };

const copyMood = (m: Mood) =>
  Object.fromEntries(
    Object.entries(m).map(([key, value]) => [key, typeof value === 'number' ? value : Array.isArray(value) ? [...value] : value.clone()])
  ) as unknown as Mood;

/** Colours and strengths of this very frame. Everything in the scene reads from here; only `updateMood` writes. */
export const live: Mood = copyMood(MOODS.daylight);

const { lerp, smoothstep } = THREE.MathUtils;

/** live = a blended towards b. */
function blend(a: Mood, b: Mood, t: number) {
  for (const key of Object.keys(live) as Array<keyof Mood>) {
    const to = live[key];
    if (typeof to === 'number') (live as unknown as Record<string, number>)[key] = lerp(a[key] as number, b[key] as number, t);
    else if (Array.isArray(to)) to.forEach((_, i) => (to[i] = lerp((a[key] as number[])[i], (b[key] as number[])[i], t)));
    else if (to instanceof THREE.Color) to.lerpColors(a[key] as THREE.Color, b[key] as THREE.Color, t);
    else (to as THREE.Vector3).lerpVectors(a[key] as THREE.Vector3, b[key] as THREE.Vector3, t).normalize();
  }
}

const approach = (from: number, to: number, step: number) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));

let progress = 0;

function updateMood(theme: CloudTheme, alert: Alert, delta: number) {
  view.alert = alert;
  const step = delta / TRANSITION.seconds;
  progress = approach(progress, theme === 'night' ? 1 : 0, step);
  view.nightAmount = smoothstep(progress, 0, 1);

  alertAmount.resolved = approach(alertAmount.resolved, alert === 'resolved' ? 1 : 0, step);
  // The incident stays underneath until the recovery covers it, so the chosen view never flashes through
  const covered = alert === 'resolved' && alertAmount.resolved < 1;
  if (alert === 'resolved' && !covered) alertAmount.incident = 0;
  else if (!covered) alertAmount.incident = approach(alertAmount.incident, alert === 'incident' ? 1 : 0, step);

  const { daylight, night } = MOODS;
  blend(daylight, night, view.nightAmount);
  // Lamps come up first, then the windows, one group of rooms after another
  live.city[0] = lerp(daylight.city[0], night.city[0], smoothstep(progress, ...TRANSITION.windows));
  live.city[1] = lerp(daylight.city[1], night.city[1], smoothstep(progress, ...TRANSITION.lamps));

  if (alertAmount.incident > 0) blend(live, MOODS.incident, smoothstep(alertAmount.incident, 0, 1));
  if (alertAmount.resolved > 0) blend(live, MOODS.resolved, smoothstep(alertAmount.resolved, 0, 1));
}

/** Moves the whole world between its views. Must be mounted before everything that reads `live`. */
export const DayNight: React.FC<{ theme: CloudTheme; alert: Alert }> = ({ theme, alert }) => {
  // Start in the current view, before the materials of the scene are created
  useState(() => updateMood(theme, alert, Infinity));
  // A slow frame, or returning to a hidden tab, must not skip the transition
  useFrame((_, delta) => updateMood(theme, alert, prefersReducedMotion() ? Infinity : Math.min(delta, 0.1)));
  return null;
};

/** Batches every soft cloud tuft inside it into one draw call, tinted by the current light. */
export const TintedClouds: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const tufts = ref.current?.children.find((child) => child instanceof THREE.InstancedMesh);
    if (tufts) ((tufts as THREE.InstancedMesh).material as THREE.MeshLambertMaterial).color.copy(live.cloud);
  });
  return (
    <Clouds ref={ref} texture="/textures/cloud.png" limit={200} frustumCulled={false}>
      {children}
    </Clouds>
  );
};
