import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { applyMood, createSkyMaterial } from './atmosphere';
import { live } from './dayNight';
import { KEY_POSITION } from './dayNightConfig';
import { glassMaterial } from './materials';

/** Keeps the shared glass pointed at the current environment map. */
const GlassEnvironment: React.FC = () => {
  const scene = useThree((state) => state.scene);

  useFrame(() => {
    if (glassMaterial.envMap === scene.environment) return;
    // Only the null <-> texture switch changes the shader
    if (!glassMaterial.envMap || !scene.environment) glassMaterial.needsUpdate = true;
    glassMaterial.envMap = scene.environment;
  });

  useEffect(
    () => () => {
      glassMaterial.envMap = null;
      glassMaterial.needsUpdate = true;
    },
    []
  );

  return null;
};

/** During a transition the reflections are captured again this often, in seconds. */
const CAPTURE_INTERVAL = 0.25;

/** Changes whenever the light has changed enough to show in reflections. */
const lightKey = () => live.keyIntensity + live.envIntensity * 10 + live.zenith.b * 100 + live.horizonWarm.r * 1000;

/**
 * Image-based lighting captured from a small local scene, again only while the light changes.
 * It lights materials only; the visible sky is drawn by SkyAtmosphere.
 *
 * No `key` on <Environment>: remounting it would leak three's prefiltered map.
 * New children make it re-capture into the same target instead.
 */
export const SceneEnvironment: React.FC = React.memo(() => {
  const skyMaterial = useMemo(() => createSkyMaterial(live), []);
  useEffect(() => () => skyMaterial.dispose(), [skyMaterial]);
  const capture = () => ({
    light: lightKey(),
    key: live.key.clone().multiplyScalar(live.keyIntensity * 0.7),
    rim: live.rim.clone().multiplyScalar(live.rimIntensity * 1.6),
    sky: live.hemiSky.clone().multiplyScalar(live.hemiIntensity * 2.2),
    ground: live.hemiGround.clone().multiplyScalar(live.hemiIntensity * 1.6),
  });
  const [mood, setMood] = useState(capture);
  const last = useRef({ light: mood.light, age: 0 });

  useFrame(({ scene }, delta) => {
    scene.environmentIntensity = live.envIntensity;
    last.current.age += delta;
    if (last.current.age < CAPTURE_INTERVAL || last.current.light === lightKey()) return;
    last.current = { light: lightKey(), age: 0 };
    applyMood(skyMaterial.uniforms, live);
    setMood(capture());
  });

  return (
    <>
      <Environment
        frames={1}
        resolution={256}
        background={false}
      >
        <mesh material={skyMaterial}>
          <sphereGeometry args={[100, 32, 24]} />
        </mesh>
        {/* Key softbox, matching the directional key light */}
        <Lightformer form="rect" color={mood.key} position={KEY_POSITION} scale={[26, 18]} />
        {/* Low light behind the scene, for bright edges on glass and metal */}
        <Lightformer form="circle" color={mood.rim} position={[28, 8, -44]} scale={[20, 20]} />
        {/* Cool sky fill from the right */}
        <Lightformer form="rect" color={mood.sky} position={[44, 18, 12]} scale={[40, 26]} />
        {/* Light bounced up from the cloud sea */}
        <Lightformer form="circle" color={mood.ground} position={[0, -30, 0]} scale={[90, 90]} />
      </Environment>
      <GlassEnvironment />
    </>
  );
});
