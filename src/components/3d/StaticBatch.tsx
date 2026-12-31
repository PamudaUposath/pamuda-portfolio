import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Put on any object that moves or changes appearance, to keep it and its children out of the batch. */
export const DYNAMIC = { dynamic: true };

/** Meshes on this layer are drawn into the depth pass that softens the cloud sea around rock. */
export const OCCLUDER_LAYER = 1;

export const noRaycast = () => {};

/** Reads colour, roughness, metalness and glow per vertex, so differently finished parts share a draw call. */
function createBatchMaterial(side: THREE.Side) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 finish;\nattribute vec3 glow;\nvarying vec2 vFinish;\nvarying vec3 vGlow;\nvarying vec3 vPlace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position;\nvFinish = finish;\nvGlow = glow;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec2 vFinish;
        varying vec3 vGlow;
        varying vec3 vPlace;
        float bHash(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.zyx + 31.32);
          return fract((p.x + p.y) * p.z);
        }
        float bNoise(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(bHash(i), bHash(i + vec3(1, 0, 0)), f.x), mix(bHash(i + vec3(0, 1, 0)), bHash(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(bHash(i + vec3(0, 0, 1)), bHash(i + vec3(1, 0, 1)), f.x), mix(bHash(i + vec3(0, 1, 1)), bHash(i + vec3(1, 1, 1)), f.x), f.y),
            f.z
          );
        }`
      )
      // Weathering: broad stains and fine grain, strongest on rough materials such as stone
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float wear = bNoise(vPlace * 2.6) * 0.6 + bNoise(vPlace * 11.0) * 0.4;
        float grain = bNoise(vPlace * 46.0) - 0.5;
        float coarse = smoothstep(0.35, 0.85, vFinish.x);
        diffuseColor.rgb *= 1.0 - coarse * (smoothstep(0.35, 0.8, wear) * 0.3 + grain * 0.16);`
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vFinish.x + (wear - 0.5) * 0.18, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vGlow;');
  };
  return material;
}

const batchMaterials = {
  [THREE.FrontSide]: createBatchMaterial(THREE.FrontSide),
  [THREE.DoubleSide]: createBatchMaterial(THREE.DoubleSide),
};
type BatchSide = keyof typeof batchMaterials;

const canBatch = (material: unknown): material is THREE.MeshStandardMaterial =>
  material instanceof THREE.MeshStandardMaterial && !material.transparent && !material.wireframe && !material.map && !material.emissiveMap;

function bake(mesh: THREE.Mesh, material: THREE.MeshStandardMaterial, toBatch: THREE.Matrix4) {
  const geometry = mesh.geometry.clone().applyMatrix4(toBatch);
  geometry.deleteAttribute('uv');
  const count = geometry.attributes.position.count;
  if (!geometry.index) geometry.setIndex(Array.from({ length: count }, (_, i) => i));
  const fill = (name: string, values: number[]) => {
    const data = new Float32Array(count * values.length);
    for (let i = 0; i < count; i++) data.set(values, i * values.length);
    geometry.setAttribute(name, new THREE.BufferAttribute(data, values.length));
  };
  fill('color', material.color.toArray());
  fill('finish', [material.roughness, material.metalness]);
  fill('glow', material.emissive.toArray().map((channel) => channel * material.emissiveIntensity));
  return geometry;
}

/**
 * Merges its opaque, unmoving meshes into one draw call.
 * The originals stay in the graph, hidden, so clicks and label occlusion still hit them.
 */
export const StaticBatch: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const groupRef = useRef<THREE.Group>(null);

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    group.updateWorldMatrix(true, true);
    const toGroup = group.matrixWorld.clone().invert();

    const batches = new Map<string, { material: THREE.Material; meshes: THREE.Mesh[] }>();
    const collect = (object: THREE.Object3D) => {
      if (object.userData.dynamic) return;
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh && canBatch(mesh.material)) {
        // Shared physical materials (glass) are reused as they are
        const material =
          mesh.material instanceof THREE.MeshPhysicalMaterial
            ? mesh.material
            : batchMaterials[(mesh.material.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.FrontSide) as BatchSide];
        const batch = batches.get(material.uuid);
        if (batch) batch.meshes.push(mesh);
        else batches.set(material.uuid, { material, meshes: [mesh] });
      }
      object.children.forEach(collect);
    };
    collect(group);

    const merged: THREE.Mesh[] = [];
    const hidden: THREE.Mesh[] = [];
    for (const { material, meshes } of batches.values()) {
      const parts = meshes.map((mesh) =>
        bake(mesh, mesh.material as THREE.MeshStandardMaterial, toGroup.clone().multiply(mesh.matrixWorld))
      );
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      parts.forEach((part) => part.dispose());
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.raycast = noRaycast;
      group.add(mesh);
      merged.push(mesh);
      for (const original of meshes) {
        original.visible = false;
        hidden.push(original);
      }
    }

    return () => {
      hidden.forEach((mesh) => (mesh.visible = true));
      merged.forEach((mesh) => {
        group.remove(mesh);
        mesh.geometry.dispose();
      });
    };
  }, []);

  return <group ref={groupRef}>{children}</group>;
};
