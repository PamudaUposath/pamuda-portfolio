import React, { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Vec3 = [number, number, number];

export interface Finish {
  color: string;
  rough?: number;
  metal?: number;
  /** Emission in the finish's own colour, or in `glowColor`. */
  glow?: number;
  glowColor?: string;
  double?: boolean;
}

/** Finishes shared by the landmarks, so the islands read as one place. */
export const FINISH = {
  stone: { color: '#b3a998', rough: 0.85 },
  paleStone: { color: '#d8d0c2', rough: 0.8 },
  darkStone: { color: '#4b4a50', rough: 0.55 },
  steel: { color: '#aab1ba', rough: 0.35, metal: 1 },
  darkSteel: { color: '#2b313b', rough: 0.45, metal: 0.4 },
  brass: { color: '#e4bd6a', rough: 0.22, metal: 1 },
  timber: { color: '#7a5233', rough: 0.65 },
  white: { color: '#ece8e0', rough: 0.55 },
  black: { color: '#16191f', rough: 0.5 },
  pane: { color: '#20384a', rough: 0.12, metal: 0.2 },
  lamp: { color: '#ffdcae', glow: 2.2 },
} satisfies Record<string, Finish>;

interface PartProps extends Finish {
  at?: Vec3;
  turn?: Vec3;
  scale?: number | Vec3;
}

export const Part: React.FC<PartProps & { geometry: THREE.BufferGeometry }> = ({
  geometry, at, turn, scale, color, rough = 0.7, metal = 0, glow = 0, glowColor, double,
}) => (
  <mesh geometry={geometry} position={at} rotation={turn} scale={scale} castShadow receiveShadow>
    <meshStandardMaterial
      color={color}
      roughness={rough}
      metalness={metal}
      emissive={glow ? glowColor ?? color : '#000000'}
      emissiveIntensity={glow || 1}
      side={double ? THREE.DoubleSide : THREE.FrontSide}
    />
  </mesh>
);

/** Box with softened edges. */
export const Box: React.FC<PartProps & { size: Vec3; bevel?: number }> = ({ size: [w, h, d], bevel, ...rest }) => {
  const geometry = useMemo(() => {
    const r = Math.min(bevel ?? 0.025, w * 0.49, h * 0.49, d * 0.49);
    return new RoundedBoxGeometry(w, h, d, 1, r);
  }, [w, h, d, bevel]);
  return <Part geometry={geometry} {...rest} />;
};

/** Cylinder, cone or disc with a chamfered top edge. `r` is [top, bottom]. */
export const Drum: React.FC<PartProps & { r: number | [number, number]; h: number; sides?: number; chamfer?: number }> = ({
  r, h, sides: requestedSides, chamfer, ...rest
}) => {
  const [top, bottom] = typeof r === 'number' ? [r, r] : r;
  const sides = requestedSides ?? Math.round(THREE.MathUtils.clamp(8 + Math.max(top, bottom) * 36, 10, 36));
  const geometry = useMemo(() => {
    const c = Math.min(chamfer ?? 0.02, top * 0.5, h * 0.4);
    const profile = [[0, -h / 2], [bottom, -h / 2], [bottom, -h / 2], [top, h / 2 - c], [top, h / 2 - c], [Math.max(0, top - c), h / 2], [Math.max(0, top - c), h / 2], [0, h / 2]];
    return new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides);
  }, [top, bottom, h, sides, chamfer]);
  return <Part geometry={geometry} {...rest} />;
};

/** Turned shape from a list of [radius, height] points, smoothed into a curve. */
export const Turned: React.FC<PartProps & { profile: Array<[number, number]>; sides?: number; steps?: number }> = ({ profile, sides = 40, steps = 48, ...rest }) => {
  const geometry = useMemo(() => {
    const curve = new THREE.SplineCurve(profile.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.LatheGeometry(curve.getPoints(steps).map((v) => v.setX(Math.max(0, v.x))), sides);
  }, [profile, sides, steps]);
  return <Part geometry={geometry} {...rest} />;
};

/** Round bar between two points. */
export const Bar: React.FC<Finish & { from: Vec3; to: Vec3; r?: number; sides?: number }> = ({ from, to, r = 0.02, sides = 6, ...finish }) => {
  const geometry = useMemo(() => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const direction = b.clone().sub(a);
    return new THREE.CylinderGeometry(r, r, direction.length(), sides)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize()))
      .translate(...a.add(b).multiplyScalar(0.5).toArray());
  }, [from, to, r, sides]);
  return <Part geometry={geometry} {...finish} />;
};

/** Flat outline given thickness and a bevel, facing +z. */
export const Cutout: React.FC<PartProps & { shape: THREE.Shape; depth: number; bevel?: number }> = ({ shape, depth, bevel = 0.02, ...rest }) => {
  const geometry = useMemo(
    () => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -depth / 2),
    [shape, depth, bevel]
  );
  return <Part geometry={geometry} {...rest} />;
};

/** Four-legged lattice mast with cross bracing, tapering from `base` to `top` half-width. */
export const Lattice: React.FC<Finish & { height: number; base: number; top: number; bays: number; r?: number }> = ({ height, base, top, bays, r = 0.02, ...finish }) => {
  const geometry = useMemo(() => {
    const bars: Array<[THREE.Vector3, THREE.Vector3, number]> = [];
    const corner = (k: number, t: number) => {
      const half = THREE.MathUtils.lerp(base, top, t);
      return new THREE.Vector3(k === 0 || k === 3 ? -half : half, t * height, k < 2 ? -half : half);
    };
    for (let k = 0; k < 4; k++) {
      bars.push([corner(k, 0), corner(k, 1), r]);
      for (let i = 0; i < bays; i++) {
        const t0 = i / bays, t1 = (i + 1) / bays, next = (k + 1) % 4;
        bars.push([corner(i % 2 ? next : k, t0), corner(i % 2 ? k : next, t1), r * 0.55], [corner(k, t1), corner(next, t1), r * 0.55]);
      }
    }
    const parts = bars.map(([a, b, radius]) => {
      const direction = b.clone().sub(a);
      return new THREE.CylinderGeometry(radius, radius, direction.length(), 5, 1, true)
        .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()))
        .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    });
    const merged = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    return merged;
  }, [height, base, top, bays, r]);
  return <Part geometry={geometry} {...finish} />;
};
