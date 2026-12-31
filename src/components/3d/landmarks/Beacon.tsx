import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DYNAMIC } from '../StaticBatch';

/** Aircraft warning light: two short flashes, then a pause. `slow` swells and fades instead. */
export const Beacon: React.FC<{ at: [number, number, number]; r?: number; phase?: number; slow?: boolean }> = ({ at, r = 0.045, phase = 0, slow = false }) => {
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    const t = (clock.elapsedTime + phase) % 2.4;
    const on = t < 0.12 || (t > 0.3 && t < 0.42);
    const steady = 0.8 + 5.5 * THREE.MathUtils.smoothstep(Math.sin((clock.elapsedTime + phase) * 1.6), -0.2, 0.7);
    if (materialRef.current) materialRef.current.emissiveIntensity = slow ? steady : on ? 7 : 0.6;
  });
  return (
    <mesh position={at} userData={DYNAMIC}>
      <sphereGeometry args={[r, 10, 8]} />
      <meshStandardMaterial ref={materialRef} color="#ff5a4a" emissive="#ff3a2a" />
    </mesh>
  );
};
