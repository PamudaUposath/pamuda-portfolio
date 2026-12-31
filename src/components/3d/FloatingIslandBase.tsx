import React, { useEffect, useMemo } from 'react';
import { useLoader, type ThreeEvent } from '@react-three/fiber';
import { Cloud, Float } from '@react-three/drei';
import * as THREE from 'three';
import { useQuality } from '../../hooks/useQuality';
import { prefersReducedMotion } from '../../utils/motion';
import { Waterfalls, type Fall } from './Water';
import { OCCLUDER_LAYER, noRaycast } from './StaticBatch';
import {
  TERRAIN_TEXTURES,
  createIslandGeometry,
  createIslandTerrain,
  createTerrainMaterial,
  type Basin,
  type IslandShape,
  type TerrainTextures,
} from './terrain';
import { createFoliageMaterial, createFoliageTexture, createPlanting } from './foliage';

const NO_FALLS: Fall[] = [];
const TEXTURE_NAMES = Object.keys(TERRAIN_TEXTURES) as Array<keyof TerrainTextures>;
const TEXTURE_URLS = Object.values(TERRAIN_TEXTURES);

/** Height of an island's flat ground above its origin. */
export const groundLevel = (height: number) => height * 0.625;

export function useTerrainTextures() {
  const loaded = useLoader(THREE.TextureLoader, TEXTURE_URLS);
  return useMemo(() => {
    const textures = Object.fromEntries(TEXTURE_NAMES.map((name, i) => [name, loaded[i]])) as unknown as TerrainTextures;
    for (const name of TEXTURE_NAMES) {
      const texture = textures[name];
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 4;
      texture.colorSpace = name.endsWith('Normal') ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      texture.needsUpdate = true;
    }
    return textures;
  }, [loaded]);
}

let foliageTexture: THREE.Texture | null = null;
export const getFoliageTexture = () => (foliageTexture ??= createFoliageTexture());
let foliageMaterial: THREE.Material | null = null;
const getFoliageMaterial = () => (foliageMaterial ??= createFoliageMaterial(getFoliageTexture()));

export interface Plants {
  palms: number;
  trees: number;
  shrubs: number;
  tufts: number;
  /** Size of the plants relative to the buildings around them. */
  scale: number;
}

interface FloatingIslandBaseProps {
  position: [number, number, number];
  seed: number;
  radius: number;
  height: number;
  accentColor: string;
  isActive?: boolean;
  isHovered?: boolean;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
  onPointerOver?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerOut?: () => void;
  children?: React.ReactNode;
  waterfalls?: Fall[];
  basin?: Basin;
  plants: Plants;
  /** Where nothing may grow, such as under buildings. */
  isBuilt: (x: number, z: number) => boolean;
}

/** A floating island: one terrain mesh, one planting mesh, its waterfalls and a cloud around the tip. */
export const FloatingIslandBase: React.FC<FloatingIslandBaseProps> = ({
  position,
  seed,
  radius,
  height,
  accentColor,
  isActive = false,
  isHovered = false,
  onClick,
  onPointerOver,
  onPointerOut,
  children,
  waterfalls = NO_FALLS,
  basin,
  plants,
  isBuilt,
}) => {
  const textures = useTerrainTextures();
  const { planting } = useQuality();
  const ground = groundLevel(height);
  const depth = radius * 1.35 + ground;

  const { land, landMaterial, greenery } = useMemo(() => {
    const shape: IslandShape = { seed, radius, ground, depth, falls: waterfalls, basin };
    const terrain = createIslandTerrain(shape);
    const inStream = (x: number, z: number) =>
      waterfalls.some((fall) => {
        const along = x * Math.sin(fall.angle) + z * Math.cos(fall.angle);
        const across = Math.abs(x * Math.cos(fall.angle) - z * Math.sin(fall.angle));
        return along > radius - fall.run - 0.2 && across < fall.width * 0.62;
      });
    return {
      land: createIslandGeometry(shape, terrain),
      landMaterial: createTerrainMaterial(textures, shape),
      greenery: createPlanting({ seed, radius, basin, isBuilt, ...plants }, terrain, inStream),
    };
  }, [textures, seed, radius, ground, depth, waterfalls, basin, plants, isBuilt]);

  useEffect(() => () => [land, landMaterial, greenery].forEach((r) => r.dispose()), [land, landMaterial, greenery]);

  useEffect(() => {
    landMaterial.emissive.set(accentColor);
    landMaterial.emissiveIntensity = isActive ? 0.01 : isHovered ? 0.07 : 0;
  }, [landMaterial, accentColor, isActive, isHovered]);

  useEffect(() => {
    // Plants are stored most important first: trees always show, ground cover thins out
    const { essentials, total } = greenery.userData as { essentials: number; total: number };
    const count = essentials + (total - essentials) * planting;
    greenery.setDrawRange(0, Math.floor(count / 6) * 6);
  }, [greenery, planting]);

  const still = prefersReducedMotion();

  return (
    <Float speed={still ? 0 : 1.2} rotationIntensity={0.05} floatIntensity={0.18} position={position}>
      <group onClick={onClick} onPointerOver={onPointerOver} onPointerOut={onPointerOut}>
        <mesh
          geometry={land}
          material={landMaterial}
          castShadow
          receiveShadow
          raycast={noRaycast}
          onUpdate={(mesh) => mesh.layers.enable(OCCLUDER_LAYER)}
        />
        <mesh geometry={greenery} material={getFoliageMaterial()} castShadow receiveShadow raycast={noRaycast} />

        {/* Simple hidden solids stand in for the detailed terrain when the pointer or a label ray hits it */}
        <mesh visible={false} position={[0, ground - 0.35, 0]}>
          <cylinderGeometry args={[radius, radius * 0.95, 0.7, 24]} />
        </mesh>
        <mesh visible={false} position={[0, ground - depth * 0.5, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[radius * 0.9, depth, 16]} />
        </mesh>

        {waterfalls.length > 0 && (
          <Waterfalls falls={waterfalls} lipRadius={radius + 0.06} top={ground - 0.05} bottom={ground - depth * 0.95} />
        )}

        <Cloud
          seed={seed * 10}
          position={[0, ground - depth * 0.9, 0]}
          segments={waterfalls.length ? 14 : 7}
          bounds={[radius * 1.05, radius * 0.1, radius * 1.05]}
          volume={radius * 0.95}
          smallestVolume={0.5}
          concentrate="outside"
          growth={0.5}
          speed={still ? 0 : 0.12}
          opacity={0.55}
          fade={14}
        />

        {children}
      </group>
    </Float>
  );
};
