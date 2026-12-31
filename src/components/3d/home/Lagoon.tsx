import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { noiseGLSL, waterTime } from '../Water';
import { cityGLSL, cityUniforms } from './cityLight';
import { LIP } from './ground';
import { LAGOON, LOTUS, WATERFALL } from './layout';

/** Objects and lights on this layer appear in the lagoon's mirror image. */
export const MIRROR_LAYER = 2;
const LEVEL = -0.02;

function createWater() {
  const basin = new THREE.CircleGeometry(1, 72).scale(LAGOON.rx * 1.03, LAGOON.rz * 1.03, 1).rotateX(-Math.PI / 2).translate(LAGOON.x, 0, LAGOON.z);
  const from = LAGOON.z + LAGOON.rz * 0.9;
  const outlet = new THREE.PlaneGeometry(WATERFALL.w * 0.98, LIP - from).rotateX(-Math.PI / 2).translate(WATERFALL.x, 0, (LIP + from) / 2);
  const merged = mergeGeometries([basin, outlet]);
  basin.dispose();
  outlet.dispose();
  return merged;
}

function createWaterMaterial() {
  const uniforms = {
    ...cityUniforms,
    time: waterTime,
    eye: { value: new THREE.Vector3() },
    mirror: { value: null as THREE.Texture | null },
    mirrorMatrix: { value: new THREE.Matrix4() },
    mirrorStrength: { value: 0 },
  };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.1, envMapIntensity: 0.14 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 mirrorMatrix;\nvarying vec3 vWater;\nvarying vec4 vMirror;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWater = position;\nvMirror = mirrorMatrix * vec4(position, 1.0);');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform float time;
        uniform vec3 eye;
        uniform sampler2D mirror;
        uniform float mirrorStrength;
        uniform mat3 normalMatrix;
        varying vec3 vWater;
        varying vec4 vMirror;
        float foam;
        vec2 slope;
        ${noiseGLSL}
        ${cityGLSL}
        float ripples(vec2 p) {
          return wNoise(vec2(p.x * 1.6, p.y * 4.0) + vec2(time * 0.2, time * 0.3)) * 0.5
            + wNoise(vec2(p.x * 4.0, p.y * 10.0) - vec2(time * 0.25, time * 0.45)) * 0.32
            + wNoise(vec2(p.x * 9.0, p.y * 21.0) + vec2(-time * 0.4, time * 0.5)) * 0.18;
        }
        // Lights of the skyline drawn out into long columns, broken up by the ripples
        vec3 columns(vec3 ray, float dash) {
          vec3 light = vec3(0.0);
          float reach = (-1.3 - vWater.z) / min(ray.z, -0.05);
          float x = vWater.x + ray.x * reach + slope.x * 0.16;
          float lamps = wNoise(vec2(x * 7.5, 3.0));
          lamps = smoothstep(0.55, 0.85, lamps) + 0.35 * smoothstep(0.6, 0.9, wNoise(vec2(x * 15.0, 8.0)));
          lamps *= smoothstep(-6.9, -6.3, x) * smoothstep(5.2, 4.6, x);
          light += mix(vec3(1.0, 0.4, 0.07), vec3(1.0, 0.56, 0.18), wNoise(vec2(x * 3.0, 1.0))) * lamps;
          // The Lotus Tower: a green column, with the pink of the bud further out
          float far = (${LOTUS.z.toFixed(2)} - vWater.z) / min(ray.z, -0.05);
          float shaft = (vWater.x + ray.x * far + slope.x * 0.2 - ${LOTUS.x.toFixed(2)}) / 0.34;
          float near = exp(-shaft * shaft);
          float side = exp(-pow(shaft + 2.0, 2.0) * 1.6);
          light = mix(light, vec3(0.03, 0.85, 0.2), near * 0.9);
          light = mix(light, vec3(0.95, 0.12, 0.5) * 0.8, side * 0.75 * smoothstep(0.2, 1.4, vWater.z));
          float fade = smoothstep(4.9, 1.2, vWater.z);
          return light * dash * mix(0.18, 1.0, fade);
        }`
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        vec2 inLagoon = (vWater.xz - vec2(${LAGOON.x.toFixed(2)}, ${LAGOON.z.toFixed(2)})) / vec2(${LAGOON.rx.toFixed(2)}, ${LAGOON.rz.toFixed(2)});
        float shore = length(inLagoon) + (wNoise(vWater.xz * 1.6) - 0.5) * 0.05;
        float outlet = smoothstep(0.62, 0.4, abs(vWater.x - ${WATERFALL.x.toFixed(2)})) * step(${LAGOON.z.toFixed(2)}, vWater.z);
        diffuseColor.rgb = mix(vec3(0.004, 0.03, 0.075), vec3(0.02, 0.13, 0.18), smoothstep(0.55, 1.0, shore));
        float day = 1.0 - cityAt(vWater.x).y;
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.002, 0.028, 0.05), vec3(0.012, 0.1, 0.12), smoothstep(0.5, 1.0, shore)), day);
        float broken = smoothstep(0.4, 0.7, wNoise(vWater.xz * 7.0 + time * 0.25));
        foam = smoothstep(0.955, 0.995, shore + sin(time * 0.7 + vWater.x) * 0.008) * broken * 0.55 * (1.0 - outlet);
        foam += outlet * smoothstep(4.75, 5.3, vWater.z) * smoothstep(0.35, 0.7, wNoise(vec2(vWater.x * 9.0, vWater.z * 2.5 - time * 1.6))) * 0.7;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.85, 0.92), foam);`
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.8, foam);')
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        float r0 = ripples(vWater.xz);
        slope = vec2(ripples(vWater.xz + vec2(0.03, 0.0)) - r0, ripples(vWater.xz + vec2(0.0, 0.03)) - r0) / 0.03;
        normal = normalize(normalMatrix * vec3(-slope.x, 1.0 / mix(0.035, 0.014, day), -slope.y));`
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `vec3 ray = reflect(normalize(vWater - eye), vec3(0.0, 1.0, 0.0));
        float glow = cityAt(vWater.x).y;
        float dash = 0.28 + 0.8 * smoothstep(-0.5, 1.5, slope.y);
        vec3 seen = columns(ray, dash) * glow * 0.85;
        // By day only the green of the Lotus Tower shows softly
        float shaftDay = (vWater.x + ray.x * (${LOTUS.z.toFixed(2)} - vWater.z) / min(ray.z, -0.05) + slope.x * 0.12 - ${LOTUS.x.toFixed(2)}) / 0.36;
        seen += vec3(0.03, 0.34, 0.12) * exp(-shaftDay * shaftDay) * (0.45 + 0.55 * dash) * (1.0 - glow);
        if (mirrorStrength > 0.01) {
          vec2 at = vMirror.xy / vMirror.w + vec2(slope.x * 0.0012, 0.0);
          vec4 image = vec4(0.0);
          // Ripples smear the mirror image downwards
          for (int i = 0; i < 6; i++) image += texture2D(mirror, at + vec2(0.0, slope.y * 0.004 - float(i) * 0.007));
          image /= 6.0;
          seen = mix(seen, seen * 0.95 + min(image.rgb, vec3(2.0)) * mix(vec3(0.62, 0.9, 0.86) * (0.2 + 0.16 * dash), vec3(1.0, 0.72, 0.42) * (0.02 + 0.3 * dash), glow), image.a * mirrorStrength);
        }
        totalEmissiveRadiance = (seen + vec3(0.002, 0.014, 0.04) * glow) * (1.0 - foam) * smoothstep(1.02, 0.96, shore - outlet);`
      );
  };
  return { material, uniforms };
}

/** Renders the skyline as seen from below the water, into a small texture. */
function useMirror(meshRef: React.RefObject<THREE.Mesh | null>, uniforms: ReturnType<typeof createWaterMaterial>['uniforms'], enabled: boolean) {
  const scene = useThree((state) => state.scene);
  const parts = useMemo(() => {
    const camera = new THREE.PerspectiveCamera();
    camera.layers.set(MIRROR_LAYER);
    return { camera, up: new THREE.Vector3(), point: new THREE.Vector3(), eye: new THREE.Vector3(), aim: new THREE.Vector3(), rotation: new THREE.Matrix4() };
  }, []);
  const target = useMemo(() => (enabled ? new THREE.WebGLRenderTarget(768, 432, { type: THREE.HalfFloatType }) : null), [enabled]);
  useEffect(() => () => target?.dispose(), [target]);

  useEffect(() => {
    if (enabled) scene.traverse((object) => (object as THREE.Light).isLight && object.layers.enable(MIRROR_LAYER));
  }, [enabled, scene]);

  useFrame(({ gl, camera }, delta) => {
    const mesh = meshRef.current;
    const strength = uniforms.mirrorStrength;
    strength.value = target ? THREE.MathUtils.damp(strength.value, 1, 3, delta) : 0;
    if (!mesh) return;
    mesh.updateWorldMatrix(true, false);
    mesh.worldToLocal(uniforms.eye.value.copy(camera.position));
    if (!target) return;

    const { camera: below, up, point, eye, aim, rotation } = parts;
    up.set(0, 1, 0).transformDirection(mesh.matrixWorld);
    point.setFromMatrixPosition(mesh.matrixWorld);
    const flip = (v: THREE.Vector3) => v.sub(point).reflect(up).add(point);
    camera.updateMatrixWorld();
    rotation.extractRotation(camera.matrixWorld);
    flip(eye.setFromMatrixPosition(camera.matrixWorld));
    aim.set(0, 0, -1).applyMatrix4(rotation).add(camera.position);
    flip(aim);
    below.position.copy(eye);
    below.up.set(0, 1, 0).applyMatrix4(rotation).reflect(up);
    below.lookAt(aim);
    below.updateMatrixWorld();
    below.projectionMatrix.copy(camera.projectionMatrix);
    below.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    uniforms.mirrorMatrix.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(below.projectionMatrix)
      .multiply(below.matrixWorldInverse)
      .multiply(mesh.matrixWorld);

    // The lagoon must not sample the texture it is drawn into; it is not on the mirror layer
    const previous = { target: gl.getRenderTarget(), alpha: gl.getClearAlpha(), shadows: gl.shadowMap.autoUpdate };
    gl.shadowMap.autoUpdate = false;
    gl.setRenderTarget(target);
    gl.setClearAlpha(0);
    gl.clear();
    gl.render(scene, below);
    gl.setRenderTarget(previous.target);
    gl.setClearAlpha(previous.alpha);
    gl.shadowMap.autoUpdate = previous.shadows;
    uniforms.mirror.value = target.texture;
  });
}

/** Dark water carrying the city's lights. `mirrored` adds a true reflection of the skyline. */
export const Lagoon: React.FC<{ mirrored: boolean }> = ({ mirrored }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const geometry = useMemo(createWater, []);
  const { material, uniforms } = useMemo(createWaterMaterial, []);
  useEffect(() => () => [geometry, material].forEach((r) => r.dispose()), [geometry, material]);
  useMirror(meshRef, uniforms, mirrored);
  return <mesh ref={meshRef} geometry={geometry} material={material} position-y={LEVEL} receiveShadow />;
};
