import * as THREE from 'three';

/**
 * Coated architectural glass shared by every tower and pane.
 *
 * three.js ignores `envMapIntensity` for maps coming from `scene.environment`, so
 * SceneEnvironment binds the environment to this material directly to make it count.
 */
export const glassMaterial = new THREE.MeshPhysicalMaterial({
  color: '#1b4a7d',
  metalness: 0,
  roughness: 0.08,
  ior: 1.8,
  envMapIntensity: 1.8,
});
