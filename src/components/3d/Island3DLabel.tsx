import React, { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

interface Island3DLabelProps {
  label: string;
  sublabel?: string;
  icon?: string;
  isActive: boolean;
  isHovered: boolean;
  isHomeIsland?: boolean;
  position?: [number, number, number];
  onClick?: () => void;
  onPointerOver?: () => void;
  onPointerOut?: () => void;
  occludeRef?: React.RefObject<THREE.Group | null>;
}

export const Island3DLabel: React.FC<Island3DLabelProps> = ({
  label,
  sublabel,
  icon,
  isActive,
  isHovered,
  isHomeIsland = false,
  position = [0, 0.4, 2.8],
  onClick,
  onPointerOver,
  onPointerOut,
  occludeRef,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const [isRaycastOccluded, setIsRaycastOccluded] = useState<boolean>(false);
  const [isBehindHomeOccluded, setIsBehindHomeOccluded] = useState<boolean>(false);

  // Reusable vectors for performance (avoiding GC in 60fps loop)
  const vCamRight = useRef(new THREE.Vector3());
  const vCamDir = useRef(new THREE.Vector3());
  const vCamUp = useRef(new THREE.Vector3());
  const vTargetWorld = useRef(new THREE.Vector3());
  const homeCenter = useRef(new THREE.Vector3(0, 1.8, 0));
  const vHomeNdc = useRef(new THREE.Vector3());
  const vLabelNdc = useRef(new THREE.Vector3());
  const vIsland = useRef(new THREE.Vector3());
  const vScratch = useRef(new THREE.Vector3());

  useFrame(({ camera }) => {
    if (!groupRef.current || !groupRef.current.parent) return;

    // 1. DYNAMIC CAMERA-RELATIVE POSITIONING
    // Calculate camera-horizontal right & forward vectors
    camera.matrixWorld.extractBasis(vCamRight.current, vCamUp.current, vCamDir.current);
    vCamRight.current.y = 0;
    vCamRight.current.normalize();

    camera.getWorldDirection(vCamDir.current);
    vCamDir.current.y = 0;
    vCamDir.current.normalize();

    // Island origin in world space
    const islandWorldPos = vIsland.current;
    groupRef.current.parent.getWorldPosition(islandWorldPos);

    // Determine if this island is located behind Home Island relative to the camera
    const distToCam = camera.position.distanceTo(islandWorldPos);
    const homeDistToCam = camera.position.distanceTo(homeCenter.current);
    const isBehindHome = !isHomeIsland && distToCam > homeDistToCam + 1.6;

    // Offsets from island center:
    // When an island is clicked, its label sits behind the island on its back side as an elevated backdrop.
    // In overview mode, islands behind Home Island have their labels on their outer flank and properly occluded behind Home Island's 3D structures.
    let leftDist: number;
    let frontDist: number;
    let heightDist: number;

    if (isActive) {
      // User request: "once click on the island, that islands label need to be show behind the island in back side of the island"
      // Home is the exception: its label sits below the left shore, clear of skyline and waterfalls
      leftDist = isHomeIsland ? 2.4 : 0.0;
      frontDist = isHomeIsland ? 3.4 : -2.2; // Positioned on the back side behind the island's structures
      heightDist = isHomeIsland ? -3.3 : 2.6; // Elevated backdrop hovering over the back rim
    } else if (isHomeIsland) {
      leftDist = 6.4;
      frontDist = 1.0;
      heightDist = -0.4;
    } else if (isBehindHome) {
      // Background island: determine outer flank relative to Home Island
      const lateralFromHome = vScratch.current.copy(islandWorldPos).sub(homeCenter.current).dot(vCamRight.current);
      // If to the right of Home Island, offset to the right flank (negative leftDist)
      // If to the left of Home Island, offset to the left flank (positive leftDist)
      const flankDirection = lateralFromHome >= 0 ? -1 : 1;
      leftDist = flankDirection * 3.8;
      frontDist = -0.2; // backward in depth
      heightDist = 2.4; // elevated in the open sky
    } else {
      // Foreground / side islands
      leftDist = 3.8;
      frontDist = 0.6;
      heightDist = 0.8;
    }

    // Compute desired world position towards camera-relative position
    vTargetWorld.current.copy(islandWorldPos)
      .addScaledVector(vCamRight.current, -leftDist) // horizontal offset
      .addScaledVector(vCamDir.current, -frontDist);  // depth offset (negative = behind island)
    vTargetWorld.current.y = islandWorldPos.y + heightDist;

    // Convert into parent island group's local coordinate space
    const localTarget = groupRef.current.parent.worldToLocal(vScratch.current.copy(vTargetWorld.current));
    groupRef.current.position.lerp(localTarget, 0.25);

    // 2. MATHEMATICAL OCCLUSION DETECTION BEHIND HOME ISLAND & LOTUS TOWER:
    // User request: "when island behind the home island, that behind island's label also appear behind the 3d objects in the home island"
    if (!isHomeIsland && isBehindHome && !isActive) {
      vHomeNdc.current.copy(homeCenter.current).project(camera);
      vLabelNdc.current.copy(vTargetWorld.current).project(camera);

      // Home Island and Lotus Tower project to a central silhouette in screen space
      const screenDistX = Math.abs(vLabelNdc.current.x - vHomeNdc.current.x);
      const isBehindSilhouette =
        screenDistX < 0.24 &&
        vLabelNdc.current.y <= vHomeNdc.current.y + 0.38 &&
        vLabelNdc.current.y >= vHomeNdc.current.y - 0.28;

      if (isBehindSilhouette !== isBehindHomeOccluded) {
        setIsBehindHomeOccluded(isBehindSilhouette);
      }
    } else if (isBehindHomeOccluded) {
      setIsBehindHomeOccluded(false);
    }
  });

  const isOccluded = isRaycastOccluded || isBehindHomeOccluded;

  return (
    <group ref={groupRef} position={position}>
      <Html
        center
        distanceFactor={isActive ? 30 : 38}
        zIndexRange={[10, 1]}
        occlude={isHomeIsland || !occludeRef ? undefined : [occludeRef as any]}
        onOcclude={setIsRaycastOccluded}
      >
        <button
          onClick={onClick}
          onPointerOver={onPointerOver}
          onPointerOut={onPointerOut}
          className={`transition-all duration-300 select-none whitespace-nowrap text-center cursor-pointer rounded-lg border shadow-lg backdrop-blur-sm ${
            isOccluded
              ? 'opacity-0 pointer-events-none scale-75'
              : 'opacity-100 pointer-events-auto scale-100'
          } ${
            isActive
              ? 'px-3 py-1.5 bg-slate-950/95 border-sky-400 text-white shadow-[0_0_20px_rgba(56,189,248,0.7)] scale-105'
              : isHovered
              ? 'px-2.5 py-1 bg-slate-950/95 border-sky-300 text-white shadow-[0_0_16px_rgba(56,189,248,0.6)] scale-105'
              : 'px-2 py-0.5 bg-slate-950/85 border-sky-400/30 text-slate-200 hover:border-sky-300 hover:text-white'
          }`}
          title={`Explore ${label}`}
        >
          <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold font-display tracking-tight leading-snug">
            {icon && <span className="text-xs leading-none">{icon}</span>}
            <span>{label}</span>
          </div>
          {sublabel && (
            <div className="text-[8px] font-mono text-sky-300/90 font-medium leading-none mt-0.5">
              {sublabel}
            </div>
          )}
        </button>
      </Html>
    </group>
  );
};
