import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { prefersReducedMotion } from '../../../utils/motion';
import { DYNAMIC, StaticBatch } from '../StaticBatch';
import { Beacon } from './Beacon';
import { Bar, Box, Cutout, Drum, FINISH, Lattice, Part, Turned } from './parts';
import { Picture } from './screens';

type Vec3 = [number, number, number];

/** Everything below stands on y = 0, the flat ground of its island, and stays within 2.4 of the centre. */

const useSpin = (speed: number) => {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (ref.current && !prefersReducedMotion()) ref.current.rotation.y += delta * speed;
  });
  return ref;
};

const usePlane = (w: number, h: number) => useMemo(() => new THREE.PlaneGeometry(w, h), [w, h]);

// ==================== PROJECTS ====================

const Laptop: React.FC<{ at: Vec3; turn?: Vec3; scale?: number }> = ({ at, turn, scale = 1 }) => {
  const screen = usePlane(1.78, 1.18);
  return (
    <group position={at} rotation={turn} scale={scale}>
      <Box size={[1.96, 0.07, 1.34]} bevel={0.03} at={[0, 0.035, 0.6]} {...FINISH.steel} />
      <Box size={[1.7, 0.012, 0.66]} bevel={0.005} at={[0, 0.072, 0.42]} {...FINISH.black} />
      {Array.from({ length: 5 }, (_, row) =>
        Array.from({ length: 13 }, (_, k) => (
          <Box key={`${row}-${k}`} size={[0.108, 0.022, 0.098]} bevel={0.008} at={[-0.768 + k * 0.128, 0.084, 0.17 + row * 0.124]} color="#30353d" rough={0.6} />
        ))
      )}
      <Box size={[0.66, 0.008, 0.36]} bevel={0.004} at={[0, 0.072, 1.0]} color="#8f97a1" rough={0.25} metal={0.6} />
      <group position={[0, 0.06, -0.06]} rotation={[-0.3, 0, 0]}>
        <Box size={[1.96, 1.34, 0.05]} bevel={0.024} at={[0, 0.67, 0]} {...FINISH.steel} />
        <Box size={[1.88, 1.26, 0.01]} bevel={0.004} at={[0, 0.67, 0.025]} {...FINISH.black} />
        <Picture id="code" geometry={screen} at={[0, 0.67, 0.032]} glow={1.15} />
      </group>
    </group>
  );
};

const Crane: React.FC<{ at: Vec3; turn: number }> = ({ at, turn }) => {
  const paint = { color: '#d9952a', rough: 0.5 };
  return (
    <group position={at} rotation={[0, turn, 0]}>
      <Box size={[0.62, 0.12, 0.62]} at={[0, 0.05, 0]} {...FINISH.stone} />
      <Lattice height={2.7} base={0.11} top={0.11} bays={11} r={0.018} {...paint} />
      <Box size={[0.3, 0.1, 0.3]} at={[0, 2.74, 0]} {...FINISH.darkSteel} />
      <Box size={[0.17, 0.22, 0.18]} at={[0.2, 2.7, 0.14]} color="#e8e2d6" rough={0.5} />
      <group position={[0.1, 2.85, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <Lattice height={2.0} base={0.085} top={0.05} bays={11} r={0.014} {...paint} />
      </group>
      <group position={[-0.1, 2.85, 0]} rotation={[0, 0, Math.PI / 2]}>
        <Lattice height={0.8} base={0.085} top={0.085} bays={4} r={0.014} {...paint} />
      </group>
      <Box size={[0.24, 0.26, 0.24]} at={[-0.8, 2.74, 0]} {...FINISH.stone} />
      <Lattice height={0.55} base={0.08} top={0.02} bays={2} r={0.014} {...paint} />
      <Bar from={[0, 2.75, 0]} to={[0, 3.4, 0]} r={0.03} {...paint} />
      <Beacon at={[0, 3.44, 0]} r={0.035} phase={1.6} />
      <Bar from={[0, 3.38, 0]} to={[1.5, 2.93, 0]} r={0.008} {...FINISH.darkSteel} />
      <Bar from={[0, 3.38, 0]} to={[-0.8, 2.93, 0]} r={0.008} {...FINISH.darkSteel} />
      <Bar from={[1.45, 2.8, 0]} to={[1.45, 1.5, 0]} r={0.007} {...FINISH.darkSteel} />
      <Box size={[0.34, 0.24, 0.24]} at={[1.45, 1.38, 0]} color="#3d7ea6" rough={0.55} />
    </group>
  );
};

const Crate: React.FC<{ at: Vec3; size: number; turn: number }> = ({ at, size, turn }) => (
  <group position={at} rotation={[0, turn, 0]}>
    <Box size={[size, size, size]} at={[0, size / 2, 0]} color="#9b7347" rough={0.8} />
    {[-1, 1].map((side) => (
      <Box key={side} size={[size * 1.05, size * 0.14, size * 1.05]} at={[0, size / 2 + side * size * 0.4, 0]} color="#7d5a35" rough={0.8} bevel={0.01} />
    ))}
  </group>
);

const Projects = () => (
  <group>
    <Box size={[3.5, 0.12, 2.7]} bevel={0.05} at={[0.1, 0.0, 0.1]} {...FINISH.stone} />
    <Laptop at={[0.1, 0.06, -0.25]} scale={1.2} />
    <Crane at={[-1.75, 0, -1.3]} turn={0.25} />
    <Crate at={[1.75, 0, -1.35]} size={0.42} turn={0.3} />
    <Crate at={[2.1, 0, -0.95]} size={0.3} turn={-0.2} />
    <Crate at={[1.78, 0.42, -1.33]} size={0.28} turn={0.8} />
  </group>
);

// ==================== SKILLS ====================

const cloudShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.62, -0.28);
  s.bezierCurveTo(-0.98, -0.28, -1.0, 0.14, -0.66, 0.16);
  s.bezierCurveTo(-0.66, 0.44, -0.3, 0.5, -0.2, 0.32);
  s.bezierCurveTo(-0.06, 0.68, 0.44, 0.58, 0.46, 0.22);
  s.bezierCurveTo(0.92, 0.28, 0.98, -0.28, 0.62, -0.28);
  s.closePath();
  return s;
})();

const smileShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.42, -0.02);
  s.quadraticCurveTo(0, -0.27, 0.4, -0.04);
  s.quadraticCurveTo(0, -0.18, -0.42, -0.02);
  return s;
})();

const Rack: React.FC<{ at: Vec3; index: number }> = ({ at, index }) => (
  <group position={at}>
    <Box size={[0.66, 1.72, 0.7]} bevel={0.03} at={[0, 0.88, 0]} {...FINISH.darkSteel} />
    <Box size={[0.56, 1.58, 0.02]} bevel={0.006} at={[0, 0.88, 0.35]} {...FINISH.black} />
    {Array.from({ length: 12 }, (_, i) => {
      const y = 0.2 + i * 0.122;
      const busy = (i * 7 + index * 5) % 4;
      return (
        <React.Fragment key={i}>
          <Box size={[0.52, 0.098, 0.03]} bevel={0.01} at={[0, y, 0.362]} color="#59626e" rough={0.4} metal={0.7} />
          {[0, 1, 2, 3].map((k) => (
            <Box key={k} size={[0.018, 0.018, 0.008]} bevel={0.003} at={[0.1 + k * 0.036, y, 0.381]} color={k === busy ? '#ffb347' : k < busy ? '#4fe0a0' : '#3aa8e8'} glow={2.4} />
          ))}
          <Box size={[0.2, 0.05, 0.006]} bevel={0.002} at={[-0.13, y, 0.379]} color="#22272e" rough={0.9} />
        </React.Fragment>
      );
    })}
  </group>
);

const Skills = () => (
  <group>
    <Box size={[3.5, 0.16, 2.5]} bevel={0.05} at={[0, 0.0, -0.15]} {...FINISH.stone} />
    <Box size={[3.1, 0.05, 2.1]} bevel={0.02} at={[0, 0.1, -0.15]} {...FINISH.paleStone} />
    {[-0.85, 0, 0.85].map((x, i) => <Rack key={x} at={[x, 0.1, -0.3]} index={i} />)}
    {/* Steel frame and roof over the racks */}
    {[-1.45, 1.45].flatMap((x) => [-1.05, 0.65].map((z) => <Bar key={`${x}${z}`} from={[x, 0.1, z]} to={[x, 2.25, z]} r={0.035} sides={10} {...FINISH.white} />))}
    <Box size={[3.2, 0.09, 2.05]} bevel={0.03} at={[0, 2.28, -0.2]} {...FINISH.white} />
    {[-0.85, 0, 0.85].map((x) => <Box key={x} size={[0.6, 0.02, 0.08]} bevel={0.006} at={[x, 2.225, 0.35]} {...FINISH.lamp} glow={1.6} />)}
    {[-0.8, 0.1].map((x) => (
      <group key={x} position={[x, 2.42, -0.6]}>
        <Box size={[0.62, 0.22, 0.5]} color="#cfd3d6" rough={0.5} />
        <Drum r={0.19} h={0.03} at={[0, 0.12, 0]} {...FINISH.darkSteel} />
      </group>
    ))}
    {/* Cloud sign */}
    <Bar from={[0.55, 2.3, 0.2]} to={[0.55, 2.7, 0.2]} r={0.022} {...FINISH.darkSteel} />
    <Bar from={[-0.35, 2.3, 0.2]} to={[-0.35, 2.7, 0.2]} r={0.022} {...FINISH.darkSteel} />
    <Cutout shape={cloudShape} depth={0.1} at={[0.1, 2.98, 0.2]} scale={1.05} color="#f1efe9" rough={0.45} />
    <Cutout shape={smileShape} depth={0.03} bevel={0.012} at={[0.1, 3.06, 0.29]} scale={1.05} color="#ff9a2e" rough={0.4} glow={0.5} />
  </group>
);

// ==================== EXPERIENCE ====================

const Person: React.FC<{ shirt: string; hair: string }> = ({ shirt, hair }) => (
  <group>
    <Turned profile={[[0.0, 0.0], [0.085, 0.02], [0.1, 0.12], [0.085, 0.24], [0.035, 0.29], [0.03, 0.33]]} sides={14} steps={14} color={shirt} rough={0.8} scale={[1.15, 1, 0.8]} />
    <Part geometry={headGeometry} at={[0, 0.39, 0]} color="#9c6a48" rough={0.7} />
    <Part geometry={headGeometry} at={[0, 0.41, -0.012]} scale={[1.08, 1.0, 1.02]} color={hair} rough={0.9} />
    {[-1, 1].map((s) => (
      <Bar key={s} from={[s * 0.1, 0.21, 0.01]} to={[s * 0.075, 0.1, 0.19]} r={0.024} color={shirt} rough={0.8} />
    ))}
  </group>
);
const headGeometry = new THREE.SphereGeometry(0.062, 14, 12);

const Chair = () => (
  <group>
    <Box size={[0.25, 0.04, 0.25]} at={[0, 0.27, 0]} color="#39424e" rough={0.7} />
    <Box size={[0.24, 0.3, 0.035]} at={[0, 0.46, -0.12]} color="#39424e" rough={0.7} />
    <Bar from={[0, 0.03, 0]} to={[0, 0.26, 0]} r={0.018} {...FINISH.steel} />
    <Drum r={[0.09, 0.11]} h={0.025} at={[0, 0.03, 0]} sides={14} {...FINISH.steel} />
  </group>
);

const Experience = () => (
  <group>
    <Drum r={[2.05, 2.15]} h={0.14} at={[0, 0.02, -0.1]} sides={48} {...FINISH.stone} />
    <Drum r={1.95} h={0.04} at={[0, 0.1, -0.1]} sides={48} color="#8b6a4a" rough={0.55} />
    {[0, 1, 2, 3, 4, 5].map((i) => {
      const a = ((i + 0.5) / 6) * Math.PI * 2;
      return <Drum key={i} r={[0.055, 0.07]} h={2.0} sides={14} at={[Math.sin(a) * 1.72, 1.1, -0.1 + Math.cos(a) * 1.72]} {...FINISH.white} />;
    })}
    <Drum r={[1.98, 2.06]} h={0.11} at={[0, 2.15, -0.1]} sides={48} {...FINISH.white} />
    <Drum r={1.86} h={0.03} at={[0, 2.085, -0.1]} sides={48} {...FINISH.timber} />
    <Turned profile={[[1.96, 2.2], [1.2, 2.4], [0.5, 2.52], [0.3, 2.55]]} steps={18} at={[0, 0, -0.1]} color="#66727b" rough={0.45} metal={0.5} />
    <Drum r={0.32} h={0.14} at={[0, 2.6, -0.1]} {...FINISH.lamp} glow={1.2} />
    <Drum r={0.36} h={0.03} at={[0, 2.69, -0.1]} {...FINISH.white} />
    {/* Pendant lamp over the table */}
    <Bar from={[0, 2.08, -0.1]} to={[0, 1.62, -0.1]} r={0.008} {...FINISH.black} />
    <Turned profile={[[0.03, 1.64], [0.1, 1.6], [0.22, 1.5]]} steps={10} at={[0, 0, -0.1]} {...FINISH.brass} double />
    <Drum r={0.19} h={0.015} at={[0, 1.5, -0.1]} {...FINISH.lamp} glow={2.6} />

    <Drum r={0.88} h={0.06} at={[0, 0.56, -0.1]} sides={44} color="#6b4429" rough={0.3} />
    <Turned profile={[[0.34, 0.12], [0.14, 0.2], [0.12, 0.42], [0.26, 0.54]]} steps={16} at={[0, 0, -0.1]} {...FINISH.steel} />
    {[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2;
      return (
        <group key={i} position={[Math.sin(a) * 1.14, 0.12, -0.1 + Math.cos(a) * 1.14]} rotation={[0, a + Math.PI, 0]}>
          <Chair />
          <group position={[0, 0.28, 0]}>
            <Person shirt={['#35658c', '#e4ddd0', '#7a3b46', '#4b6b52', '#d5dce2', '#2d3542'][i]} hair={['#17120f', '#241a14', '#1d1512'][i % 3]} />
          </group>
          <Box size={[0.22, 0.012, 0.15]} bevel={0.004} at={[0, 0.48, 0.42]} {...FINISH.steel} />
          <Box size={[0.22, 0.14, 0.01]} bevel={0.004} at={[0, 0.55, 0.51]} turn={[0.3, 0, 0]} {...FINISH.steel} />
        </group>
      );
    })}
  </group>
);

// ==================== ACHIEVEMENTS ====================

const CUP: Array<[number, number]> = [[0.5, 0], [0.5, 0.07], [0.3, 0.17], [0.12, 0.36], [0.1, 0.56], [0.17, 0.66], [0.14, 0.76], [0.34, 0.95], [0.56, 1.25], [0.66, 1.65], [0.74, 2.0], [0.76, 2.06], [0.7, 2.05], [0.6, 1.7], [0.3, 1.15], [0, 1.02]];

const starShape = (() => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.11 : 0.26;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
})();

const handleGeometry = new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3([[0.68, 1.9], [0.98, 1.98], [1.12, 1.7], [0.95, 1.3], [0.62, 1.12], [0.42, 1.06]].map(([x, y]) => new THREE.Vector3(x, y, 0))),
  36, 0.05, 10
);

const Achievements = () => {
  const trophy = useSpin(0.6);
  return (
    <group>
      <Drum r={[1.75, 1.85]} h={0.16} at={[0, 0.02, -0.1]} sides={8} {...FINISH.stone} />
      <Drum r={[1.4, 1.5]} h={0.18} at={[0, 0.18, -0.1]} sides={8} {...FINISH.paleStone} />
      <Drum r={[0.72, 0.8]} h={0.5} at={[0, 0.5, -0.1]} sides={40} {...FINISH.darkStone} />
      <Drum r={0.76} h={0.05} at={[0, 0.76, -0.1]} sides={40} {...FINISH.brass} />
      <group ref={trophy} position={[0, 0.78, -0.1]} userData={DYNAMIC}>
        {/* Batched on its own, so the whole trophy turns as one mesh */}
        <StaticBatch>
          <Turned profile={CUP} steps={90} sides={56} color="#e8c06a" rough={0.18} metal={1} />
          {[1.48, 1.92].map((y, i) => (
            <Part key={y} geometry={bandGeometry} at={[0, y, 0]} scale={[0.615 + i * 0.12, 1, 0.615 + i * 0.12]} {...FINISH.brass} />
          ))}
          <Part geometry={handleGeometry} {...FINISH.brass} />
          <Part geometry={handleGeometry} turn={[0, Math.PI, 0]} {...FINISH.brass} />
          {[0, Math.PI].map((turn) => (
            <group key={turn} rotation={[0, turn, 0]}>
              <Cutout shape={starShape} depth={0.05} at={[0, 1.7, 0.69]} turn={[-0.12, 0, 0]} scale={0.8} color="#f6dc9c" rough={0.2} metal={1} />
            </group>
          ))}
        </StaticBatch>
      </group>
      {/* Two smaller awards */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 1.5, 0.05, 0.95]} rotation={[0, -side * 0.35, 0]}>
          <Box size={[0.46, 0.56, 0.4]} at={[0, 0.28, 0]} {...FINISH.paleStone} />
          <Box size={[0.52, 0.06, 0.46]} at={[0, 0.58, 0]} {...FINISH.darkStone} />
          <Drum r={0.2} h={0.05} at={[0, 0.86, 0]} turn={[Math.PI / 2 - 0.1, 0, 0]} color={side < 0 ? '#c9ced4' : '#c58a56'} rough={0.25} metal={1} />
          <Cutout shape={starShape} depth={0.02} bevel={0.008} at={[0, 0.86, 0.035]} turn={[-0.1, 0, 0]} scale={0.48} color="#f0e6d0" rough={0.25} metal={1} />
          <Box size={[0.12, 0.08, 0.08]} at={[0, 0.65, 0]} {...FINISH.darkStone} />
        </group>
      ))}
    </group>
  );
};
const bandGeometry = new THREE.TorusGeometry(1, 0.035, 8, 56).rotateX(Math.PI / 2);

// ==================== LEADERSHIP ====================

/** Solid half ring, open towards -z. */
function tierGeometry(inner: number, outer: number, height: number) {
  const s = new THREE.Shape();
  const from = -Math.PI * 0.92, to = -Math.PI * 0.08;
  s.absarc(0, 0, outer, from, to, false);
  s.absarc(0, 0, inner, to, from, true);
  return new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1, curveSegments: 36 }).rotateX(-Math.PI / 2);
}
const TIERS = [0, 1, 2].map((i) => tierGeometry(1.25 + i * 0.38, 1.62 + i * 0.38, 0.1 + i * 0.13));

const Leadership = () => {
  const globe = useSpin(0.5);
  const slide = usePlane(2.5, 1.37);
  return (
    <group>
      {/* Stage and screen */}
      <Drum r={[1.08, 1.12]} h={0.2} at={[0, 0.06, -0.75]} sides={44} {...FINISH.timber} />
      <Box size={[2.74, 1.6, 0.12]} bevel={0.04} at={[0, 1.42, -1.72]} {...FINISH.darkSteel} />
      <Picture id="slide" geometry={slide} at={[0, 1.42, -1.655]} glow={1.0} />
      {[-1.15, 1.15].map((x) => <Bar key={x} from={[x, 0, -1.78]} to={[x, 0.7, -1.78]} r={0.05} sides={10} {...FINISH.darkSteel} />)}
      {/* Light truss */}
      {[-1.55, 1.55].map((x) => <Bar key={x} from={[x, 0, -1.35]} to={[x, 2.5, -1.35]} r={0.04} sides={8} {...FINISH.steel} />)}
      <Bar from={[-1.6, 2.5, -1.35]} to={[1.6, 2.5, -1.35]} r={0.04} sides={8} {...FINISH.steel} />
      {[-1, -0.35, 0.35, 1].map((x) => (
        <group key={x} position={[x, 2.4, -1.32]} rotation={[0.7, 0, 0]}>
          <Drum r={[0.05, 0.08]} h={0.15} sides={14} {...FINISH.black} />
          <Drum r={0.065} h={0.01} at={[0, -0.08, 0]} sides={14} {...FINISH.lamp} glow={3} />
        </group>
      ))}
      {/* Lectern */}
      <group position={[-0.62, 0.15, -0.45]} rotation={[0, 0.35, 0]}>
        <Box size={[0.24, 0.5, 0.17]} at={[0, 0.25, 0]} color="#8d6240" rough={0.55} />
        <Box size={[0.34, 0.03, 0.25]} at={[0, 0.52, 0]} turn={[-0.25, 0, 0]} color="#a87a52" rough={0.5} />
        <Bar from={[0, 0.52, 0.04]} to={[0, 0.68, -0.02]} r={0.008} {...FINISH.black} />
        <group position={[0, 0.18, -0.24]} scale={1.15}>
          <Person shirt="#d98b2b" hair="#17120f" />
        </group>
        <Drum r={[0.09, 0.1]} h={0.22} sides={12} at={[0, 0.1, -0.24]} color="#2d3542" rough={0.8} />
      </group>
      {/* Community globe */}
      <group ref={globe} position={[0.5, 0.72, -0.6]} userData={DYNAMIC}>
        <mesh>
          <icosahedronGeometry args={[0.3, 2]} />
          <meshStandardMaterial color="#ffb057" emissive="#ff9a2e" emissiveIntensity={0.9} wireframe />
        </mesh>
      </group>
      <Turned profile={[[0.2, 0.16], [0.08, 0.2], [0.05, 0.34], [0.12, 0.4]]} steps={12} at={[0.5, 0, -0.6]} {...FINISH.brass} />
      {/* Tiered seating */}
      <group position={[0, 0, -0.35]}>
        {TIERS.map((geometry, i) => <Part key={i} geometry={geometry} {...FINISH.paleStone} />)}
        {TIERS.flatMap((_, row) =>
          Array.from({ length: 7 + row * 2 }, (_, k) => {
            const count = 7 + row * 2;
            const a = THREE.MathUtils.lerp(-1.1, 1.1, k / (count - 1));
            const r = 1.44 + row * 0.38;
            const shirts = ['#2f6f9f', '#d98b2b', '#efe9dc', '#5b7f5a', '#8f3f4d', '#59606e'];
            if ((k * 5 + row * 3) % 7 === 0) return null;
            return (
              <group key={`${row}-${k}`} position={[Math.sin(a) * r, 0.11 + row * 0.13, Math.cos(a) * r]} rotation={[0, a + Math.PI, 0]} scale={0.8}>
                <Person shirt={shirts[(k * 3 + row * 2) % 6]} hair={k % 2 ? '#17120f' : '#2a1d15'} />
              </group>
            );
          })
        )}
      </group>
    </group>
  );
};

// ==================== PUBLICATIONS ====================

/** One half of an open book, bulging near the spine. `side` is -1 or 1. */
function pageGeometry(side: number, w: number, d: number, lift: number) {
  const page = new THREE.PlaneGeometry(w, d, 20, 1).rotateX(-Math.PI / 2);
  const { position } = page.attributes as Record<string, THREE.BufferAttribute>;
  for (let i = 0; i < position.count; i++) {
    const across = position.getX(i) / w + 0.5;
    const t = THREE.MathUtils.clamp(side > 0 ? across : 1 - across, 0, 1);
    position.setY(i, lift + 0.2 * Math.pow(Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.5), 0.8) * (1 - t * 0.72));
  }
  page.computeVertexNormals();
  return page.translate((side * w) / 2, 0, 0);
}
const PAGES = [-1, 1].map((side) => ({
  side,
  top: pageGeometry(side, 1.12, 1.56, 0.03),
  below: [0.02, 0.01, 0].map((lift, i) => pageGeometry(side, 1.14 + i * 0.012, 1.58 + i * 0.01, lift - 0.012)),
}));

const Publications = () => (
  <group>
    <Drum r={[2.0, 2.1]} h={0.12} at={[0, 0.01, 0]} sides={48} {...FINISH.stone} />
    {/* Reading stand */}
    <Box size={[2.5, 0.3, 1.5]} bevel={0.05} at={[0, 0.2, -0.15]} {...FINISH.timber} />
    <group position={[0, 0.58, -0.15]} rotation={[0.36, 0, 0]}>
      <Box size={[2.62, 0.07, 1.82]} bevel={0.03} at={[0, -0.06, 0]} color="#8d6240" rough={0.55} />
      <Box size={[2.42, 0.05, 1.68]} bevel={0.02} at={[0, 0.0, 0]} color="#33306b" rough={0.6} />
      {PAGES.map(({ side, top, below }) => (
        <group key={side} position={[0, 0.03, 0]}>
          {below.map((geometry, i) => <Part key={i} geometry={geometry} color="#d9cfb8" rough={0.9} double />)}
          <Picture id={side < 0 ? 'pageLeft' : 'pageRight'} geometry={top} />
        </group>
      ))}
      <Box size={[0.07, 0.006, 1.9]} bevel={0.002} at={[0.1, 0.13, 0.12]} color="#a3303c" rough={0.7} />
    </group>
    {/* Pen and inkwell */}
    <group position={[1.55, 0.07, 0.95]}>
      <Turned profile={[[0.0, 0], [0.2, 0.01], [0.22, 0.12], [0.18, 0.24], [0.09, 0.27], [0.1, 0.33]]} steps={24} color="#1d3a55" rough={0.1} metal={0.1} />
      <Turned profile={[[0.1, 0.31], [0.11, 0.34], [0.1, 0.37]]} steps={6} {...FINISH.brass} />
      <group position={[0.02, 0.3, 0]} rotation={[0.15, 0, -0.42]}>
        <Turned profile={[[0.012, 0], [0.034, 0.16], [0.045, 0.5], [0.042, 0.98], [0.02, 1.06]]} steps={24} sides={16} color="#20242d" rough={0.2} />
        <Drum r={0.047} h={0.05} at={[0, 0.5, 0]} sides={16} {...FINISH.brass} />
      </group>
    </group>
    {/* Scrolls and bound volumes */}
    <group position={[-1.6, 0.07, 0.85]} rotation={[0, 0.5, 0]}>
      {[[0, 0.09, 0], [0, 0.09, 0.2], [0, 0.245, 0.1]].map((at, i) => (
        <group key={i} position={at as Vec3} rotation={[0, i * 0.12, Math.PI / 2]}>
          <Drum r={0.085} h={0.72} sides={18} color="#eadfc4" rough={0.85} />
          <Drum r={0.092} h={0.05} sides={18} color="#a3303c" rough={0.6} />
        </group>
      ))}
    </group>
    {['#4a4f91', '#8b5a34', '#39684f'].map((color, i) => (
      <group key={color} position={[1.65, 0.07 + i * 0.13, -0.75]} rotation={[0, 0.3 + i * 0.22, 0]}>
        <Box size={[0.72, 0.12, 0.52]} bevel={0.015} at={[0, 0.06, 0]} color={color} rough={0.6} />
        <Box size={[0.68, 0.085, 0.5]} bevel={0.005} at={[0.025, 0.06, 0.018]} color="#ece2cb" rough={0.9} />
      </group>
    ))}
  </group>
);

// ==================== OPEN SOURCE ====================

const catShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0.62);
  s.lineTo(-0.24, 0.46);
  s.quadraticCurveTo(0, 0.52, 0.24, 0.46);
  s.lineTo(0.5, 0.62);
  s.quadraticCurveTo(0.58, 0.4, 0.52, 0.28);
  s.bezierCurveTo(0.74, -0.06, 0.52, -0.4, 0.2, -0.42);
  s.quadraticCurveTo(0.27, -0.52, 0.26, -0.78);
  s.lineTo(-0.26, -0.78);
  s.lineTo(-0.26, -0.62);
  s.quadraticCurveTo(-0.5, -0.56, -0.62, -0.36);
  s.quadraticCurveTo(-0.44, -0.46, -0.25, -0.5);
  s.quadraticCurveTo(-0.24, -0.45, -0.2, -0.42);
  s.bezierCurveTo(-0.52, -0.4, -0.74, -0.06, -0.52, 0.28);
  s.quadraticCurveTo(-0.58, 0.4, -0.5, 0.62);
  return s;
})();
const glowRing = new THREE.TorusGeometry(1.12, 0.035, 12, 72);
const steelRing = new THREE.TorusGeometry(1.24, 0.1, 14, 72);
const orbitRing = new THREE.TorusGeometry(0.66, 0.014, 8, 56);

/** Small earth: oceans, noisy land and ice caps painted from the same seed every time. */
function createEarthTexture() {
  const w = 256, h = 128;
  const data = new Uint8Array(w * h * 4);
  const wave = (x: number, y: number, z: number) =>
    Math.sin(x * 2.1 + 1.3) * Math.cos(y * 2.7 + 0.4) + Math.sin(y * 3.3 + z * 2.2) * 0.8 + Math.sin(z * 4.1 + x * 3.7 + 2) * 0.55 + Math.sin(x * 9 + y * 7) * 0.18 + Math.cos(z * 11 - y * 8) * 0.16;
  for (let j = 0; j < h; j++) {
    const lat = (j / h - 0.5) * Math.PI;
    for (let i = 0; i < w; i++) {
      const lon = (i / w) * Math.PI * 2;
      const v = wave(Math.cos(lat) * Math.cos(lon) * 1.4, Math.sin(lat) * 1.4, Math.cos(lat) * Math.sin(lon) * 1.4);
      const land = v > 0.45, ice = Math.abs(lat) > 1.22 + v * 0.06;
      const rgb = ice ? [232, 238, 240] : land ? (v > 1.1 ? [148, 128, 84] : [78, 118, 62]) : v > 0.3 ? [46, 132, 158] : [22, 72, 118];
      data.set([...rgb, 255], (j * w + i) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, w, h);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const OpenSource = () => {
  const globe = useSpin(0.45);
  const earth = useMemo(createEarthTexture, []);
  return (
    <group>
      <Drum r={[1.95, 2.05]} h={0.14} at={[0, 0.02, -0.1]} sides={48} {...FINISH.stone} />
      {/* Portal */}
      <Box size={[1.5, 0.24, 0.6]} bevel={0.05} at={[0, 0.2, -0.95]} {...FINISH.darkStone} />
      <group position={[0, 1.55, -0.95]}>
        <Part geometry={steelRing} {...FINISH.darkSteel} />
        <Part geometry={glowRing} color="#6cc6ff" glow={1.7} />
        <Cutout shape={catShape} depth={0.08} at={[0, 0.06, 0]} color="#eef1f4" rough={0.4} />
      </group>
      {/* Globe on a brass stand */}
      <group ref={globe} position={[0, 0.95, 0.55]} userData={DYNAMIC}>
        <mesh castShadow>
          <sphereGeometry args={[0.52, 40, 28]} />
          <meshStandardMaterial map={earth} roughness={0.45} />
        </mesh>
      </group>
      <Part geometry={orbitRing} at={[0, 0.95, 0.55]} turn={[0, 0.5, 0.4]} {...FINISH.brass} />
      <Turned profile={[[0.36, 0.09], [0.3, 0.13], [0.07, 0.2], [0.06, 0.3], [0.05, 0.42]]} steps={18} at={[0, 0, 0.55]} {...FINISH.brass} />
      <Laptop at={[-1.32, 0.09, 0.1]} turn={[0, 0.45, 0]} scale={0.42} />
      <Laptop at={[1.32, 0.09, 0.1]} turn={[0, -0.45, 0]} scale={0.42} />
    </group>
  );
};

// ==================== EDUCATION ====================

/** Hipped roof with overhanging eaves. */
function hipRoof(w: number, d: number, h: number, ridge: number) {
  const x = w / 2, z = d / 2, r = ridge / 2;
  const quads: Vec3[][] = [
    [[-x, 0, z], [x, 0, z], [r, h, 0], [-r, h, 0]],
    [[x, 0, -z], [-x, 0, -z], [-r, h, 0], [r, h, 0]],
    [[x, 0, z], [x, 0, -z], [r, h, 0], [r, h, 0]],
    [[-x, 0, -z], [-x, 0, z], [-r, h, 0], [-r, h, 0]],
    [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]],
  ];
  const position = quads.flatMap(([a, b, c, e]) => [...a, ...b, ...c, ...a, ...c, ...e]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return geometry;
}
const hallRoof = hipRoof(3.36, 1.6, 0.52, 2.1);
const porchRoof = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.72, 0);
  s.lineTo(0.72, 0);
  s.lineTo(0, 0.34);
  s.closePath();
  return s;
})();
const towerRoof = hipRoof(0.86, 0.86, 0.62, 0.001);
const windowShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.085, -0.17);
  s.lineTo(0.085, -0.17);
  s.lineTo(0.085, 0.1);
  s.absarc(0, 0.1, 0.085, 0, Math.PI, false);
  s.closePath();
  return s;
})();

const Education = () => {
  const wall = { color: '#e9dcc3', rough: 0.8 };
  const tiles = { color: '#a8492f', rough: 0.75 };
  const clock = useMemo(() => new THREE.CircleGeometry(0.19, 32), []);
  return (
    <group>
      <Box size={[3.7, 0.14, 2.1]} bevel={0.04} at={[0, 0.0, -0.4]} {...FINISH.stone} />
      <Box size={[3.1, 1.2, 1.3]} bevel={0.02} at={[0, 0.66, -0.55]} {...wall} />
      <Box size={[3.18, 0.05, 1.38]} at={[0, 0.68, -0.55]} {...FINISH.white} />
      <Box size={[3.2, 0.08, 1.42]} at={[0, 1.25, -0.55]} {...FINISH.white} />
      <Part geometry={hallRoof} at={[0, 1.28, -0.55]} {...tiles} />
      {/* Two rows of arched windows, front and back */}
      {[0.36, 0.92].flatMap((y) =>
        [-1.32, -1.0, -0.68, 0.68, 1.0, 1.32, ...(y > 0.5 ? [-0.32, 0, 0.32] : [])].flatMap((x) =>
          [1, -1].map((side) => (
            <group key={`${y}${x}${side}`} position={[x, y, -0.55 + side * 0.648]} rotation={[0, side < 0 ? Math.PI : 0, 0]}>
              <Cutout shape={windowShape} depth={0.01} bevel={0.02} {...FINISH.white} />
              <Cutout shape={windowShape} depth={0.03} bevel={0.004} at={[0, 0, 0.015]} color="#1f3140" rough={0.12} glow={0.03} glowColor="#ffcf90" />
            </group>
          ))
        )
      )}
      {/* Portico */}
      <Box size={[1.5, 0.08, 0.62]} at={[0, 0.1, 0.35]} {...FINISH.paleStone} />
      <Box size={[1.7, 0.05, 0.86]} at={[0, 0.05, 0.42]} {...FINISH.paleStone} />
      {[-0.6, -0.2, 0.2, 0.6].map((x) => (
        <Turned key={x} profile={[[0.075, 0.13], [0.06, 0.19], [0.055, 0.5], [0.048, 0.86], [0.075, 0.92]]} steps={14} sides={18} at={[x, 0, 0.52]} {...FINISH.white} />
      ))}
      <Box size={[1.46, 0.09, 0.62]} at={[0, 0.95, 0.33]} {...FINISH.white} />
      <Cutout shape={porchRoof} depth={0.56} bevel={0.02} at={[0, 1.0, 0.33]} {...wall} />
      <Box size={[0.36, 0.62, 0.05]} at={[0, 0.44, 0.11]} color="#5b3a24" rough={0.6} />
      {/* Clock tower */}
      <Box size={[0.66, 1.0, 0.66]} bevel={0.02} at={[0, 1.95, -0.55]} {...wall} />
      <Box size={[0.76, 0.06, 0.76]} at={[0, 2.44, -0.55]} {...FINISH.white} />
      <Part geometry={towerRoof} at={[0, 2.46, -0.55]} {...tiles} />
      <Bar from={[0, 3.05, -0.55]} to={[0, 3.3, -0.55]} r={0.012} {...FINISH.brass} />
      <Drum r={0.225} h={0.03} at={[0, 2.12, -0.215]} turn={[Math.PI / 2, 0, 0]} {...FINISH.brass} />
      <Picture id="clock" geometry={clock} at={[0, 2.12, -0.196]} glow={0.7} />
      {/* Graduation cap on a plinth */}
      <group position={[1.6, 0, 0.98]} rotation={[0, -0.4, 0]}>
        <Drum r={[0.36, 0.4]} h={0.36} at={[0, 0.14, 0]} {...FINISH.stone} />
        <Turned profile={[[0.24, 0.32], [0.23, 0.42], [0.19, 0.52], [0, 0.54]]} steps={14} color="#1b1d2b" rough={0.8} />
        <Box size={[0.68, 0.035, 0.68]} bevel={0.012} at={[0, 0.56, 0]} turn={[0.06, Math.PI / 4, 0]} color="#1b1d2b" rough={0.75} />
        <Drum r={0.03} h={0.025} at={[0, 0.59, 0]} sides={12} {...FINISH.brass} />
        <Bar from={[0, 0.595, 0]} to={[0.34, 0.575, 0.18]} r={0.009} color="#dba63e" rough={0.6} />
        <Bar from={[0.34, 0.575, 0.18]} to={[0.36, 0.3, 0.2]} r={0.009} color="#dba63e" rough={0.6} />
        <Drum r={[0.014, 0.034]} h={0.12} at={[0.36, 0.26, 0.2]} sides={10} color="#dba63e" rough={0.6} />
      </group>
    </group>
  );
};

// ==================== CERTIFICATIONS ====================

const ribbonShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.05, 0);
  s.lineTo(0.05, 0);
  s.lineTo(0.05, -0.34);
  s.lineTo(0, -0.28);
  s.lineTo(-0.05, -0.34);
  s.closePath();
  return s;
})();

const Certifications = () => {
  const sheet = usePlane(1.96, 1.38);
  return (
    <group>
      <Drum r={[1.9, 2.0]} h={0.12} at={[0, 0.01, -0.05]} sides={48} {...FINISH.stone} />
      {/* Easel */}
      <Bar from={[-0.95, 0.05, 0.3]} to={[-0.12, 2.55, -0.32]} r={0.04} sides={8} {...FINISH.timber} />
      <Bar from={[0.95, 0.05, 0.3]} to={[0.12, 2.55, -0.32]} r={0.04} sides={8} {...FINISH.timber} />
      <Bar from={[0, 0.05, -1.05]} to={[0, 2.5, -0.36]} r={0.04} sides={8} {...FINISH.timber} />
      <Box size={[2.1, 0.07, 0.2]} at={[0, 0.62, 0.22]} {...FINISH.timber} />
      {/* Framed certificate */}
      <group position={[0, 1.46, 0.09]} rotation={[-0.24, 0, 0]}>
        {[[0, 0.78, 2.3, 0.14], [0, -0.78, 2.3, 0.14]].map(([x, y, w, h]) => <Box key={y} size={[w, h, 0.11]} bevel={0.04} at={[x, y, 0]} {...FINISH.brass} />)}
        {[-1.08, 1.08].map((x) => <Box key={x} size={[0.14, 1.6, 0.11]} bevel={0.04} at={[x, 0, 0]} {...FINISH.brass} />)}
        <Box size={[2.1, 1.5, 0.04]} at={[0, 0, -0.03]} {...FINISH.timber} />
        <Picture id="certificate" geometry={sheet} at={[0, 0, 0.0]} />
        <group position={[0.68, -0.38, 0.03]}>
          <Cutout shape={ribbonShape} depth={0.006} bevel={0.003} at={[-0.05, 0, 0]} turn={[0, 0, -0.25]} color="#a02634" rough={0.6} />
          <Cutout shape={ribbonShape} depth={0.006} bevel={0.003} at={[0.05, 0, 0.004]} turn={[0, 0, 0.25]} color="#b92d3c" rough={0.6} />
          <Drum r={0.15} h={0.035} sides={24} at={[0, 0, 0.02]} turn={[Math.PI / 2, 0, 0]} {...FINISH.brass} />
          <Cutout shape={starShape} depth={0.012} bevel={0.005} at={[0, 0, 0.045]} scale={0.36} color="#f6dc9c" rough={0.25} metal={1} />
        </group>
      </group>
      {/* Study books */}
      {['#2d6d9c', '#c4772b', '#3b7f61', '#6b4a86'].map((color, i) => (
        <group key={color} position={[-1.45, 0.07 + i * 0.13, 0.85]} rotation={[0, 0.4 - i * 0.2, 0]}>
          <Box size={[0.78 - i * 0.05, 0.12, 0.56]} bevel={0.015} at={[0, 0.06, 0]} color={color} rough={0.6} />
          <Box size={[0.74 - i * 0.05, 0.085, 0.54]} bevel={0.005} at={[0.025, 0.06, 0.018]} color="#ece2cb" rough={0.9} />
        </group>
      ))}
      <group position={[1.5, 0.07, 0.8]}>
        <Turned profile={[[0.2, 0], [0.18, 0.06], [0.05, 0.12], [0.045, 0.62]]} steps={16} {...FINISH.brass} />
        <Turned profile={[[0.06, 0.62], [0.24, 0.7], [0.3, 0.82]]} steps={10} color="#e8dcc0" rough={0.7} double glow={0.4} glowColor="#ffcf90" />
        <Drum r={0.1} h={0.08} at={[0, 0.7, 0]} {...FINISH.lamp} glow={2.4} />
      </group>
    </group>
  );
};

// ==================== CONTACT ====================

const flapShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(-1.0, 0.62);
  s.lineTo(1.0, 0.62);
  s.lineTo(0.08, -0.12);
  s.quadraticCurveTo(0, -0.17, -0.08, -0.12);
  s.closePath();
  return s;
})();
const dishProfile: Array<[number, number]> = [[0.0, 0.0], [0.2, 0.03], [0.36, 0.11], [0.47, 0.22]];

const Contact = () => {
  const dish = useSpin(0.35);
  return (
    <group>
      <Drum r={[1.95, 2.05]} h={0.12} at={[0, 0.01, -0.05]} sides={48} {...FINISH.stone} />
      {/* Letter on a plinth */}
      <group position={[-0.35, 0, 0.25]} rotation={[0, 0.14, 0]}>
        <Box size={[1.5, 0.28, 0.5]} bevel={0.05} at={[0, 0.2, 0]} {...FINISH.darkStone} />
        <group position={[0, 1.02, 0]} rotation={[-0.12, 0, 0]}>
          <Box size={[2.08, 1.36, 0.12]} bevel={0.05} color="#f0e8d8" rough={0.75} />
          <Cutout shape={flapShape} depth={0.03} bevel={0.015} at={[0, 0, 0.07]} color="#e2d6bf" rough={0.75} />
          {[-1, 1].map((s) => <Bar key={s} from={[s * 0.98, -0.62, 0.066]} to={[s * 0.18, 0.02, 0.066]} r={0.008} color="#c4b79c" rough={0.8} />)}
          <Drum r={0.17} h={0.04} at={[0, -0.13, 0.11]} turn={[Math.PI / 2, 0, 0]} sides={26} color="#a32330" rough={0.35} />
          <Cutout shape={starShape} depth={0.01} bevel={0.006} at={[0, -0.13, 0.135]} scale={0.38} color="#b93341" rough={0.35} />
          {/* Airmail border */}
          {Array.from({ length: 12 }, (_, i) => (
            <Box key={i} size={[0.13, 0.035, 0.02]} bevel={0.006} at={[-0.93 + i * 0.169, -0.655, 0.055]} color={i % 2 ? '#2f6f9f' : '#b8323f'} rough={0.7} />
          ))}
        </group>
      </group>
      {/* Radio tower */}
      <group position={[1.35, 0, -0.95]}>
        <Box size={[0.8, 0.12, 0.8]} at={[0, 0.05, 0]} {...FINISH.stone} />
        <Lattice height={2.7} base={0.27} top={0.06} bays={9} r={0.022} color="#c9ced4" rough={0.4} metal={0.8} />
        <Bar from={[0, 2.68, 0]} to={[0, 3.25, 0]} r={0.018} {...FINISH.steel} />
        {[2.05, 2.35].map((y, i) => (
          <Drum key={y} r={0.12} h={0.05} sides={18} at={[0, y, i ? 0.12 : -0.12]} turn={[Math.PI / 2, 0, 0]} {...FINISH.white} />
        ))}
        <Beacon at={[0, 3.29, 0]} phase={0.9} />
      </group>
      {/* Turning dish */}
      <Drum r={[0.12, 0.2]} h={0.5} at={[1.5, 0.28, 0.55]} sides={18} {...FINISH.white} />
      <group ref={dish} position={[1.5, 0.62, 0.55]} userData={DYNAMIC}>
        <StaticBatch>
          <group rotation={[0.75, 0, 0]}>
            <Turned profile={dishProfile} steps={18} {...FINISH.white} double />
            <Bar from={[0, 0.02, 0]} to={[0, 0.34, 0]} r={0.012} {...FINISH.steel} />
            <Drum r={0.035} h={0.05} at={[0, 0.35, 0]} sides={12} {...FINISH.darkSteel} />
          </group>
        </StaticBatch>
      </group>
      {/* Sri Lankan post box */}
      <group position={[-1.65, 0.05, -0.55]}>
        <Drum r={[0.2, 0.22]} h={0.1} at={[0, 0.05, 0]} {...FINISH.black} />
        <Drum r={0.18} h={0.8} at={[0, 0.48, 0]} color="#b3202c" rough={0.35} />
        <Turned profile={[[0.22, 0.86], [0.21, 0.92], [0.12, 1.0], [0, 1.03]]} steps={12} color="#b3202c" rough={0.35} />
        <Box size={[0.18, 0.03, 0.03]} at={[0, 0.72, 0.175]} {...FINISH.black} />
        <Box size={[0.14, 0.16, 0.02]} bevel={0.006} at={[0, 0.5, 0.176]} {...FINISH.white} />
      </group>
    </group>
  );
};

export const LANDMARKS = {
  projects: Projects,
  skills: Skills,
  experience: Experience,
  achievements: Achievements,
  leadership: Leadership,
  publications: Publications,
  opensource: OpenSource,
  education: Education,
  certifications: Certifications,
  contact: Contact,
};
