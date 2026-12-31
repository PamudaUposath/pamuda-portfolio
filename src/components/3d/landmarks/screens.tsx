import React, { useMemo } from 'react';
import * as THREE from 'three';
import { DYNAMIC } from '../StaticBatch';
import { createRandom } from '../terrain';

/** Pictures drawn once into a single texture: what is on the screens, pages and certificate. */
const SIZE = 1024;
const REGIONS = {
  code: [0, 0, 512, 340],
  slide: [512, 0, 512, 280],
  pageLeft: [0, 340, 256, 360],
  pageRight: [256, 340, 256, 360],
  certificate: [512, 280, 512, 360],
  clock: [512, 640, 128, 128],
  envelope: [640, 640, 384, 256],
} as const;
export type ScreenId = keyof typeof REGIONS;

function paint(ctx: CanvasRenderingContext2D) {
  const random = createRandom(5);
  const rows = (x: number, y: number, w: number, count: number, step: number, thick: number) => {
    for (let i = 0; i < count; i++) ctx.fillRect(x, y + i * step, w * (i === count - 1 ? 0.6 : 0.9 + random() * 0.1), thick);
  };

  // Code editor
  ctx.fillStyle = '#0d1622';
  ctx.fillRect(0, 0, 512, 340);
  ctx.fillStyle = '#152233';
  ctx.fillRect(0, 0, 512, 24);
  ctx.fillRect(0, 24, 92, 316);
  ['#ff6159', '#ffbd2e', '#28c840'].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(14 + i * 16, 12, 5, 0, 6.3);
    ctx.fill();
  });
  ctx.fillStyle = '#4c637c';
  for (let i = 0; i < 13; i++) ctx.fillRect(12 + (i % 3) * 8, 40 + i * 22, 40 + random() * 20, 5);
  const syntax = ['#c792ea', '#82aaff', '#c3e88d', '#f78c6c', '#d6deeb', '#7fdbca'];
  let indent = 0;
  for (let i = 0; i < 17; i++) {
    indent = Math.max(0, Math.min(3, indent + Math.round(random() * 2 - 0.9)));
    let x = 124 + indent * 20;
    ctx.fillStyle = '#33475c';
    ctx.fillRect(104, 40 + i * 17, 9, 5);
    for (let k = 0; k < 2 + random() * 4; k++) {
      const w = 16 + random() * 58;
      if (x + w > 495) break;
      ctx.fillStyle = syntax[Math.floor(random() * syntax.length)];
      ctx.fillRect(x, 39 + i * 17, w, 7);
      x += w + 9;
    }
  }

  // Keynote slide: a cloud over a community of dots
  const sky = ctx.createLinearGradient(512, 0, 1024, 280);
  sky.addColorStop(0, '#10243f');
  sky.addColorStop(1, '#1d4e79');
  ctx.fillStyle = sky;
  ctx.fillRect(512, 0, 512, 280);
  ctx.fillStyle = '#ff9f2e';
  ctx.fillRect(552, 44, 250, 20);
  ctx.fillStyle = '#dbe7f3';
  ctx.fillRect(552, 80, 180, 9);
  ctx.fillRect(552, 100, 210, 9);
  for (let i = 0; i < 52; i++) {
    ctx.fillStyle = i % 5 === 0 ? '#ff9f2e' : '#8fc4ec';
    ctx.beginPath();
    ctx.arc(560 + (i % 13) * 17, 170 + Math.floor(i / 13) * 22, 5, 0, 6.3);
    ctx.fill();
  }
  ctx.fillStyle = '#f1f6fb';
  ctx.beginPath();
  for (const [x, y, r] of [[880, 150, 40], [925, 130, 50], [968, 155, 34], [925, 165, 36]]) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, 6.3);
  }
  ctx.fill();

  // Journal pages
  for (const x of [0, 256]) {
    ctx.fillStyle = '#f3eddf';
    ctx.fillRect(x, 340, 256, 360);
  }
  ctx.fillStyle = '#3a3a44';
  ctx.fillRect(28, 366, 170, 12);
  ctx.fillStyle = '#8b8778';
  rows(28, 392, 200, 6, 11, 4);
  rows(28, 610, 200, 6, 11, 4);
  ctx.strokeStyle = '#4b4b55';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 470, 200, 124);
  for (const [color, lift] of [['#2f7fb5', 0], ['#d0802a', 26]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const spike = i > 24 && i < 30 ? 46 - lift : 0;
      ctx.lineTo(30 + i * 4.9, 570 - lift - spike - random() * 10);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#8b8778';
  rows(284, 366, 200, 9, 11, 4);
  rows(284, 622, 200, 5, 11, 4);
  [58, 84, 70, 118, 96].forEach((h, i) => {
    ctx.fillStyle = i === 3 ? '#d0802a' : '#5d86a8';
    ctx.fillRect(298 + i * 37, 598 - h, 24, h);
  });

  // Certificate
  ctx.fillStyle = '#f7f1e2';
  ctx.fillRect(512, 280, 512, 360);
  ctx.strokeStyle = '#b58d3d';
  ctx.lineWidth = 5;
  ctx.strokeRect(532, 300, 472, 320);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(542, 310, 452, 300);
  ctx.fillStyle = '#e8912a';
  ctx.fillRect(698, 336, 140, 22);
  ctx.fillStyle = '#2b3445';
  ctx.fillRect(628, 384, 280, 18);
  ctx.fillStyle = '#8b8778';
  ctx.fillRect(658, 424, 220, 7);
  ctx.fillRect(638, 442, 260, 7);
  ctx.fillRect(688, 460, 160, 7);
  ctx.fillStyle = '#2b3445';
  ctx.fillRect(580, 566, 120, 3);
  ctx.strokeStyle = '#2b3445';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 40; i++) ctx.lineTo(590 + i * 2.4, 552 + Math.sin(i * 0.9) * (12 - i * 0.2));
  ctx.stroke();

  // Clock
  ctx.fillStyle = '#fbf5e4';
  ctx.fillRect(512, 640, 128, 128);
  ctx.strokeStyle = '#2b2b30';
  ctx.lineWidth = 6;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    ctx.beginPath();
    ctx.moveTo(576 + Math.cos(a) * 46, 704 + Math.sin(a) * 46);
    ctx.lineTo(576 + Math.cos(a) * 55, 704 + Math.sin(a) * 55);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(556, 690);
  ctx.lineTo(576, 704);
  ctx.lineTo(604, 672);
  ctx.stroke();
}

let atlas: THREE.CanvasTexture | null = null;
function getAtlas() {
  if (atlas) return atlas;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  paint(canvas.getContext('2d')!);
  atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  return atlas;
}

/** Points a geometry's 0-1 UVs at one picture of the atlas. */
function useRegion(geometry: THREE.BufferGeometry, id: ScreenId) {
  return useMemo(() => {
    const [x, y, w, h] = REGIONS[id];
    const mapped = geometry.clone();
    const { uv } = mapped.attributes as Record<string, THREE.BufferAttribute>;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * w) / SIZE, 1 - (y + (1 - uv.getY(i)) * h) / SIZE);
    return mapped;
  }, [geometry, id]);
}

/** A picture on a surface. `glow` lights it like a display; 0 leaves it printed. */
export const Picture: React.FC<{ id: ScreenId; geometry: THREE.BufferGeometry; at?: [number, number, number]; turn?: [number, number, number]; glow?: number }> = ({
  id, geometry, at, turn, glow = 0,
}) => {
  const mapped = useRegion(geometry, id);
  return (
    <mesh geometry={mapped} position={at} rotation={turn} userData={DYNAMIC} receiveShadow>
      {glow > 0 ? (
        <meshStandardMaterial color="#05080c" emissive="#ffffff" emissiveMap={getAtlas()} emissiveIntensity={glow} roughness={0.15} />
      ) : (
        <meshStandardMaterial map={getAtlas()} roughness={0.85} side={THREE.DoubleSide} />
      )}
    </mesh>
  );
};
