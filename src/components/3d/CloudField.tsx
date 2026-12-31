import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Cloud } from '@react-three/drei';
import * as THREE from 'three';
import { useQuality } from '../../hooks/useQuality';
import { prefersReducedMotion } from '../../utils/motion';
import { CloudSea } from './CloudSea';
import { SkyLife } from './SkyLife';

const DRIFTING_WISPS: Array<{ position: [number, number, number]; size: number }> = Array.from({ length: 10 }, (_, i) => {
  const angle = i * 2.399;
  const near = i < 4;
  const r = near ? 12 + i * 0.8 : 42 + i * 5;
  return { position: [Math.cos(angle) * r, near ? -3.4 : -0.5 + (i % 3) * 1.6, Math.sin(angle) * r], size: near ? 4 : 11 };
});

export const CloudField: React.FC = () => {
  const driftRef = useRef<THREE.Group>(null);
  const { wisps } = useQuality();

  useFrame((_, delta) => {
    if (driftRef.current && !prefersReducedMotion()) driftRef.current.rotation.y += delta * 0.012;
  });

  return (
    <group>
      <CloudSea />
      <SkyLife />

      {/* Loose wisps drifting above the sea, between and beyond the islands */}
      <group ref={driftRef}>
        {DRIFTING_WISPS.slice(0, Math.round(DRIFTING_WISPS.length * wisps)).map(({ position, size }, i) => (
          <Cloud
            key={i}
            seed={i + 40}
            position={position}
            segments={5}
            bounds={[size * 1.3, size * 0.16, size * 0.6]}
            volume={size}
            growth={size * 0.15}
            speed={0.08}
            opacity={0.3}
            fade={30}
          />
        ))}
      </group>
    </group>
  );
};
