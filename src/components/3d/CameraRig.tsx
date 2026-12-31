import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { IslandId } from '../../types';
import { ISLANDS } from '../../data/islands';
import { orbitStore, zoomStore } from '../../hooks/useOrbitState';
import { prefersReducedMotion } from '../../utils/motion';

const { damp, lerp, smootherstep } = THREE.MathUtils;

const OVERVIEW_FOV = 46;
const ISLAND_FOV = 38;

/**
 * Overview framing. Looking slightly above the islands keeps the horizon, sun and stars in shot.
 * `elevation` is the camera height above `lookY`; `distance` is measured from the look-at point.
 */
const OVERVIEW = {
  desktop: { lookY: 6.5, elevation: 11, distance: 54 },
  mobile: { lookY: 5, elevation: 17, distance: 62 },
};
const horizontalDistance = ({ elevation, distance }: { elevation: number; distance: number }) =>
  Math.sqrt(distance * distance - elevation * elevation);

/**
 * Camera and look-at offsets from the selected island. On desktop the island sits left of the info panel:
 * `aside` moves the look-at point to its right, `eyeAside` the camera.
 */
const ISLAND_VIEW = {
  desktop: { aside: 5.6, eyeAside: 5.6, height: 11, distance: 24, lookY: 1.6 },
  mobile: { aside: 0, eyeAside: 0, height: 13, distance: 27, lookY: -4.6 },
};
/** Home is seen from about 9 degrees above eye level, so the skyline stands against the sky. */
const HOME_VIEW = {
  desktop: { aside: 3.9, eyeAside: 0.5, height: 5.8, distance: 24.3, lookY: 2.5 },
  mobile: { aside: 0, eyeAside: 0, height: 12, distance: 76, lookY: -15 },
};
const viewOf = (id: IslandId) => (isHome(id) ? HOME_VIEW : ISLAND_VIEW)[isDesktop() ? 'desktop' : 'mobile'];

/** Intro path: out of the cloud tops, rising around the Lotus Tower. It stays outside the ring of islands. */
const INTRO_SECONDS = 5.8;
const INTRO_POSITIONS = [[-27, 0.8, 31], [-17, 4.2, 35], [-5, 9.5, 41]].map((p) => new THREE.Vector3(...p));
const INTRO_LOOKS = [[0, 3, 0], [0, 8.2, -1], [0, 8.4, 0]].map((p) => new THREE.Vector3(...p));
const INTRO_FOVS = [40, 31, 37];

const TOWER = { x: 0.24, z: -1.5, top: 11.3, clearance: 3.4 };

const isDesktop = () => window.innerWidth >= 1024;
const isHome = (id: IslandId) => id === 'home' || id === 'identity' || id === 'about';

interface Pose {
  position: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}
const createPose = (): Pose => ({ position: new THREE.Vector3(), look: new THREE.Vector3(), fov: OVERVIEW_FOV });

/** World position of an island for a given rotation of the ring. */
function islandWorld(id: IslandId, angle: number, out: THREE.Vector3) {
  const island = ISLANDS.find((i) => i.id === (isHome(id) ? 'home' : id)) ?? ISLANDS[0];
  const [x, y, z] = island.position;
  if (island.id === 'home') return out.set(x, y, z);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return out.set(x * cos + z * sin, y, -x * sin + z * cos);
}

const scratch = new THREE.Vector3();

/**
 * Direction to view an island from, as an angle away from straight on.
 * Turns aside just enough that the Lotus Tower never stands between camera and island.
 */
function viewAzimuth(id: IslandId) {
  if (isHome(id)) return 0;
  const { x, z } = islandWorld(id, orbitStore.getTargetAngle(), scratch);
  const { aside, distance } = viewOf(id);
  for (const a of [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45, 0.6, -0.6, 0.75]) {
    const dx = Math.cos(a) * aside + Math.sin(a) * distance;
    const dz = -Math.sin(a) * aside + Math.cos(a) * distance;
    const t = THREE.MathUtils.clamp(((TOWER.x - x) * dx + (TOWER.z - z) * dz) / (dx * dx + dz * dz), 0, 1);
    if (Math.hypot(x + dx * t - TOWER.x, z + dz * t - TOWER.z) > 5.5) return a;
  }
  return 0;
}

function islandPose(id: IslandId, azimuth: number, out: Pose) {
  const { aside, eyeAside, height, distance, lookY } = viewOf(id);
  const { x, y, z } = islandWorld(id, orbitStore.getAngle(), scratch);
  const sin = Math.sin(azimuth), cos = Math.cos(azimuth);
  out.look.set(x + cos * aside, y + lookY, z - sin * aside);
  out.position.set(x + cos * eyeAside + sin * distance, y + height, z - sin * eyeAside + cos * distance);
  out.fov = ISLAND_FOV;
}

function heroPose(out: Pose) {
  if (isDesktop()) {
    out.position.set(-7.5, 16.5, 49);
    out.look.set(-7.5, 6, 0);
  } else {
    out.position.set(0, 20, 52);
    out.look.set(0, 2, 0);
  }
  out.fov = OVERVIEW_FOV;
}

/** Overview from a horizontal direction, so the visitor's viewing angle survives a visit to an island. */
function overviewPose(directionX: number, directionZ: number, out: Pose) {
  const view = isDesktop() ? OVERVIEW.desktop : OVERVIEW.mobile;
  const length = Math.hypot(directionX, directionZ);
  const far = horizontalDistance(view);
  out.look.set(0, view.lookY, 0);
  out.position.set(length > 0.3 ? (directionX / length) * far : 0, view.lookY + view.elevation, length > 0.3 ? (directionZ / length) * far : far);
  out.fov = OVERVIEW_FOV;
}

/** How far the middle of a straight flight must be raised to pass over tower and islands. */
function clearingLift(from: THREE.Vector3, to: THREE.Vector3) {
  let lift = Math.min(5, from.distanceTo(to) * 0.08);
  for (let i = 1; i < 16; i++) {
    const t = i / 16;
    const y = lerp(from.y, to.y, t);
    const x = lerp(from.x, to.x, t), z = lerp(from.z, to.z, t);
    let needed = Math.hypot(x - TOWER.x, z - TOWER.z) < TOWER.clearance ? TOWER.top + 1 - y : 0;
    for (const { id } of ISLANDS) {
      const island = islandWorld(id, orbitStore.getTargetAngle(), scratch);
      if (Math.hypot(x - island.x, z - island.z) < 6) needed = Math.max(needed, island.y + 6 - y);
    }
    // Close to either end the arc has little height to give, and those poses are clear already
    if (needed > 0) lift = Math.max(lift, needed / Math.max(0.35, Math.sin(Math.PI * t)));
  }
  return Math.min(lift, 14);
}

interface CameraRigProps {
  activeIsland: IslandId | null;
  showHero?: boolean;
  /** Plays the arrival flight; `onIntroEnd` fires once it has finished or was skipped. */
  playIntro?: boolean;
  onIntroEnd?: () => void;
}

export const CameraRig: React.FC<CameraRigProps> = ({ activeIsland, showHero = false, playIntro = false, onIntroEnd }) => {
  const controlsRef = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;

  const goal = useRef(createPose());
  const start = useRef(createPose());
  const flight = useRef({ active: false, time: 0, seconds: 1, lift: 0 });
  const intro = useRef({ active: false, time: 0 });
  const azimuth = useRef(0);
  const overviewDirection = useRef(new THREE.Vector2(0, 1));
  const isInitialized = useRef(false);
  const previous = useRef({ activeIsland, showHero });
  const idleSince = useRef(0);
  const driftClock = useRef(0);
  const offset = useRef(new THREE.Vector3());

  const updateGoal = () => {
    if (activeIsland) islandPose(activeIsland, azimuth.current, goal.current);
    else if (showHero) heroPose(goal.current);
    else overviewPose(overviewDirection.current.x, overviewDirection.current.y, goal.current);
  };

  const beginFlight = (seconds?: number) => {
    const controls = controlsRef.current;
    if (!controls) return;
    updateGoal();
    start.current.position.copy(camera.position);
    start.current.look.copy(controls.target);
    start.current.fov = camera.fov;
    const distance = camera.position.distanceTo(goal.current.position);
    flight.current = {
      active: true,
      time: 0,
      seconds: prefersReducedMotion() ? 0.01 : seconds ?? THREE.MathUtils.clamp(1.1 + distance * 0.022, 1.2, 2.4),
      lift: clearingLift(camera.position, goal.current.position),
    };
  };

  // Fly whenever an island is selected or left, or the hero opens or closes
  useEffect(() => {
    const was = previous.current;
    if (was.activeIsland === activeIsland && was.showHero === showHero) return;
    previous.current = { activeIsland, showHero };
    const controls = controlsRef.current;
    if (!controls) return;

    if (activeIsland) {
      if (!was.activeIsland) overviewDirection.current.set(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
      azimuth.current = viewAzimuth(activeIsland);
    } else {
      if (was.showHero) overviewDirection.current.set(0, 1);
      if (was.activeIsland) zoomStore.setTargetZoomDist((isDesktop() ? OVERVIEW.desktop : OVERVIEW.mobile).distance);
    }
    if (!playIntro) beginFlight();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIsland, showHero]);

  // Arrival flight, ended early by any input
  useEffect(() => {
    if (!playIntro) return;
    intro.current = { active: true, time: 0 };
    overviewDirection.current.set(0, 1);
    const events = ['pointerdown', 'wheel', 'keydown', 'touchstart'] as const;
    const finish = () => {
      if (!intro.current.active) return;
      intro.current.active = false;
      beginFlight(1);
      onIntroEnd?.();
    };
    // Let the click that started the intro pass first
    const timer = window.setTimeout(() => events.forEach((name) => window.addEventListener(name, finish, { passive: true })), 250);
    return () => {
      intro.current.active = false;
      window.clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, finish));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playIntro]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const onUserStart = () => {
      flight.current.active = false;
      idleSince.current = Infinity;
    };
    const onUserEnd = () => {
      idleSince.current = performance.now();
    };
    const onControlsChange = () => {
      // Pinch zoom moves the camera directly; keep the shared zoom value in step
      if (activeIsland || showHero || flight.current.active || intro.current.active) return;
      const distance = camera.position.distanceTo(controls.target);
      if (Math.abs(distance - zoomStore.getTargetZoomDist()) > 1.2 && idleSince.current === Infinity) {
        zoomStore.setTargetZoomDist(THREE.MathUtils.clamp(distance, 22, 78));
      }
    };
    controls.addEventListener('start', onUserStart);
    controls.addEventListener('end', onUserEnd);
    controls.addEventListener('change', onControlsChange);
    return () => {
      controls.removeEventListener('start', onUserStart);
      controls.removeEventListener('end', onUserEnd);
      controls.removeEventListener('change', onControlsChange);
    };
  }, [activeIsland, showHero, camera]);

  const setFov = (fov: number) => {
    if (Math.abs(camera.fov - fov) < 0.001) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  };

  /** Places camera and controls directly, past the limits that apply to dragging. */
  const place = (position: THREE.Vector3, look: THREE.Vector3, fov: number) => {
    const controls = controlsRef.current;
    if (!controls) return;
    camera.position.copy(position);
    controls.target.copy(look);
    camera.lookAt(look);
    setFov(fov);
  };

  useFrame((_, frameDelta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const delta = Math.min(frameDelta, 0.1);

    // Start in the right place, without flying there
    if (!isInitialized.current) {
      isInitialized.current = true;
      if (activeIsland) azimuth.current = viewAzimuth(activeIsland);
      if (!isDesktop()) zoomStore.setTargetZoomDist(OVERVIEW.mobile.distance);
      zoomStore.setZoomDist(zoomStore.getTargetZoomDist());
      updateGoal();
      place(goal.current.position, goal.current.look, goal.current.fov);
      return;
    }

    controls.enabled = !intro.current.active;
    updateGoal();

    // 1. Arrival flight
    if (intro.current.active) {
      intro.current.time += delta;
      const progress = Math.min(1, intro.current.time / INTRO_SECONDS);
      const t = smootherstep(progress, 0, 1);
      const g = goal.current;
      offset.current.copy(INTRO_LOOKS[0]);
      cubic(INTRO_POSITIONS, g.position, t, scratch);
      cubic(INTRO_LOOKS, g.look, t, offset.current);
      const [f0, f1, f2] = INTRO_FOVS;
      place(scratch, offset.current, bezier(f0, f1, f2, g.fov, t));
      if (progress === 1) {
        intro.current.active = false;
        idleSince.current = performance.now();
        onIntroEnd?.();
      }
      return;
    }

    // 2. Flight between overview, hero and islands: an eased arc over the terrain
    const f = flight.current;
    if (f.active) {
      f.time += delta;
      const progress = Math.min(1, f.time / f.seconds);
      const t = smootherstep(progress, 0, 1);
      scratch.lerpVectors(start.current.position, goal.current.position, t);
      scratch.y += Math.sin(Math.PI * t) * f.lift;
      // Turn towards the destination a little ahead of the movement
      offset.current.lerpVectors(start.current.look, goal.current.look, smootherstep(Math.min(1, progress * 1.2), 0, 1));
      place(scratch, offset.current, lerp(start.current.fov, goal.current.fov, t));
      if (progress === 1) {
        f.active = false;
        idleSince.current = performance.now();
      }
      return;
    }

    // 3. Free viewing: the visitor orbits, the look-at point settles on its subject
    const settle = 1 - Math.exp(-3.5 * delta);
    controls.target.lerp(goal.current.look, settle);
    setFov(damp(camera.fov, goal.current.fov, 4, delta));

    if (!activeIsland && !showHero) {
      const zoom = zoomStore.getTargetZoomDist();
      if (Math.abs(zoomStore.getZoomDist() - zoom) > 0.01) zoomStore.setZoomDist(damp(zoomStore.getZoomDist(), zoom, 5, delta));
      const { current: arm } = offset;
      arm.copy(camera.position).sub(controls.target);
      const length = arm.length();
      if (length > 0.001) camera.position.copy(controls.target).add(arm.setLength(damp(length, zoom, 5, delta)));
    }

    // Slow sway of a few degrees while nobody touches the controls
    if (!prefersReducedMotion() && performance.now() - idleSince.current > 3500) {
      driftClock.current += delta;
      const turn = Math.cos(driftClock.current * 0.16) * 0.0075 * delta;
      const { current: arm } = offset;
      arm.copy(camera.position).sub(controls.target);
      const cos = Math.cos(turn), sin = Math.sin(turn);
      camera.position.x = controls.target.x + arm.x * cos + arm.z * sin;
      camera.position.z = controls.target.z - arm.x * sin + arm.z * cos;
    }
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableRotate={true}
      rotateSpeed={0.8}
      enablePan={true}
      panSpeed={0.7}
      enableZoom={true}
      minDistance={18}
      maxDistance={80}
      minPolarAngle={Math.PI / 12} // Allows looking from high overhead
      maxPolarAngle={Math.PI / 2 + 0.04} // Prevents dipping below the cloud sea
      enableDamping={true}
      dampingFactor={0.06}
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
    />
  );
};

const bezier = (a: number, b: number, c: number, d: number, t: number) => {
  const s = 1 - t;
  return s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
};

function cubic([a, b, c]: THREE.Vector3[], d: THREE.Vector3, t: number, out: THREE.Vector3) {
  return out.set(bezier(a.x, b.x, c.x, d.x, t), bezier(a.y, b.y, c.y, d.y, t), bezier(a.z, b.z, c.z, d.z, t));
}
