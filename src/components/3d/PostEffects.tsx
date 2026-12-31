import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  Bloom,
  DepthOfField,
  EffectComposer,
  EffectGroup,
  N8AO,
  SMAA,
  ToneMapping,
  Vignette,
  wrapEffect,
} from '@react-three/postprocessing';
import { Effect, ToneMappingMode, type DepthOfFieldEffect } from 'postprocessing';
import * as THREE from 'three';
import { live } from './dayNight';
import type { IslandId } from '../../types';
import { ISLANDS } from '../../data/islands';
import { orbitStore } from '../../hooks/useOrbitState';
import { useQuality } from '../../hooks/useQuality';

/**
 * Saturation and contrast in one step. The stock effects push the darkest colours below zero, which
 * becomes NaN between their colour conversions, and SMAA then smears it into cyan fringes.
 */
class GradeEffect extends Effect {
  constructor() {
    super(
      'GradeEffect',
      /* glsl */ `uniform float saturation;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec3 color = clamp(inputColor.rgb, 0.0, 1.0);
        float average = (color.r + color.g + color.b) / 3.0;
        color = max(color + (color - average) * saturation, 0.0);
        color = (sRGBTransferOETF(vec4(color, 1.0)).rgb - 0.48) / 0.82 + 0.5;
        outputColor = vec4(sRGBToLinear(vec4(clamp(color, 0.0, 1.0), 1.0)).rgb, inputColor.a);
      }`,
      { uniforms: new Map([['saturation', new THREE.Uniform(0.135)]]) }
    );
  }
}
const Grade = wrapEffect(GradeEffect);

const FIXED_ISLANDS: IslandId[] = ['home', 'identity', 'about'];
const Y_AXIS = new THREE.Vector3(0, 1, 0);

/** N8AO would otherwise redraw every transparent cloud twice to refine AO behind it. */
const skipTransparencyPass = (
  pass: { autoDetectTransparency: boolean; configuration: { transparencyAware: boolean } } | null
) => {
  if (!pass) return;
  pass.autoDetectTransparency = false;
  pass.configuration.transparencyAware = false;
};

/**
 * Lens chain: AO, (depth of field), bloom, tone mapping, grade, vignette, anti-aliasing.
 * The composer turns the renderer's own tone mapping off, so it happens exactly once.
 */
export const PostEffects: React.FC<{ activeIsland: IslandId | null }> = ({ activeIsland }) => {
  const gradeRef = useRef<GradeEffect>(null);
  const dofRef = useRef<DepthOfFieldEffect>(null);
  const { ambientOcclusion, depthOfField } = useQuality();

  // Keep focus on the selected island while it travels along its orbit
  useFrame(() => {
    const saturation = gradeRef.current?.uniforms.get('saturation');
    if (saturation) saturation.value = live.saturation;
    const target = dofRef.current?.target;
    if (!target || !activeIsland) return;
    const isFixed = FIXED_ISLANDS.includes(activeIsland);
    const island = ISLANDS.find((i) => i.id === (isFixed ? 'home' : activeIsland));
    if (!island) return;
    target.fromArray(island.position);
    if (!isFixed) target.applyAxisAngle(Y_AXIS, orbitStore.getAngle());
  });

  return (
    <EffectComposer multisampling={0}>
      {ambientOcclusion && (
        <N8AO ref={skipTransparencyPass} aoRadius={1.4} distanceFalloff={1} intensity={2.4} color="#1a1230" quality={depthOfField ? 'medium' : 'performance'} halfRes />
      )}
      {/* Focus falls off over 60 units, so the selected island (at most 6 across) stays sharp. Home is shown without: its sky and stars are part of the picture */}
      {depthOfField && (
        <EffectGroup enabled={activeIsland !== null && !FIXED_ISLANDS.includes(activeIsland)}>
          <DepthOfField ref={dofRef} target={[0, 0, 0]} worldFocusRange={60} bokehScale={0.9} resolutionScale={0.5} />
        </EffectGroup>
      )}
      <EffectGroup>
        <Bloom mipmapBlur luminanceThreshold={1.2} luminanceSmoothing={0.15} intensity={0.45} radius={0.7} />
        <ToneMapping mode={ToneMappingMode.AGX} />
        <Grade ref={gradeRef} />
        <Vignette offset={0.25} darkness={0.3} />
      </EffectGroup>
      {/* Separate pass: SMAA must sample the finished, tone-mapped image */}
      <EffectGroup>
        <SMAA />
      </EffectGroup>
    </EffectComposer>
  );
};
