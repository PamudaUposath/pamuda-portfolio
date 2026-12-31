import React, { Suspense, lazy, useState } from 'react';
import type { CloudVerseCanvasProps } from './CloudVerseCanvas';
import { LoadingFallback } from '../loading/LoadingFallback';
import { isWebGLAvailable } from '../../utils/webgl';
import { worldLoading } from '../../utils/worldLoading';

// Three.js is only downloaded once the 3D world is actually shown
const CloudVerseCanvas = lazy(() =>
  import('./CloudVerseCanvas').then((module) => {
    worldLoading.update({ code: true });
    return { default: module.CloudVerseCanvas };
  })
);

class CanvasErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('3D world failed to start:', error);
    worldLoading.update({ failed: true });
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

interface World3DProps extends CloudVerseCanvasProps {
  /** The loading screen shows its own fallback, so stay quiet underneath it. */
  isLoading: boolean;
  onSkipTo2D: () => void;
}

/** Loads the 3D world on demand and offers the 2D portfolio when it cannot run. */
export const World3D: React.FC<World3DProps> = ({ isLoading, onSkipTo2D, ...canvasProps }) => {
  const [isSupported] = useState(isWebGLAvailable);

  const fallback = isLoading ? null : (
    <LoadingFallback error={null} onRetry={() => window.location.reload()} onSkipTo2D={onSkipTo2D} />
  );

  if (!isSupported) return fallback;

  return (
    <CanvasErrorBoundary fallback={fallback}>
      <Suspense
        fallback={
          <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: 'url(/cinematic_loading_bg.jpg)' }} />
        }
      >
        <CloudVerseCanvas {...canvasProps} />
      </Suspense>
    </CanvasErrorBoundary>
  );
};
