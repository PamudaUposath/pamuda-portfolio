import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createBoulder } from '../terrain';
import { BAY, FLOOR, facadeMaterial, solidMaterial } from './facadeMaterial';

type Vec3 = [number, number, number];
/** Plan outline as [x, z] points, ordered so that walls face outwards. */
export type Outline = Array<[number, number]>;
/** Height of a wall's upper edge, constant or varying along the outline. */
type Top = number | ((x: number, z: number) => number);

export interface Paint {
  color: string;
  rough?: number;
  metal?: number;
  /** Emission in the paint's own colour, at full city light. */
  glow?: number;
}

export interface Windows {
  color: string;
  seed: number;
  /** Wall left around each window, as a share of its bay and storey. */
  margin?: [number, number];
  /** Extra share of lit windows, for lobbies and bridges. */
  bright?: number;
  floor?: number;
  bay?: number;
}

export const PAINT = {
  slab: { color: '#a9a49b', rough: 0.75 },
  concrete: { color: '#c4beb3', rough: 0.8 },
  white: { color: '#e6e1d8', rough: 0.7 },
  dark: { color: '#2a2e36', rough: 0.5, metal: 0.3 },
  gold: { color: '#e0aa4e', rough: 0.28, metal: 1, glow: 0.35 },
  goldLight: { color: '#ffb84d', rough: 0.4, glow: 3.2 },
  stone: { color: '#8d8272', rough: 0.9, glow: 0.12 },
  leaf: { color: '#4d7f33', rough: 0.9, glow: 0.16 },
} satisfies Record<string, Paint>;

export const oval = (w: number, d: number, sides = 48): Outline =>
  Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    return [Math.cos(a) * w * 0.5, -Math.sin(a) * d * 0.5];
  });

/** Rectangle with cut corners. */
export const rect = (w: number, d: number, cut = 0.03): Outline => {
  const x = w / 2, z = d / 2;
  return [[x, z - cut], [x, -z + cut], [x - cut, -z], [-x + cut, -z], [-x, -z + cut], [-x, z - cut], [-x + cut, z], [x - cut, z]];
};

/** Rectangle with round corners. */
export const rounded = (w: number, d: number, r: number, steps = 6): Outline => {
  const corners: Array<[number, number, number]> = [[w / 2 - r, d / 2 - r, 0], [w / 2 - r, -d / 2 + r, 1], [-w / 2 + r, -d / 2 + r, 2], [-w / 2 + r, d / 2 - r, 3]];
  return corners.flatMap(([x, z, quarter]) =>
    Array.from({ length: steps + 1 }, (_, i): [number, number] => {
      const a = Math.PI / 2 - (quarter + i / steps) * (Math.PI / 2);
      return [x + Math.cos(a) * r, z + Math.sin(a) * r];
    })
  );
};

const heightAt = (top: Top, x: number, z: number) => (typeof top === 'number' ? top : top(x, z));

/** Collects quads with flat normals. */
class Quads {
  position: number[] = [];
  normal: number[] = [];
  uv: number[] = [];

  add(a: Vec3, b: Vec3, c: Vec3, d: Vec3, uvs: number[] = [0, 0, 0, 0, 0, 0, 0, 0]) {
    // From the diagonals, so quads collapsed to a triangle still have a normal
    const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(...n) || 1;
    n = n.map((k) => k / length);
    const corners = [a, b, c, a, c, d];
    const order = [0, 1, 2, 0, 2, 3];
    corners.forEach((p, i) => {
      this.position.push(...p);
      this.normal.push(...n);
      this.uv.push(uvs[order[i] * 2], uvs[order[i] * 2 + 1]);
    });
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    return geometry;
  }
}

function fill(geometry: THREE.BufferGeometry, name: string, values: number[]) {
  const count = geometry.attributes.position.count;
  const data = new Float32Array(count * values.length);
  for (let i = 0; i < count; i++) data.set(values, i * values.length);
  geometry.setAttribute(name, new THREE.BufferAttribute(data, values.length));
}

const traits = ({ rough = 0.7, metal = 0, glow = 0 }: Paint) => [rough, metal, glow];
const up = new THREE.Vector3(0, 1, 0);

interface Instance {
  matrix: THREE.Matrix4;
  color: THREE.Color;
  trait: number[];
}

/**
 * Collects the pieces of many buildings, and draws them with one call per kind:
 * windowed walls and solid shapes merged, boxes, shrubs and stones instanced.
 */
export class Kit {
  private walls: THREE.BufferGeometry[] = [];
  private solids: THREE.BufferGeometry[] = [];
  private boxes: Instance[] = [];
  private shrubs: Instance[] = [];
  private stones: Instance[] = [];

  /** Any geometry in one paint. `glowAt` varies its glow with height. */
  solid(source: THREE.BufferGeometry, paint: Paint, at: Vec3 = [0, 0, 0], glowAt?: (y: number) => number) {
    const geometry = source.index ? source.toNonIndexed() : source;
    if (geometry !== source) source.dispose();
    for (const name of Object.keys(geometry.attributes)) if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name);
    fill(geometry, 'color', new THREE.Color(paint.color).toArray());
    fill(geometry, 'trait', traits(paint));
    if (glowAt) for (let i = 0; i < geometry.attributes.trait.count; i++) geometry.attributes.trait.setZ(i, glowAt(geometry.attributes.position.getY(i)));
    this.solids.push(geometry.translate(...at));
  }

  /** Geometry whose `uv` already counts bays and floors. */
  windowed(geometry: THREE.BufferGeometry, { color, seed, margin = [0.1, 0.16], bright = 0 }: Windows, at: Vec3 = [0, 0, 0]) {
    fill(geometry, 'color', new THREE.Color(color).toArray());
    fill(geometry, 'facade', [seed, ...margin, bright]);
    this.walls.push(geometry.translate(...at));
  }

  /** Walls with windows around an outline, and a roof in `roof` paint. */
  tower(outline: Outline, y0: number, top: Top, windows: Windows, at: Vec3, roof: Paint = PAINT.dark) {
    const { floor = FLOOR, bay = BAY } = windows;
    const quads = new Quads(), cap = new Quads();
    const smooth = outline.length > 12;
    let run = 0;
    outline.forEach(([ax, az], i) => {
      const [bx, bz] = outline[(i + 1) % outline.length];
      const length = Math.hypot(bx - ax, bz - az);
      const bays = smooth ? length / bay : Math.max(1, Math.round(length / bay));
      const ta = heightAt(top, ax, az), tb = heightAt(top, bx, bz);
      quads.add([ax, y0, az], [bx, y0, bz], [bx, tb, bz], [ax, ta, az], [run, 0, run + bays, 0, run + bays, (tb - y0) / floor, run, (ta - y0) / floor]);
      cap.add([0, heightAt(top, 0, 0), 0], [ax, ta, az], [bx, tb, bz], [0, heightAt(top, 0, 0), 0]);
      run += bays;
    });
    // Whole bays around a closed curve, so no window is cut at the seam
    if (smooth) for (let i = 0; i < quads.uv.length; i += 2) quads.uv[i] *= Math.round(run) / run;
    this.windowed(quads.build(), windows, at);
    this.solid(cap.build(), roof, at);
  }

  /** Thin floor plate standing `out` proud of the walls; left away where a sloping roof is lower. */
  plate(outline: Outline, y: number, thickness: number, out: number, paint: Paint, at: Vec3, top: Top = Infinity) {
    const quads = new Quads();
    const grow = ([x, z]: [number, number]): [number, number] => {
      const r = Math.hypot(x, z);
      return [x * (1 + out / r), z * (1 + out / r)];
    };
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length];
      if (y + thickness > Math.min(heightAt(top, ...a), heightAt(top, ...b))) return;
      const [ax, az] = grow(a), [bx, bz] = grow(b);
      const y1 = y + thickness;
      quads.add([ax, y, az], [bx, y, bz], [bx, y1, bz], [ax, y1, az]);
      quads.add([ax, y1, az], [bx, y1, bz], [b[0], y1, b[1]], [a[0], y1, a[1]]);
      quads.add([a[0], y, a[1]], [b[0], y, b[1]], [bx, y, bz], [ax, y, az]);
    });
    if (quads.position.length) this.solid(quads.build(), paint, at);
  }

  /** Round line through points, such as a light ribbon. */
  line(points: THREE.Vector3[], r: number, paint: Paint, at: Vec3 = [0, 0, 0], closed = false, segments = 48) {
    this.solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), segments, r, 5, closed), paint, at);
  }

  box(size: Vec3, at: Vec3, paint: Paint, turnY = 0) {
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromAxisAngle(up, turnY), new THREE.Vector3(...size));
    this.boxes.push({ matrix, color: new THREE.Color(paint.color), trait: traits(paint) });
  }

  /** Square bar between two points. */
  bar(from: Vec3, to: Vec3, width: number, paint: Paint, depth = width) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const direction = b.clone().sub(a);
    const length = direction.length();
    const matrix = new THREE.Matrix4().compose(
      a.add(b).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(up, direction.normalize()),
      new THREE.Vector3(width, length + width * 0.6, depth)
    );
    this.boxes.push({ matrix, color: new THREE.Color(paint.color), trait: traits(paint) });
  }

  shrub(at: Vec3, size: number, shade = 1) {
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromAxisAngle(up, at[0] * 40 + at[1] * 17),
      new THREE.Vector3(size, size * 0.8, size)
    );
    this.shrubs.push({ matrix, color: new THREE.Color(PAINT.leaf.color).multiplyScalar(shade), trait: traits(PAINT.leaf) });
  }

  stone(at: Vec3, size: number, shade = 1) {
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromAxisAngle(up, at[0] * 31 + at[2] * 53),
      new THREE.Vector3(size * 0.62, size * 0.5, size * 0.55)
    );
    this.stones.push({ matrix, color: new THREE.Color(PAINT.stone.color).multiplyScalar(shade), trait: traits(PAINT.stone) });
  }

  build() {
    const merge = (parts: THREE.BufferGeometry[]) => {
      const merged = parts.length ? mergeGeometries(parts) : null;
      parts.forEach((part) => part.dispose());
      return merged;
    };
    return {
      walls: merge(this.walls),
      solids: merge(this.solids),
      instances: [
        instanced(new THREE.BoxGeometry(1, 1, 1), this.boxes),
        instanced(createShrub(), this.shrubs),
        instanced(createBoulder(1, 8, 1), this.stones),
      ].filter((mesh) => mesh !== null),
    };
  }
}

/** Ball of leaves: a sphere broken up into irregular lobes. */
function createShrub() {
  const faceted = new THREE.IcosahedronGeometry(0.5, 2);
  faceted.deleteAttribute('normal').deleteAttribute('uv');
  const geometry = mergeVertices(faceted);
  faceted.dispose();
  const { position } = geometry.attributes;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const bump = 1 + 0.2 * Math.sin(v.x * 23 + v.y * 9) * Math.sin(v.z * 19 + v.y * 14) + 0.12 * Math.sin(v.y * 31 + v.x * 17);
    position.setXYZ(i, v.x * bump, v.y * bump, v.z * bump);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function instanced(geometry: THREE.BufferGeometry, items: Instance[]) {
  if (!items.length) {
    geometry.dispose();
    return null;
  }
  geometry.setAttribute('color', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.color.toArray())), 3));
  geometry.setAttribute('trait', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.trait)), 3));
  const mesh = new THREE.InstancedMesh(geometry, solidMaterial, items.length);
  items.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Draws everything `build` adds to a kit. `build` must be a stable function. */
export const KitMeshes: React.FC<{ build: (kit: Kit) => void }> = ({ build }) => {
  const { walls, solids, instances } = useMemo(() => {
    const kit = new Kit();
    build(kit);
    return kit.build();
  }, [build]);

  useEffect(
    () => () => {
      walls?.dispose();
      solids?.dispose();
      for (const mesh of instances) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
    },
    [walls, solids, instances]
  );

  return (
    <>
      {walls && <mesh geometry={walls} material={facadeMaterial} castShadow receiveShadow />}
      {solids && <mesh geometry={solids} material={solidMaterial} castShadow receiveShadow />}
      {instances.map((mesh, i) => <primitive key={i} object={mesh} />)}
    </>
  );
};
