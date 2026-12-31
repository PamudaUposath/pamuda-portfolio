import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Cloud, Float } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { prefersReducedMotion } from '../../../utils/motion';
import { useQuality } from '../../../hooks/useQuality';
import { OCCLUDER_LAYER, noRaycast } from '../StaticBatch';
import { Waterfalls } from '../Water';
import { FALLS, LAND, LOTUS } from './layout';
import { updateCityLight } from './cityLight';
import { Grounds } from './Grounds';
import { Lagoon, MIRROR_LAYER } from './Lagoon';
import { Land } from './Land';
import { LotusTower } from './LotusTower';
import { Skyline } from './Skyline';

/** Ground level above the island's origin. */
const GROUND = 0.94;
/** Lamps and stones are left out when seen from further away. */
const DETAIL_DISTANCE = 45;
const SWAY = THREE.MathUtils.degToRad(5);

/** One hidden solid stands in for the whole island when a pointer or label ray is tested. */
function createProxy() {
  const parts = [
    new THREE.CylinderGeometry(1, 0.97, 0.6, 24).scale(LAND.rx, 1, LAND.rz).translate(LAND.x, -0.3, LAND.z),
    new THREE.ConeGeometry(0.92, LAND.depth, 16).rotateX(Math.PI).scale(LAND.rx, 1, LAND.rz).translate((LAND.x + LAND.tipX) / 2, -LAND.depth / 2, LAND.z),
    new THREE.BoxGeometry(2.6, 4, 1.4).translate(-5.7, 2, -0.6),
    new THREE.BoxGeometry(1.76, 2.5, 1.6).translate(-3.8, 1.25, -0.2),
    new THREE.BoxGeometry(2.4, 3.8, 2.6).translate(-1.75, 1.9, -1.8),
    new THREE.BoxGeometry(2.1, 3.4, 1.6).translate(1.6, 1.7, -2.5),
    new THREE.BoxGeometry(2.4, 4.6, 0.9).translate(3.7, 2.3, -1.1),
    new THREE.CylinderGeometry(0.4, 0.5, LOTUS.h, 8).translate(LOTUS.x, LOTUS.h / 2, LOTUS.z),
    new THREE.CylinderGeometry(LOTUS.podium, LOTUS.podium, 0.5, 12).translate(LOTUS.x, 0.25, LOTUS.z),
  ];
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return merged;
}

interface HomeIslandProps {
  groupRef: React.RefObject<THREE.Group | null>;
  position: [number, number, number];
  isActive: boolean;
  onClick: (e: ThreeEvent<MouseEvent>) => void;
  onPointerOver: (e: ThreeEvent<PointerEvent>) => void;
  onPointerOut: () => void;
  /** The label. */
  children?: React.ReactNode;
}

/** Colombo by the lagoon. The skyline faces +z, the side visitors arrive from. */
export const HomeIsland: React.FC<HomeIslandProps> = ({ groupRef, position, isActive, onClick, onPointerOver, onPointerOut, children }) => {
  const proxy = useMemo(createProxy, []);
  useEffect(() => () => proxy.dispose(), [proxy]);
  const detailRef = useRef<THREE.Group>(null);
  const cityRef = useRef<THREE.Group>(null);
  const nearRef = useRef<THREE.Group>(null);
  const { planarReflection, homeDetail } = useQuality();
  const swayClock = useRef(0);
  const still = prefersReducedMotion();

  useEffect(() => {
    // The merged meshes soften the cloud sea around them, and leave picking to the proxy
    detailRef.current?.traverse((object) => {
      object.raycast = noRaycast;
      const mesh = object as THREE.Mesh;
      const { transparent, alphaTest } = (mesh.material ?? {}) as THREE.Material;
      if (mesh.isMesh && mesh.visible && !transparent && !alphaTest) mesh.layers.enable(OCCLUDER_LAYER);
    });
    cityRef.current?.traverse((object) => object.layers.enable(MIRROR_LAYER));
  }, [homeDetail]);

  useFrame(({ camera }, delta) => {
    updateCityLight(delta);
    if (nearRef.current) nearRef.current.visible = camera.position.length() < DETAIL_DISTANCE;
    if (!groupRef.current || prefersReducedMotion()) return;
    // Sways instead of turning, so the skyline always stays behind the lagoon
    swayClock.current += delta;
    groupRef.current.rotation.y = Math.sin(swayClock.current * 0.18) * SWAY;
  });

  return (
    <group ref={groupRef} position={position}>
      <Float speed={still ? 0 : 1.2} rotationIntensity={0.02} floatIntensity={0.18}>
        <group onClick={onClick} onPointerOver={onPointerOver} onPointerOut={onPointerOut}>
          <group position-y={GROUND}>
            <group ref={detailRef}>
              <group ref={cityRef}>
                <Skyline />
                <LotusTower />
              </group>
              <Land detail={homeDetail} />
              <Lagoon mirrored={planarReflection && isActive} />
              <Grounds nearRef={nearRef} />
              <group position={[LAND.x, 0, LAND.z]}>
                <Waterfalls falls={FALLS} lipRadius={LAND.rx} top={-0.035} bottom={-LAND.depth * 0.84} />
              </group>
            </group>
            <mesh geometry={proxy} visible={false} />
            <Cloud
              seed={10}
              position={[LAND.tipX, -LAND.depth * 1.05, 0.4]}
              segments={14}
              bounds={[6.2, 0.5, 4.6]}
              volume={5}
              smallestVolume={0.5}
              concentrate="outside"
              growth={0.5}
              speed={still ? 0 : 0.12}
              opacity={0.28}
              fade={14}
            />
          </group>
          {children}
        </group>
      </Float>
    </group>
  );
};
