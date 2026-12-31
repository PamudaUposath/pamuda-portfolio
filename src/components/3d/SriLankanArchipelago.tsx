import React, { useEffect, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Cloud } from '@react-three/drei';
import * as THREE from 'three';
import { islandNames, type IslandId } from '../../types';
import { ISLANDS } from '../../data/islands';
import { orbitStore } from '../../hooks/useOrbitState';
import { useQuality } from '../../hooks/useQuality';
import { prefersReducedMotion } from '../../utils/motion';
import { FloatingIslandBase, groundLevel, type Plants } from './FloatingIslandBase';
import { Island3DLabel } from './Island3DLabel';
import { StaticBatch } from './StaticBatch';
import { HomeIsland } from './home/HomeIsland';
import { LANDMARKS } from './landmarks/landmarks';

/** Wisps that circle along the island track. */
const TRACK_WISPS: Array<[number, number, number]> = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * Math.PI * 2;
  const r = 21.0 + (i % 2 === 0 ? 1.6 : -1.4);
  return [Math.cos(angle) * r, -3.4 + (i % 3) * 0.35, Math.sin(angle) * r];
});

const ISLAND_HEIGHT = 1.3;
const PLANTS: Plants = { palms: 6, trees: 7, shrubs: 38, tufts: 380, scale: 0.85 };
const isLandmarkBuilt = (x: number, z: number) => Math.hypot(x, z) < 2.25;

interface OrbitIsland {
  id: keyof typeof LANDMARKS;
  radius: number;
  sublabel: string;
  icon: string;
}

const ORBIT_ISLANDS: OrbitIsland[] = [
  { id: 'projects', radius: 3.6, sublabel: 'Verified Software', icon: '📁' },
  { id: 'skills', radius: 3.5, sublabel: 'Cloud & DevOps', icon: '💻' },
  { id: 'experience', radius: 3.5, sublabel: 'Engineering Roles', icon: '💼' },
  { id: 'achievements', radius: 3.6, sublabel: 'Awards & Honors', icon: '🏆' },
  { id: 'leadership', radius: 3.6, sublabel: 'AWS Student Builders', icon: '👥' },
  { id: 'publications', radius: 3.5, sublabel: 'Research Articles', icon: '📖' },
  { id: 'opensource', radius: 3.6, sublabel: 'Global Repos', icon: '🌐' },
  { id: 'education', radius: 3.7, sublabel: 'University of Jaffna', icon: '🎓' },
  { id: 'certifications', radius: 3.6, sublabel: 'AWS & Tech Credentials', icon: '📜' },
  { id: 'contact', radius: 3.5, sublabel: 'Direct Message & CV', icon: '✉️' },
];

const getIsland = (id: IslandId) => ISLANDS.find((island) => island.id === id) ?? ISLANDS[0];
const isHome = (id: IslandId | null) => id === 'home' || id === 'identity' || id === 'about';

interface ArchipelagoProps {
  activeIsland: IslandId | null;
  onSelectIsland: (id: IslandId) => void;
  onHoverIsland?: (id: IslandId | null) => void;
  showLabels?: boolean;
}

export const SriLankanArchipelago: React.FC<ArchipelagoProps> = ({
  activeIsland,
  onSelectIsland,
  onHoverIsland,
  showLabels = true,
}) => {
  const [hoveredIsland, setHoveredIsland] = useState<IslandId | null>(null);
  const { wisps } = useQuality();

  const homeGroupRef = useRef<THREE.Group>(null);
  const orbitGroupRef = useRef<THREE.Group>(null);
  const autoCloudTrackRef = useRef<THREE.Group>(null);
  const currentOrbitAngle = useRef<number>(orbitStore.getAngle());
  const [isHomeMounted, setIsHomeMounted] = useState<boolean>(false);

  useEffect(() => {
    if (homeGroupRef.current) setIsHomeMounted(true);
  }, []);

  // Home is viewed from low in front, through the widest opening of the ring. Turn that opening to the front.
  const isHomeActive = isHome(activeIsland);
  useEffect(() => {
    if (isHomeActive) orbitStore.setTargetAngle(Math.round(orbitStore.getTargetAngle() / (Math.PI * 2)) * Math.PI * 2);
  }, [isHomeActive]);

  useFrame((_, delta) => {
    const drift = prefersReducedMotion() ? 0 : delta;

    // The other islands circle it while nothing is selected or hovered
    if (!activeIsland && !hoveredIsland) {
      orbitStore.setTargetAngle(orbitStore.getTargetAngle() + drift * 0.035);
    }
    currentOrbitAngle.current = THREE.MathUtils.damp(currentOrbitAngle.current, orbitStore.getTargetAngle(), 5.0, delta);
    orbitStore.setAngle(currentOrbitAngle.current);
    if (orbitGroupRef.current) {
      orbitGroupRef.current.rotation.y = currentOrbitAngle.current;
      // Like gondolas on a wheel: every landmark keeps facing the default camera
      orbitGroupRef.current.children.forEach((island, i) => {
        island.rotation.y = -currentOrbitAngle.current;
        // The two that would stand behind Home's skyline wait below the clouds while it is viewed
        const { id } = ORBIT_ISLANDS[i];
        if (id !== 'skills' && id !== 'experience') return;
        const level = getIsland(id).position[1] - (isHomeActive ? 13 : 0);
        island.position.y = prefersReducedMotion() ? level : THREE.MathUtils.damp(island.position.y, level, 2.2, delta);
        island.visible = island.position.y > getIsland(id).position[1] - 10;
      });
    }

    if (autoCloudTrackRef.current) autoCloudTrackRef.current.rotation.y += drift * 0.045;
  });

  const handlePointerOver = (id: IslandId, e?: ThreeEvent<PointerEvent>) => {
    e?.stopPropagation();
    setHoveredIsland(id);
    onHoverIsland?.(id);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    setHoveredIsland(null);
    onHoverIsland?.(null);
    document.body.style.cursor = 'default';
  };

  // In the overview every label shows; once an island is selected, only its own
  const shouldShowLabel = (id: IslandId) =>
    showLabels && (!activeIsland || (id === 'home' ? isHome(activeIsland) : activeIsland === id));

  const pointerHandlers = (id: IslandId) => ({
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      onSelectIsland(id);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => handlePointerOver(id, e),
    onPointerOut: handlePointerOut,
  });

  const interaction = (id: IslandId) => ({
    isActive: id === 'home' ? isHomeActive : activeIsland === id,
    isHovered: hoveredIsland === id,
    ...pointerHandlers(id),
  });

  const label = (id: IslandId, sublabel: string, icon: string) => {
    if (!shouldShowLabel(id)) return null;
    const { isActive, isHovered } = interaction(id);
    return (
      <Island3DLabel
        label={islandNames[id]}
        sublabel={sublabel}
        icon={icon}
        isActive={isActive}
        isHovered={isHovered}
        isHomeIsland={id === 'home'}
        onClick={() => onSelectIsland(id)}
        onPointerOver={() => handlePointerOver(id)}
        onPointerOut={handlePointerOut}
        occludeRef={id !== 'home' && isHomeMounted ? homeGroupRef : undefined}
      />
    );
  };

  const home = getIsland('home');

  return (
    <group>
      <HomeIsland {...pointerHandlers('home')} groupRef={homeGroupRef} position={home.position} isActive={isHomeActive}>
        <group position={[0, 0.75, 0]}>{label('home', 'Colombo, Sri Lanka', '🏠')}</group>
      </HomeIsland>

      {/* Wisps drifting along the circular island track */}
      <group ref={autoCloudTrackRef}>
        {TRACK_WISPS.slice(0, Math.round(TRACK_WISPS.length * wisps)).map((position, i) => (
          <Cloud key={i} seed={i + 1} position={position} segments={4} bounds={[3, 0.4, 2]} volume={3.4} growth={0.6} speed={0.1} opacity={0.36} fade={20} />
        ))}
      </group>

      <group ref={orbitGroupRef}>
        {ORBIT_ISLANDS.map(({ id, radius, sublabel, icon }, i) => {
          const island = getIsland(id);
          const Landmark = LANDMARKS[id];
          return (
            <group key={id} position={island.position}>
            <FloatingIslandBase
              {...interaction(id)}
              position={[0, 0, 0]}
              seed={i + 2}
              radius={radius}
              height={ISLAND_HEIGHT}
              accentColor={island.color}
              plants={PLANTS}
              isBuilt={isLandmarkBuilt}
            >
              <group position={[0, groundLevel(ISLAND_HEIGHT), 0]}>
                <StaticBatch>
                  <Landmark />
                </StaticBatch>
              </group>
              <group position={[0, ISLAND_HEIGHT * 0.5, 0]}>{label(id, sublabel, icon)}</group>
            </FloatingIslandBase>
            </group>
          );
        })}
      </group>
    </group>
  );
};
