import React, { useRef, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { SkyAtmosphere } from './SkyAtmosphere';
import { CloudField } from './CloudField';
import { OverviewBackgroundObjects } from './OverviewBackgroundObjects';
import { SriLankanArchipelago } from './SriLankanArchipelago';
import { CameraRig } from './CameraRig';
import { SceneEnvironment } from './SceneEnvironment';
import { PostEffects } from './PostEffects';
import { WaterClock } from './Water';
import { Warmup } from './Warmup';
import { DayNight, TintedClouds } from './dayNight';
import type { IslandId, CloudTheme } from '../../types';
import { orbitStore, zoomStore } from '../../hooks/useOrbitState';
import { qualityStore, useQuality } from '../../hooks/useQuality';
import { worldLoading } from '../../utils/worldLoading';

THREE.DefaultLoadingManager.onProgress = (_, loaded, total) => {
  // More files can be queued while others arrive; the share must not fall
  worldLoading.update({ assets: Math.max(worldLoading.get().assets, loaded / total) });
};

export interface CloudVerseCanvasProps {
  activeIsland: IslandId | null;
  onSelectIsland: (id: IslandId) => void;
  isIncidentActive: boolean;
  isResolved: boolean;
  onHoverIsland?: (id: IslandId | null) => void;
  showLabels?: boolean;
  theme?: CloudTheme;
  showHero?: boolean;
  playIntro?: boolean;
  onIntroEnd?: () => void;
}

export const CloudVerseCanvas: React.FC<CloudVerseCanvasProps> = ({
  activeIsland,
  onSelectIsland,
  isIncidentActive,
  isResolved,
  onHoverIsland,
  showLabels = true,
  theme = 'daylight',
  showHero = false,
  playIntro = false,
  onIntroEnd,
}) => {
  const { maxDpr } = useQuality();
  const [isCompiled, setIsCompiled] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hoveredIslandRef = useRef<IslandId | null>(null);
  const lastIslandScrollTime = useRef<number>(0);

  const handleHoverIsland = (id: IslandId | null) => {
    hoveredIslandRef.current = id;
    if (onHoverIsland) {
      onHoverIsland(id);
    }
  };

  // Context-aware mouse wheel listener:
  // - If cursor is hovering an island: scrolling moves to the next/previous island in rotation
  // - If cursor is outside of any island: scrolling zooms the world in and out
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (activeIsland) return; // Allow normal modal scrolling when an island info panel is open

      e.preventDefault();

      const isHoveringIsland = hoveredIslandRef.current !== null;

      if (isHoveringIsland) {
        // User request: "hover an island and scroll need to move to next island as a rotation"
        // 10 surrounding islands arranged along circular orbit: angular step is 36 deg = (2 * PI / 10)
        const islandStep = (2 * Math.PI) / 10;
        const direction = e.deltaY > 0 ? 1 : -1;

        const now = performance.now();
        // Throttle so each mouse wheel notch advances by exactly 1 island step smoothly
        if (now - lastIslandScrollTime.current > 160) {
          lastIslandScrollTime.current = now;
          const currentTarget = orbitStore.getTargetAngle();
          // Snap cleanly to the next island position
          const nextTarget = Math.round((currentTarget + direction * islandStep) / islandStep) * islandStep;
          orbitStore.setTargetAngle(nextTarget);
        }
      } else {
        // User request: "but outside of the island scrolling can be zoom in and out the world"
        const zoomDelta = (e.deltaY > 0 ? 1 : -1) * 3.8;
        zoomStore.zoomDelta(zoomDelta);
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [activeIsland]);

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', height: '100%', position: 'absolute', inset: 0 }}
    >
      <Canvas
        camera={{ position: [0, 18.5, 48.0], fov: 46, near: 0.1, far: 1400 }}
        shadows="percentage"
        dpr={[1, maxDpr]}
        frameloop={isCompiled ? 'always' : 'never'}
        onCreated={({ gl }) => {
          // Reading shader logs blocks the page while each program compiles
          gl.debug.checkShaderErrors = import.meta.env.DEV;
        }}
        gl={{
          antialias: false, // SMAA runs in PostEffects
          powerPreference: 'high-performance',
        }}
      >
        {/* Blends every colour and light between day, night and the incident states */}
        <DayNight theme={theme} alert={isResolved ? 'resolved' : isIncidentActive ? 'incident' : null} />

        {/* Atmospheric Sunlight, Sky & Fog */}
        <SkyAtmosphere />

        {/* Image-Based Lighting for Materials */}
        <SceneEnvironment />

        <WaterClock />

        {/* Every soft cloud tuft below is a <Cloud> batched into this single draw call */}
        <TintedClouds>
        {/* Cloud Sea, Drifting Wisps & Motes */}
        <CloudField />

        {/* Thematic Background Celestial Objects: Cloud Satellites & Microservice Architecture Nodes */}
        <OverviewBackgroundObjects
          isIncidentActive={isIncidentActive}
          isResolved={isResolved}
        />

        {/* Sri Lankan-Inspired Sculpted Floating Archipelago */}
        <SriLankanArchipelago
          activeIsland={activeIsland}
          onSelectIsland={onSelectIsland}
          onHoverIsland={handleHoverIsland}
          showLabels={showLabels}
        />

        </TintedClouds>

        {/* Cinematic Camera Rig & Orbit Controls */}
        <CameraRig activeIsland={activeIsland} showHero={showHero} playIntro={playIntro} onIntroEnd={onIntroEnd} />

        {/* Lens: AO, Bloom, Tone Mapping, Grade, Anti-Aliasing */}
        <PostEffects activeIsland={activeIsland} />

        {/* Steps quality down when frames get slow, and back up when there is room */}
        {isReady && (
          <PerformanceMonitor
            ms={300}
            iterations={8}
            bounds={() => [40, 57]}
            onDecline={() => qualityStore.step(-1)}
            onIncline={() => qualityStore.step(1)}
          />
        )}

        <Warmup onCompiled={() => setIsCompiled(true)} onReady={() => setIsReady(true)} />
      </Canvas>

      {/* Still image until the first frames are drawn */}
      <div
        aria-hidden
        className={`absolute inset-0 bg-cover bg-center pointer-events-none transition-opacity duration-700 ${isReady ? 'opacity-0' : 'opacity-100'}`}
        style={{ backgroundImage: 'url(/cinematic_loading_bg.jpg)' }}
      />
    </div>
  );
};
