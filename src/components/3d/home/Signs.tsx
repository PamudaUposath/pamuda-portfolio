import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cityGLSL, cityUniforms } from './cityLight';
import { DREAMS_SIGN } from './cityOfDreams';
import { SHORT_SLOPE, SIGN_BAND, slicedTop } from './curvedTowers';
import { CURVED_SHORT, SHANGRI_LA } from './layout';

/** The names on one sheet, one above the other. */
function createLettering() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 576;
  const ink = canvas.getContext('2d')!;
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  // Dark glass behind the first name, so neither windows nor sky disturb it
  ink.fillStyle = 'rgba(16, 24, 36, 0.92)';
  ink.fillRect(0, 0, 1024, 190);
  ink.fillStyle = '#ffffff';
  ink.font = '700 142px Arial, Helvetica, sans-serif';
  ink.fillText('ITC RATNADIPA', 512, 96, 1000);
  ink.fillStyle = '#f0b63c';
  ink.font = '700 190px Georgia, "Times New Roman", serif';
  ink.fillText('Shangri-La', 512, 276, 1000);
  ink.fillStyle = '#ffffff';
  ink.font = '700 118px Arial, Helvetica, sans-serif';
  ink.fillText('CITY OF DREAMS', 512, 446, 1000);
  ink.font = '700 66px Arial, Helvetica, sans-serif';
  ink.fillText('SRI LANKA', 512, 536, 1000);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The first sign follows the curved wall and its sloping roof line, turned a little towards the lagoon, the others are flat. */
function createPlates() {
  const curved = new THREE.PlaneGeometry(1, 1, 24, 1);
  const { x, z, w, d } = CURVED_SHORT;
  const top = slicedTop(CURVED_SHORT, SHORT_SLOPE);
  const { position, uv } = curved.attributes as Record<string, THREE.BufferAttribute>;
  for (let i = 0; i < position.count; i++) {
    const a = 0.2 + THREE.MathUtils.lerp(-0.98, 0.98, uv.getX(i));
    const px = Math.sin(a) * w * 0.5, v = uv.getY(i);
    position.setXYZ(i, x + px * 1.07, top(px) - SIGN_BAND + 0.04 + v * 0.26, z + Math.cos(a) * d * 0.5 * 1.07);
    uv.setY(i, (2 + v) / 3);
  }
  curved.computeVertexNormals();
  const flat = (width: number, height: number, row: number) => {
    const plate = new THREE.PlaneGeometry(width, height);
    const rows = plate.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < rows.count; i++) rows.setY(i, (row + rows.getY(i)) / 3);
    return plate;
  };
  const parts = [
    curved,
    flat(1.0, 0.24, 1).translate(SHANGRI_LA.x + 0.12, SHANGRI_LA.h - 0.48, SHANGRI_LA.z + SHANGRI_LA.d / 2 + 0.015),
    flat(1.06, 0.32, 0).translate(DREAMS_SIGN.x, DREAMS_SIGN.y, DREAMS_SIGN.z),
  ];
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return merged;
}

/** Names on the three hotels, softly lit at night. */
export const Signs: React.FC = () => {
  const { geometry, texture, material } = useMemo(() => {
    const texture = createLettering();
    const material = new THREE.MeshStandardMaterial({ map: texture, transparent: true, depthWrite: false, roughness: 0.6 });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, cityUniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vPlaceX;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlaceX = position.x;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying float vPlaceX;\n${cityGLSL}`)
        // Never quite unlit, so the names can be read in the shade
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * (0.25 + 1.1 * cityAt(vPlaceX).y);');
    };
    return { geometry: createPlates(), texture, material };
  }, []);
  useEffect(() => () => [geometry, texture, material].forEach((r) => r.dispose()), [geometry, texture, material]);
  return <mesh geometry={geometry} material={material} renderOrder={-0.1} />;
};
