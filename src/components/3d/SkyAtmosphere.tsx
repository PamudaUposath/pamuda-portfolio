import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useQuality } from '../../hooks/useQuality';
import { applyMood, createSkyMaterial } from './atmosphere';
import { live } from './dayNight';
import { KEY_POSITION } from './dayNightConfig';

const SUN_DISTANCE = 420;

/** Soft radial falloff: a small hot core inside a wide, faint glow. */
function createGlowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.min(1, Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2));
      const edge = (1 - r) * (1 - r);
      const value = edge * (0.75 * Math.exp(-r * r * 260) + 0.25 * Math.exp(-r * 6));
      const i = (y * size + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = Math.round(value * 255);
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return new THREE.CanvasTexture(canvas);
}

export const SkyAtmosphere: React.FC = () => {
  const skyRef = useRef<THREE.Group>(null);
  const sunRef = useRef<THREE.Sprite>(null);
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const fogRef = useRef<THREE.Fog>(null);

  const skyMaterial = useMemo(() => createSkyMaterial(live), []);
  const glowTexture = useMemo(createGlowTexture, []);
  const { shadowMapSize, shadowInterval } = useQuality();
  const frame = useRef(0);

  useEffect(() => {
    const shadow = keyRef.current?.shadow;
    if (!shadow || shadow.mapSize.x === shadowMapSize) return;
    shadow.mapSize.setScalar(shadowMapSize);
    // Three only allocates a shadow map when there is none
    shadow.map?.dispose();
    shadow.map = null;
  }, [shadowMapSize]);

  useEffect(
    () => () => {
      skyMaterial.dispose();
      glowTexture.dispose();
    },
    [skyMaterial, glowTexture]
  );

  useFrame(({ gl, camera }) => {
    gl.shadowMap.autoUpdate = frame.current++ % shadowInterval === 0;
    const key = keyRef.current;
    const rim = rimRef.current;
    const hemi = hemiRef.current;
    const ambient = ambientRef.current;
    const sun = sunRef.current;
    if (!key || !rim || !hemi || !ambient || !sun) return;

    applyMood(skyMaterial.uniforms, live);
    gl.toneMappingExposure = live.exposure;
    fogRef.current?.color.copy(live.fog);

    key.color.copy(live.key);
    key.intensity = live.keyIntensity;
    rim.color.copy(live.rim);
    rim.intensity = live.rimIntensity;
    hemi.color.copy(live.hemiSky);
    hemi.groundColor.copy(live.hemiGround);
    hemi.intensity = live.hemiIntensity;
    ambient.color.copy(live.ambient);
    ambient.intensity = live.ambientIntensity;

    // The sky is infinitely far away, so dome and sun travel with the camera
    skyRef.current?.position.copy(camera.position);
    sun.visible = live.sunDisc > 0.01;
    sun.position.copy(live.sunDirection).multiplyScalar(SUN_DISTANCE);
    // Above 1 on purpose: the core is one of the few things allowed to bloom
    sun.material.color.copy(live.sun).multiplyScalar(6 * live.sunDisc);
  });

  return (
    <>
      <group ref={skyRef}>
        <mesh material={skyMaterial} renderOrder={-2} frustumCulled={false}>
          <sphereGeometry args={[450, 36, 24]} />
        </mesh>
        <sprite ref={sunRef} scale={[260, 260, 1]} renderOrder={-1}>
          <spriteMaterial map={glowTexture} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} transparent />
        </sprite>
      </group>

      {/* Sun or moon from the upper front left, so the faces towards the camera are lit.
          The shadow frustum hugs the archipelago: radius 34, seen from 34 degrees up. */}
      <directionalLight
        ref={keyRef}
        position={KEY_POSITION}
        castShadow
        shadow-camera-near={8}
        shadow-camera-far={96}
        shadow-camera-left={-35}
        shadow-camera-right={35}
        shadow-camera-top={28}
        shadow-camera-bottom={-24}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
        shadow-radius={2.5}
      />

      {/* Rim from the back right */}
      <directionalLight ref={rimRef} position={[50, 24, -58]} />

      {/* Cool, low fill: most ambient light now comes from the environment map */}
      <hemisphereLight ref={hemiRef} />
      <ambientLight ref={ambientRef} />

      <fog ref={fogRef} attach="fog" args={['#ffffff', 50, 250]} />
    </>
  );
};
