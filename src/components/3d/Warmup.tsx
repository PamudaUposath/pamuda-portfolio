import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { worldLoading } from '../../utils/worldLoading';

/** Scenes rendered off-screen, whose shaders should be ready before the first frame too. */
export const offscreenScenes = new Set<THREE.Scene>();

/**
 * Compiles every shader in parallel before anything is drawn; compiling on first use would
 * freeze the page for seconds. Mount last inside the canvas, whose frame loop starts on `onCompiled`.
 */
export const Warmup: React.FC<{ onCompiled: () => void; onReady: () => void }> = ({ onCompiled, onReady }) => {
  const { gl, scene, camera } = useThree();
  const frames = useRef(0);

  useEffect(() => {
    let cancelled = false;
    // Shaders depend on the target they draw into; the effect chain uses half-float targets
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    gl.setRenderTarget(target);
    const jobs = [scene, ...offscreenScenes].map((each) => gl.compileAsync(each, camera));
    gl.setRenderTarget(null);
    Promise.allSettled(jobs).then(() => {
      target.dispose();
      if (cancelled) return;
      worldLoading.update({ compiled: true });
      onCompiled();
    });
    return () => {
      cancelled = true;
    };
    // Once per canvas; the callbacks only set state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera]);

  useFrame(() => {
    frames.current += 1;
    if (frames.current === 4) {
      worldLoading.update({ ready: true });
      onReady();
    }
  });

  return null;
};
